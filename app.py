"""EcoWave public landing and password-protected cloud dashboard.

Reads Supabase exclusively from the server. Never places database keys in JS.
No gateway, MQTT or serial access on Render.
"""
import csv
import io
import json
import os
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from flask import Flask, Response, abort, jsonify, redirect, request, send_from_directory, session

ROOT = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=None)
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY') or os.urandom(32).hex()
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE='Lax',
                  SESSION_COOKIE_SECURE=os.getenv('RENDER','') == 'true',
                  PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
                  MAX_CONTENT_LENGTH=4096)
KNOWN = ('RUIDO_01', 'RASTREADOR_01', 'RASTREADOR_02', 'CENTRAL_01')
ALLOWED = {'.html','.css','.js','.svg','.png','.jpg','.jpeg','.webp','.glb','.gltf','.bin','.wasm','.json','.ico','.hdr','.ktx2','.woff2'}
MIMES = {'.glb':'model/gltf-binary','.gltf':'model/gltf+json','.wasm':'application/wasm','.bin':'application/octet-stream','.hdr':'image/vnd.radiance','.ktx2':'image/ktx2'}


def authenticated():
    return bool(os.getenv('DASHBOARD_PASSWORD')) and session.get('dashboard') is True


def secure_api():
    if not authenticated():
        abort(401, description='Entre com a senha do dashboard')


def cloud_ready():
    return bool(os.getenv('SUPABASE_URL') and os.getenv('SUPABASE_KEY'))


def cloud_fetch(table, select, filters=None, limit=1000, order='recebido_em.desc'):
    """Leitura de dados pelo servidor usando chave exclusiva e segura do Supabase."""
    from urllib.parse import urlparse
    raw_base = os.environ.get('SUPABASE_URL', '').strip().rstrip('/')
    key = (os.environ.get('SUPABASE_CONTROLE_KEY') or os.environ.get('SUPABASE_KEY') or '').strip()
    if not raw_base or not key:
        raise RuntimeError('Configuracao do Supabase ausente')
    parsed = urlparse(raw_base)
    host = (parsed.hostname or '').lower()
    if parsed.scheme != 'https' or not (host.endswith('.supabase.co') or host.endswith('.supabase.in')) or parsed.username or parsed.password or parsed.port not in (None, 443):
        raise RuntimeError('SUPABASE_URL invalida')
    base = parsed.scheme + '://' + parsed.netloc
    params = {'select': select, 'order': order, 'limit': min(limit, 3000)}
    params.update(filters or {})
    headers = {'apikey': key, 'Accept': 'application/json'}
    # Chaves novas (sb_secret_...) nao sao JWT e nao devem ir no Bearer.
    if not key.startswith(('sb_secret_', 'sb_publishable_')):
        headers['Authorization'] = 'Bearer ' + key
    req = Request(base + '/rest/v1/' + table + '?' + urlencode(params), headers=headers)
    with urlopen(req, timeout=10) as resp:
        payload = json.load(resp)
    return payload if isinstance(payload, list) else []


def period_filter(period):
    hrs={'1h':1,'6h':6,'24h':24,'7d':168,'30d':720}.get(period)
    return {} if hrs is None else {'recebido_em':'gte.'+(datetime.now(timezone.utc)-timedelta(hours=hrs)).isoformat()}


def noise_rows(period,limit):
    fields='id,leitura_uid,dispositivo_id,nivel_db,ponderacao,tempo_integracao_ms,recebido_em,dados_extras'
    result=cloud_fetch('leituras_ruido',fields,period_filter(period),limit)
    for row in result:
        extras=row.pop('dados_extras',None) or {}
        if not isinstance(extras,dict):extras={}
        payload=extras.get('payload_original') or extras
        if not isinstance(payload,dict):payload={}
        row.update(db_comparativo=payload.get('db_comparativo'),dbfs_rms=payload.get('dbfs_rms'),rms=payload.get('rms'),calibrado=payload.get('calibrado',False),sincronizado=1)
    return result


