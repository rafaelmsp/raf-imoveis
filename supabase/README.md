# Banco privado — RAF Imóveis
Schema inicial em schema-draft.sql; não é uma migration aplicada.
- Projeto exclusivo pendente de quota. Não usar projetos Radar, The Crimes ou RAF Gestor.
- Criar usuários por convite, desabilitar cadastro público, cadastrar imóvel e vínculos via administração.
- O rascunho oferece SELECT com RLS por vínculo; nenhuma escrita web é liberada.
- Próximo passo: RPCs transacionais com bloqueio de lançamentos, pagamentos parciais sem exceder valor, fechamento por competência, auditoria, anexos privados, Realtime com RLS, testes de permissões e cálculo.
- Nunca colocar service_role, senhas, dados reais ou backups no Git público.
