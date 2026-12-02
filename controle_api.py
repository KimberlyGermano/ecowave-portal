"""EcoWave: painel web de comandos, protegido por sessão e CSRF.

O status 'aplicado' só aparece após o gateway local confirmar a versão.
Supabase service key fica apenas no servidor.
"""
import hmac
import json
import os
import secrets
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.parse import urlparse
from flask import abort, jsonify, redirect, request, send_from_directory, session

DEVICES = ('CENTRAL_01','RUIDO_01','RASTREADOR_01','RASTREADOR_02')


def _rest(method='GET', filters=None, payload=None):
    base = os.environ.get('SUPABASE_URL','').rstrip('/')
    # Chave exclusiva do backend de controle; nao altera as credenciais do dashboard.
    key = os.environ.get('SUPABASE_CONTROLE_KEY','')
    if not base.startswith('https://') or not base.endswith('.supabase.co') or not key:
        raise RuntimeError('Supabase nao configurado')
    url=base+'/rest/v1/controle_remoto?'+urlencode({'select':'*', **(filters or {})})
    headers={'apikey':key,'Accept':'application/json'}
    # Chaves novas sb_secret_* nao sao JWTs e nao podem ir no Bearer.
    # Compatibilidade com chaves legadas do tipo service_role (JWT).
    if not key.startswith(('sb_secret_', 'sb_publishable_')):
        headers['Authorization']='Bearer '+key
    data = None
    if payload is not None:
        data=json.dumps(payload).encode('utf-8')
        headers['Content-Type']='application/json'
        headers['Prefer']='return=representation'
    req=Request(url, data=data, method=method, headers=headers)
    with urlopen(req,timeout=10) as resp:
        return json.load(resp)


def register_control_routes(app):
    def authenticated():
        return bool(os.getenv('DASHBOARD_PASSWORD')) and session.get('dashboard') is True

    def guard():
        if not authenticated(): abort(401)

    @app.get('/controle/')
    def controle_page():
        if not authenticated():
            return redirect('/login')
        session.setdefault('controle_csrf',secrets.token_urlsafe(32))
        return send_from_directory(app.root_path,'controle.html')

    @app.get('/api/controle/status')
    def controle_status():
        guard()
        try:
            data=_rest(filters={'dispositivo_id':'in.(CENTRAL_01,RUIDO_01,RASTREADOR_01,RASTREADOR_02)'})
            return jsonify(items=data, csrf=session.setdefault('controle_csrf',secrets.token_urlsafe(32)))
        except HTTPError as exc:
            app.logger.warning('Controle remoto: Supabase HTTP %s na consulta de status', exc.code)
            return jsonify(error='Consulta ao Supabase falhou (HTTP %s). Confira a chave exclusiva do controle e a tabela.' % exc.code),503
        except (URLError,OSError,ValueError,RuntimeError) as exc:
            app.logger.warning('Controle remoto: erro de consulta: %s', type(exc).__name__)
            return jsonify(error='Nao foi possivel consultar o controle remoto. Confira SUPABASE_CONTROLE_KEY no Render.'),503

    @app.post('/api/controle/comando')
    def controle_comando():
        guard()
        origin = request.headers.get('Origin')
        if origin:
            parsed=urlparse(origin)
            if parsed.scheme != 'https' or parsed.netloc != request.host:
                abort(403)
        expected=session.get('controle_csrf','')
        supplied=request.headers.get('X-CSRF-Token','')
        if not expected or not hmac.compare_digest(expected,supplied):
            return jsonify(error='Sessao expirada. Reabra a aba Controle.'),403
        body=request.get_json(silent=True)
        if not isinstance(body,dict) or body.get('dispositivo_id') not in DEVICES or type(body.get('fluxo_ativo')) is not bool:
            return jsonify(error='Comando invalido'),400
        device=body['dispositivo_id']
        try:
            current=_rest(filters={'dispositivo_id':'eq.'+device})
            if not current:
                return jsonify(error='Execute controle_supabase.sql primeiro'),404
            old=current[0]
            old_version=int(old['versao'])
            # Condicional por versao evita sobrescrever silenciosamente comando concorrente.
            updated=_rest('PATCH',filters={'dispositivo_id':'eq.'+device,'versao':'eq.'+str(old_version)},payload={
                'fluxo_ativo':body['fluxo_ativo'], 'versao':old_version+1,
                'atualizado_em':datetime.now(timezone.utc).isoformat(),
                'atualizado_por':'dashboard_autenticado','erro':None})
            if not updated:
                return jsonify(error='Comando concorrente. Atualize e tente novamente.'),409
            return jsonify(ok=True, item=updated[0], message='Comando enviado, aguardando confirmacao do gateway')
        except HTTPError as exc:
            app.logger.warning('Controle remoto: Supabase HTTP %s ao enviar comando',exc.code)
            return jsonify(error='Supabase recusou o comando (HTTP %s). Nenhum sucesso confirmado.' % exc.code),503
        except (URLError,OSError,ValueError,RuntimeError,KeyError,TypeError) as exc:
            app.logger.warning('Controle remoto: falha de comando: %s',type(exc).__name__)
            return jsonify(error='Falha na comunicacao com o banco. Nenhum sucesso confirmado.'),503