def event_rows(period,limit,device=None):
    filters=period_filter(period)
    if device in KNOWN: filters['dispositivo_id']='eq.'+device
    fields='id,evento_uid,dispositivo_id,gateway_id,tipo_evento,recebido_em,dados_extras'
    result=cloud_fetch('eventos_rastreabilidade',fields,filters,limit)
    for row in result:
        extras=row.pop('dados_extras',None) or {}
        row.update(sequencia=extras.get('sequencia') if isinstance(extras,dict) else None,sincronizado=1)
    return result


def config():
    try:
        value=json.loads((ROOT/'config.json').read_text(encoding='utf-8'))
        if not isinstance(value,dict): value={}
    except (OSError,ValueError):value={}
    return {'twin_url':value.get('twin_url') or '/twin/', 'central_url':'/central/', 'site_name':'EcoWave'}


@app.get('/health')
def health(): return jsonify(status='ok')

@app.get('/login')
def login_page(): return send_from_directory(ROOT,'login.html')

@app.post('/api/login')
def login():
    expected=os.getenv('DASHBOARD_PASSWORD','')
    password=(request.get_json(silent=True) or {}).get('password','')
    if not expected or not isinstance(password,str) or not hmac.compare_digest(password,expected):
        return jsonify(error='Senha incorreta ou nao configurada'),401
    session.clear(); session['dashboard']=True;session.permanent=True
    return jsonify(ok=True)

@app.post('/api/logout')
def logout():
    session.clear(); return jsonify(ok=True)

@app.get('/api/config')
def get_config(): return jsonify(config())

@app.get('/api/overview')
def overview():
    secure_api()
    now=datetime.now(timezone.utc)
    try:
        noises=noise_rows('all',3000)
        events=event_rows('all',3000)
    except (HTTPError,URLError,RuntimeError,ValueError) as exc:
        app.logger.warning('Supabase overview indisponivel: %s',type(exc).__name__)
        return jsonify(error='Falha de conexao com Supabase'),503
    vals=[float(r['nivel_db']) for r in noises if isinstance(r.get('nivel_db'),(int,float))]
    devices=[]
    for device in KNOWN:
        rows=noises if device=='RUIDO_01' else events
        entries=[r for r in rows if r.get('dispositivo_id')==device]
        last=entries[0]['recebido_em'] if entries else None
        age=None
        if last:
            try:age=round((now-datetime.fromisoformat(last.replace('Z','+00:00'))).total_seconds())
            except (ValueError,TypeError):pass
        devices.append({'id':device,'count':len(entries),'last_seen':last,'age_seconds':age,'state':'recent' if age is not None and 0<=age<=30 else ('historical' if entries else 'no_data')})
    return jsonify(now=now.isoformat(),db_connected=cloud_ready(),source='supabase',devices=devices,
                   noise={'count':len(noises),'average':sum(vals)/len(vals) if vals else None,'minimum':min(vals) if vals else None,'maximum':max(vals) if vals else None,'latest':noises[0] if noises else None},
                   events={'count':len(events)},sync={'local_pending_available':False},limited_to=3000)

@app.get('/api/noise')
def api_noise():
    secure_api();period=request.args.get('period','24h');limit=min(max(request.args.get('limit',3000,type=int),1),3000)
    try:return jsonify(items=noise_rows(period,limit),period=period)
    except (HTTPError,URLError,RuntimeError,ValueError):return jsonify(error='Supabase indisponivel'),503

@app.get('/api/events')
def api_events():
    secure_api();period=request.args.get('period','24h');limit=min(max(request.args.get('limit',3000,type=int),1),3000)
    try:return jsonify(items=event_rows(period,limit,request.args.get('device')),period=period)
    except (HTTPError,URLError,RuntimeError,ValueError):return jsonify(error='Supabase indisponivel'),503

