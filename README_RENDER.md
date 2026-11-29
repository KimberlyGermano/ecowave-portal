# EcoWave — Publicação no Render

## Arquitetura
- Site público no Render.
- Dashboard protegido por senha, consultando Supabase no servidor.
- Gateway Python, SQLite, MQTT e USB continuam no notebook; o Render NÃO acessa portas COM ou MQTT local.
- Digital twin: por enquanto, página de preparação em `twin/`.
- Central Manager `.exe`: não pode ser aberto via URL, somente uma futura versão web.

## Publicar no Render
1. Extraia o ZIP; envie **todo o conteúdo da pasta `EcoWave_Render`** para a raiz de um repositório GitHub (sem `.env`, sem `.db`, sem chaves).
2. Em https://dashboard.render.com, escolha **New → Web Service**, conecte esse repositório; ou use **New → Blueprint** para ler o arquivo `render.yaml`.
3. Se configurar manualmente: **Python**, build `pip install -r requirements.txt`, start `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 45`.
4. Variáveis privadas do serviço: `SUPABASE_URL` (https://SEU-ID.supabase.co), `SUPABASE_KEY` (chave *secret/service role* SOMENTE no servidor), `DASHBOARD_PASSWORD` (senha forte exclusiva), `SECRET_KEY` (string aleatória longa, Render pode gerar via Blueprint).
5. Aguarde `Live`; Render fornecerá a URL real `https://nome-atribuido.onrender.com`. Não invente a URL antes da publicação.
6. Portal: `/` | Dashboard: `/dashboard.html` (login) | Digital twin provisório: `/twin/`.

## Adicionar o digital twin
Se seu twin usa `index.html`, scripts JS, CSS, texturas, modelos e demais assets relativos:
- Copie o site 3D inteiro para `twin/`, substituindo o `twin/index.html` de preparação.
- Garanta que todos os caminhos de assets sejam relativos a `/twin/`; links absolutos `/assets/...` podem conflitar com os assets do portal.
- Inclua todas as dependências (bibliotecas CDN externas dependem de internet). Para projetos Vite/React/Three bundlados, rode `npm run build` e copie **o conteúdo de `dist/`** para `twin/` com `base: '/twin/'`.
- Envie alterações ao GitHub; Render fará novo deploy.
Opcional: se hospedar o twin em outro endereço, altere `config.json` com `twin_url`: `https://...`.

## Central Manager
Altere `central_url` em `config.json` somente quando existir versão web publicada. O programa desktop permanece separado.

## Dados e segurança
Os dados do dashboard vêm do Supabase, atualizados periodicamente; o Render não guarda nem sincroniza SQLite. Sem novas leituras do notebook, gráficos mostram histórico, não dados ao vivo. Não publique o token Supabase em JS/GitHub. O dashboard é protegido por senha, mas para implantação definitiva recomenda-se autenticação individual, auditoria e políticas de acesso. Dados são estimativas de dB SPL sem ponderação A/calibração metrológica, NÃO destinados a certificar NR-15.

## Limitações da versão
- Exportação limitada a 3000 registros por chamada.
- Indicadores gerais usam até 3000 eventos e leituras recentes por categoria; não são totais históricos se excederem esse limite.
- Os campos de comparação são extraídos de `dados_extras.payload_original` quando armazenados ali.
- O controle remoto do hardware ainda não está conectado ao dashboard público.
