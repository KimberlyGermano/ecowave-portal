# EcoWave — Portal comercial e Dashboard operacional

## Instalação (Windows)

1. Extraia a pasta `EcoWave_Portal` diretamente dentro de `Documents\EcoWave`, ao lado do `ecowave_local.db` e `ecowave_gateway.py`.
2. Dê dois cliques em `iniciar_portal.bat`. Precisa ter Python instalado (o mesmo usado no projeto).
3. Acesse `http://127.0.0.1:8765/` e clique em **Abrir dashboard**.
4. Para dados recentes, mantenha o gateway original funcionando em outro terminal, como de costume. O portal só consulta o SQLite, não abre COM nem substitui o gateway.

## Integrações

- **Digital twin:** coloque o seu site 3D (incluindo `index.html` e dependências) em `EcoWave_Portal/twin/` ou mude `twin_url` em `config.json` para uma URL completa publicada em outro lugar.
- **Central Manager:** continua sendo uma ferramenta separada. Quando for publicada como aplicação web, cole a URL em `central_url` em `config.json`. Não tente acessar o `.exe` pelo navegador.
- **Supabase:** o portal não usa chave Supabase. Ele lê a cópia SQLite gravada pelo gateway e exibe estado de sincronização local. Isso é mais seguro para uso local.
- **Exportação:** o dashboard exporta dados reais do banco em CSV por categoria e período.

## Segurança

O servidor escuta somente em `127.0.0.1:8765`. Não o publique diretamente na internet: falta autenticação, HTTPS, permissões e controle de acesso. A tela não envia comandos ao hardware nesta versão; o recurso futuro de pausar/iniciar será ligado à API do gateway com confirmação de execução, e não apenas à interface.

## Notas científicas

O campo `nivel_db` atualmente contém uma estimativa de **dB SPL nominal sem ponderação A**, ainda sem calibração metrológica. O comparativo com aplicativo de celular é exibido em separado. Não usar dados para concluir conformidade com NR-15/NHO-01. A presença de leituras recentes no banco não comprova por si só que um dispositivo esteja fisicamente conectado neste instante.