@app.get('/api/export.csv')
def export():
    secure_api();kind=request.args.get('kind','noise');period=request.args.get('period','24h')
    if kind not in ('noise','events'): abort(400)
    try: rows=noise_rows(period,3000) if kind=='noise' else event_rows(period,3000)
    except (HTTPError,URLError,RuntimeError,ValueError):return jsonify(error='Supabase indisponivel'),503
    output=io.StringIO()
    if rows:
        writer=csv.DictWriter(output,fieldnames=list(rows[0].keys()),extrasaction='ignore');writer.writeheader()
        for row in rows:writer.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else v for k,v in row.items()})
    return Response('\ufeff'+output.getvalue(),mimetype='text/csv',headers={'Content-Disposition':f'attachment; filename="ecowave_{kind}_{period}.csv"','Cache-Control':'no-store'})

@app.get('/')
def home():return send_from_directory(ROOT,'index.html')

@app.get('/dashboard.html')
def dashboard():
    if not authenticated():return redirect('/login')
    return send_from_directory(ROOT,'dashboard.html')

@app.get('/assets/<path:filename>')
def public_assets(filename):
    # Explicit route for CSS and JavaScript on Render/Gunicorn.
    assets_root = (ROOT / 'assets').resolve()
    file = (assets_root / filename).resolve()
    if assets_root not in file.parents or not file.is_file() or file.suffix.lower() not in {'.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.woff2', '.ico'}:
        abort(404)
    response = send_from_directory(assets_root, filename)
    response.headers['Cache-Control'] = 'public, max-age=300'
    return response

@app.get('/<path:filename>')
def static_files(filename):
    file=(ROOT/filename).resolve()
    if ROOT not in file.parents or not file.is_file() or file.suffix.lower() not in ALLOWED or file.name in {'central.html', 'central_login.html'} or any(part.startswith('.') for part in file.relative_to(ROOT).parts):
        abort(404)
    # Do not publicly expose JSON credentials or private configuration files.
    if file.suffix.lower()=='.json' and not filename.startswith('twin/'):
        abort(404)
    return send_from_directory(ROOT,filename,mimetype=MIMES.get(file.suffix.lower()))

@app.get('/twin/')
def twin_page():return send_from_directory(ROOT/'twin','index.html')



# =============================================================
# EcoWave Central Manager Web — supervisory cloud mirror.
# The actual PySide6 program and local gateway remain unchanged.
# =============================================================
CENTRAL_DEVICES = ('RASTREADOR_01', 'RASTREADOR_02', 'RUIDO_01', 'CENTRAL_01')
CENTRAL_PRIORITIES = ('Baixa', 'Média', 'Alta', 'Crítica')
CENTRAL_TARGETS = CENTRAL_DEVICES + ('GATEWAY', 'MQTT', 'SUPABASE')


def central_allowed():
    return bool(os.getenv('CENTRAL_PASSWORD')) and session.get('central') is True


def central_guard(write=False):
    if not central_allowed():
        abort(401)
    if write and (not hmac.compare_digest(request.headers.get('X-CSRF-Token', ''), str(session.get('central_csrf', '')))):
        abort(403, description='Token de sessão inválido')


def central_rest(method='GET', item_id=None, data=None, params=None):
    # Usa a mesma chave privilegiada que ja atende o controle remoto.
    # Chaves modernas sb_secret_ nao devem ser enviadas como JWT Bearer.
    from urllib.parse import urlparse
    base_raw = os.getenv('SUPABASE_URL', '').strip().rstrip('/')
    key = (os.getenv('SUPABASE_CONTROLE_KEY') or os.getenv('SUPABASE_KEY') or '').strip()
    parsed = urlparse(base_raw)
    host = (parsed.hostname or '').lower()
    if not key or parsed.scheme != 'https' or not (host.endswith('.supabase.co') or host.endswith('.supabase.in')):
        raise RuntimeError('Configuracao de Supabase ausente ou invalida')
    base = parsed.scheme + '://' + parsed.netloc
    url = base + '/rest/v1/central_ocorrencias'
    query = dict(params or {})
    if item_id is not None:
        query['id'] = 'eq.' + str(int(item_id))
    if query:
        url += '?' + urlencode(query)
    payload = json.dumps(data, ensure_ascii=False).encode('utf-8') if data is not None else None
    headers = {'apikey':key, 'Accept':'application/json', 'Content-Type':'application/json', 'Prefer':'return=representation'}
    if not key.startswith(('sb_secret_', 'sb_publishable_')):
        headers['Authorization'] = 'Bearer ' + key
    req = Request(url, method=method, data=payload, headers=headers)
    with urlopen(req, timeout=12) as response:
        result = json.load(response)
    return result if isinstance(result, list) else []


