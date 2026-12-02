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
    raw_base = os.environ.get('SUPABASE_URL', '').strip().rstrip('/')
    key = os.environ.get('SUPABASE_CONTROLE_KEY', '').strip()
    # Aceita URLs com /rest/v1 ao final, mas impede envios para domínios externos.
    parsed_base = urlparse(raw_base)
    host = (parsed_base.hostname or '').lower()
    if not raw_base:
        raise RuntimeError('SUPABASE_URL_ausente')
    if parsed_base.scheme != 'https' or not (host.endswith('.supabase.co') or host.endswith('.supabase.in')) or parsed_base.username or parsed_base.password or parsed_base.port not in (None, 443):
        raise RuntimeError('SUPABASE_URL_formato_invalido')
    if not key:
        raise RuntimeError('SUPABASE_CONTROLE_KEY_ausente')
    base = parsed_base.scheme + '://' + parsed_base.netloc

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
        except RuntimeError as exc:
            # Mensagens pré-definidas, sem dados de autenticação.
            app.logger.warning('Controle remoto: configuracao: %s', str(exc))
            return jsonify(error='Configuracao do controle: ' + str(exc)), 503
        except (URLError,OSError,ValueError) as exc:
            app.logger.warning('Controle remoto: falha de rede/processamento: %s', type(exc).__name__)
            return jsonify(error='Falha de rede ao consultar o Supabase'), 503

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
