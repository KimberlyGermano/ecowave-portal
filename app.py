"""EcoWave public landing and password-protected cloud dashboard.

Reads Supabase exclusively from the server. Never places database keys in JS.
No gateway, MQTT or serial access on Render.
"""
import csv
import io
import json
import os
import hmac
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
    """Server-side PostgREST read; secrets never passed to the browser."""
    if not cloud_ready():
        return []
    base = os.environ['SUPABASE_URL'].rstrip('/')
    if not base.startswith('https://') or not base.endswith('.supabase.co'):
        raise RuntimeError('SUPABASE_URL precisa ser o endereco HTTPS do projeto Supabase')
    params={'select':select,'order':order,'limit':min(limit,3000)}
    params.update(filters or {})
    key=os.environ['SUPABASE_KEY']
    req=Request(base+'/rest/v1/'+table+'?'+urlencode(params),headers={
        'apikey':key,'Authorization':'Bearer '+key,'Accept':'application/json'})
    with urlopen(req,timeout=10) as resp:
        payload=json.load(resp)
    return payload if isinstance(payload,list) else []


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
    return {'twin_url':value.get('twin_url') or '/twin/', 'central_url':value.get('central_url') or '', 'site_name':'EcoWave'}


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
    if ROOT not in file.parents or not file.is_file() or file.suffix.lower() not in ALLOWED or any(part.startswith('.') for part in file.relative_to(ROOT).parts):
        abort(404)
    # Do not publicly expose JSON credentials or private configuration files.
    if file.suffix.lower()=='.json' and not filename.startswith('twin/'):
        abort(404)
    return send_from_directory(ROOT,filename,mimetype=MIMES.get(file.suffix.lower()))

@app.get('/twin/')
def twin_page():return send_from_directory(ROOT/'twin','index.html')

if __name__=='__main__':app.run(host='127.0.0.1',port=8765,debug=False)