@app.get('/central/login')
def central_login_page():
    if central_allowed(): return redirect('/central/')
    return send_from_directory(ROOT, 'central_login.html')


@app.post('/api/central/login')
def central_login():
    expected = os.getenv('CENTRAL_PASSWORD', '')
    supplied = (request.get_json(silent=True) or {}).get('password', '')
    if not expected or not isinstance(supplied, str) or not hmac.compare_digest(supplied, expected):
        return jsonify(error='Credenciais inválidas'), 401
    session.clear()
    session['central'] = True
    session['central_csrf'] = secrets.token_urlsafe(32)
    session.permanent = True
    return jsonify(ok=True)


@app.post('/api/central/logout')
def central_logout():
    central_guard(write=True)
    session.clear()
    return jsonify(ok=True)


@app.get('/central/')
def central_page():
    if not central_allowed(): return redirect('/central/login')
    return send_from_directory(ROOT, 'central.html')


@app.get('/api/central/session')
def central_session():
    central_guard()
    return jsonify(csrf=session['central_csrf'])


@app.get('/api/central/overview')
def central_overview():
    central_guard()
    try:
        # Cloud samples — not a direct reflection of local SQLite/MQTT or physical connections.
        events = event_rows('all', 3000)
        noise = noise_rows('all', 3000)
    except (HTTPError, URLError, RuntimeError, ValueError, OSError) as exc:
        app.logger.warning('Central: falha na consulta de telemetria: %s', type(exc).__name__)
        return jsonify(error='Falha ao consultar eventos e leituras do Supabase.'), 503
    try:
        occur = central_rest(params={'select':'id,criado_em,dispositivo,prioridade,titulo,descricao,status,fechado_em', 'order':'id.desc', 'limit':'300'})
    except (HTTPError, URLError, RuntimeError, ValueError, OSError) as exc:
        # Falha na secao administrativa nao deve esconder diagnosticos reais da Central.
        app.logger.warning('Central: ocorrencias indisponiveis: %s', type(exc).__name__)
        occur = []
    now=datetime.now(timezone.utc)
    recent=[]
    for dev in CENTRAL_DEVICES:
        arr=[x.get('recebido_em') for x in (noise if dev == 'RUIDO_01' else events) if x.get('dispositivo_id') == dev and x.get('recebido_em')]
        latest=max(arr) if arr else None
        age=None
        if latest:
            try:
                dt=datetime.fromisoformat(latest.replace('Z','+00:00'))
                age=max(0, round((now-dt).total_seconds()))
            except (TypeError,ValueError): pass
        recent.append({'id':dev, 'ultimo_recebimento': latest, 'idade_segundos':age, 'registros_na_amostra':len(arr), 'estado':'recente' if age is not None and age <= 45 else ('historico' if latest else 'sem_dados')})
    alerts=[]
    for dev in recent:
        if dev['idade_segundos'] is not None and dev['idade_segundos'] > 45:
            alerts.append({'prioridade':'Atenção', 'titulo':'Sem dados recentes: '+dev['id'], 'detalhes':'Último registro na nuvem há '+str(dev['idade_segundos'])+' s. Não comprova desconexão física.'})
    return jsonify(
        fonte='supabase', capturado_em=now.isoformat(), amostra_limitada_a=3000,
        eventos_amostra=len(events), leituras_ruido_amostra=len(noise),
        dispositivos=recent, alertas=alerts,
        ocorrencias=occur,
        ocorrencias_abertas=sum(x.get('status')=='Aberta' for x in occur),
        eventos_recentes=events[:150],
        diagnosticos_locais={'sqlite':'não disponível no Render','mqtt':'não disponível no Render','usb':'não disponível no Render','fila_de_sincronizacao':'não disponível no Render'}
    )


