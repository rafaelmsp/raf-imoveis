# Supabase online — RAF Imóveis

Projeto exclusivo: `raf-imoveis` · ref `aixydlwwmmcsvfiuqfvs` · região `sa-east-1` · plano Free.

As migrations `raf_imoveis_online_foundation` e `allow_general_ledger_entries` foram aplicadas ao projeto. Elas criam Auth por usuário, RLS por administrador ou contrato, tabelas de imóveis, contratos, cobranças, pagamentos, comprovantes, auditoria e um bucket privado `raf-private`.

O frontend publicado no GitHub Pages usa somente a URL do projeto e a chave publishable. A chave `service_role`, senhas e dados reais nunca entram no repositório.

Antes do uso real, criar as duas contas administrativas em Supabase Auth e inserir seus UUIDs em `public.raf_memberships` com `role = 'admin'`. Os inquilinos entram por convite e recebem uma linha `role = 'tenant'` vinculada ao contrato. O cadastro público permanece desativado.

A branch `feat/online-supabase` contém a tela de login, a importação idempotente do armazenamento local, a prévia de migração e o carregamento do painel a partir do Supabase. A publicação em `main` só deve ocorrer após testar com dados fictícios e validar as políticas RLS.

O plano Free não inclui backup automático. Use a rotina de backup protegido do aplicativo e valide restauração antes de migrar dados reais.
