# EcoWave Central Manager — Integração com Render

Esta pasta substitui o conteúdo do projeto web **após criar backup do repositório**. Preserve o portal que já funciona; o pacote inclui a versão do digital twin carregada no trabalho anterior. O `central_manager.py` original continua no Windows; não publique `.central_auth.json`, `.env`, `central_manager.db` ou `ecowave_local.db`.

## Preparar Supabase

Execute `central_supabase.sql` no SQL Editor do **mesmo** projeto Supabase já usado pelo gateway. Tabela separada de ocorrências. A senha do Central Manager desktop NÃO será usada online e seu arquivo local de ocorrências não será replicado automaticamente.

## Subir para GitHub

Envie os arquivos novos `central.html`, `central_login.html`, `assets/central.css`, `assets/central.js`, `central_supabase.sql`; substitua `app.py`, `index.html`, `dashboard.html` pelos inclusos. Preserve as pastas `assets` e `twin` e o restante dos arquivos. Se seu GitHub não cria pastas via upload, use `Add file > Create new file` com os caminhos `assets/central.css` e `assets/central.js`, colando os conteúdos completos.

No Render > Environment, mantenha `SUPABASE_URL`, `SUPABASE_KEY`, `DASHBOARD_PASSWORD`, `SECRET_KEY` e acrescente `CENTRAL_PASSWORD` com senha **diferente** e forte. A variável `SECRET_KEY` deve ser fixa entre reinicializações e não exposta publicamente. Para escrita no Supabase, `SUPABASE_KEY` no servidor deve ter permissões necessárias; nunca coloque a chave em HTML, JavaScript ou GitHub. Configure preferencialmente chave de backend restrita à tabela administrativa; se usar chave privilegiada, restrinja-a ao backend protegido.

Faça deploy. Testes:
- Site: https://ecowave-portal.onrender.com/
- Dashboard: https://ecowave-portal.onrender.com/dashboard.html
- Digital twin: https://ecowave-portal.onrender.com/twin/
- Central: https://ecowave-portal.onrender.com/central/
- CSS central: https://ecowave-portal.onrender.com/assets/central.css
- JS central: https://ecowave-portal.onrender.com/assets/central.js

## Limitações honestas

A versão web oferece dados e alertas derivados dos registros no Supabase, cadastro/encerramento de ocorrências, lista de dispositivos e relatório CSV administrativo. Não faz polling USB/COM, não consulta MQTT local, não verifica integridade de `ecowave_local.db`, não informa fila de sync offline, nem mostra conexão física verdadeira. Para isso, utilize o Central Manager desktop no notebook do gateway. Isso não substitui o dashboard operacional, que continua dedicado a medições acústicas.

A rota pública do site e do digital twin permanece independente dos logins. A Central usa `CENTRAL_PASSWORD` distinta de `DASHBOARD_PASSWORD`. O servidor aplica checagem de sessão e token anti-CSRF em gravações; para produção real, acrescente limitação de tentativas de login, registros de auditoria e controle de usuários. Não use o protótipo gerencial como painel de segurança industrial.