@app.get('/api/central/eventos.csv')
def central_events_csv():
    central_guard()
    try: rows=event_rows('all',3000)
    except (HTTPError,URLError,RuntimeError,ValueError,OSError): return jsonify(error='Não foi possível exportar'),503
    buffer=io.StringIO()
    columns=['id','evento_uid','dispositivo_id','gateway_id','tipo_evento','recebido_em','sequencia']
    wr=csv.DictWriter(buffer,fieldnames=columns,extrasaction='ignore',delimiter=';');wr.writeheader();wr.writerows(rows)
    return Response('\ufeff'+buffer.getvalue(),mimetype='text/csv',headers={'Content-Disposition':'attachment; filename="central_eventos.csv"','Cache-Control':'no-store'})


@app.get('/api/central/ocorrencias.csv')
def central_occurrences_csv():
    central_guard()
    try:
        rows=central_rest(params={'select':'id,criado_em,dispositivo,prioridade,titulo,descricao,status,fechado_em','order':'id.desc','limit':'1000'})
    except (HTTPError, URLError, RuntimeError, ValueError, OSError):
        return jsonify(error='Não foi possível exportar'), 503
    buffer=io.StringIO()
    columns=['id','criado_em','dispositivo','prioridade','titulo','descricao','status','fechado_em']
    wr=csv.DictWriter(buffer, fieldnames=columns, extrasaction='ignore', delimiter=';');wr.writeheader();wr.writerows(rows)
    return Response('\ufeff'+buffer.getvalue(), mimetype='text/csv',headers={'Content-Disposition':'attachment; filename="central_ocorrencias.csv"','Cache-Control':'no-store'})


@app.post('/api/central/ocorrencias')
def central_add_occurrence():
    central_guard(write=True)
    data=request.get_json(silent=True) or {}
    device=data.get('dispositivo'); priority=data.get('prioridade'); title=data.get('titulo'); description=data.get('descricao', '')
    if device not in CENTRAL_TARGETS or priority not in CENTRAL_PRIORITIES or not isinstance(title,str) or not 1<=len(title.strip())<=150 or not isinstance(description,str) or len(description)>2000:
        return jsonify(error='Dados inválidos'), 400
    record={'dispositivo':device, 'prioridade':priority, 'titulo':title.strip(), 'descricao':description.strip(), 'status':'Aberta'}
    try:
        saved=central_rest(method='POST',data=record)
    except (HTTPError, URLError, RuntimeError, ValueError, OSError) as exc:
        app.logger.warning('Central create failed: %s',type(exc).__name__)
        return jsonify(error='Falha ao salvar ocorrência no Supabase'), 503
    return jsonify(ok=True, item=saved[0] if saved else None), 201


@app.post('/api/central/ocorrencias/<int:item_id>/encerrar')
def central_close_occurrence(item_id):
    central_guard(write=True)
    try:
        saved=central_rest(method='PATCH',item_id=item_id,params={'status':'eq.Aberta'},data={'status':'Encerrada', 'fechado_em':datetime.now(timezone.utc).isoformat()})
    except (HTTPError, URLError, RuntimeError, ValueError, OSError) as exc:
        app.logger.warning('Central close failed: %s',type(exc).__name__)
        return jsonify(error='Falha ao encerrar ocorrência'), 503
    if not saved: return jsonify(error='Ocorrência não encontrada ou já encerrada'),404
    return jsonify(ok=True)

from controle_api import register_control_routes
register_control_routes(app)

if __name__=='__main__':app.run(host='127.0.0.1',port=8765,debug=False)
