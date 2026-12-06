# RAF Imóveis online — Supabase + GitHub Pages

Projeto exclusivo: `raf-imoveis` · ref `aixydlwwmmcsvfiuqfvs` · região `sa-east-1` · plano Free.

O frontend continua estático no GitHub Pages. O Supabase concentra Auth, dados compartilhados, RLS e o bucket privado `raf-private`. A chave usada no navegador é somente a publishable; `service_role`, senhas e dados reais nunca entram no repositório. No modo online, os dados remotos ficam somente na memória da aba; o cache do PWA guarda apenas a shell estática.

## Rotas de teste

- `?area=acesso`: login administrativo.
- `?area=online`: painel administrativo autenticado; no primeiro acesso mostra a prévia e a importação idempotente do navegador.
- `?area=inquilino`: portal individual do inquilino, com cobrança do próprio contrato, saldo, Pix, documentos privados, aviso de pagamento e comprovante opcional em conferência. O portal mostra se cada envio está pendente, aceito ou rejeitado.

A branch `feat/online-supabase` é a cópia de validação. `main` permanece a publicação estável até o aceite com dados fictícios.

## Preparação do Auth

1. Criar as duas contas administrativas em Supabase Auth, uma para Rafael e outra para a mãe.
2. Inserir os UUIDs na tabela `public.raf_memberships` com `workspace_id = 00000000-0000-0000-0000-000000000001` e `role = 'admin'`.
3. Criar cada inquilino em Auth e inserir uma linha `role = 'tenant'` com o `contract_id` correspondente. O usuário não recebe acesso a outro contrato.
4. Os convites e senhas devem ser feitos pelo painel do Supabase; não coloque credenciais no GitHub ou no chat.

O roteiro SQL com placeholders, sem senhas, está em [`auth-setup.sql.example`](./auth-setup.sql.example). Substitua os UUIDs pelos valores exibidos em Auth antes de executar e nunca use o UUID zero. O fixture repetível de aceite está em [`acceptance-fixture.sql.example`](./acceptance-fixture.sql.example); ele cria dois imóveis, dois contratos e duas cobranças fictícias sem baixas, além de uma chave Pix em modo demo. A conferência somente leitura está em [`acceptance-check.sql.example`](./acceptance-check.sql.example).

As migrations `raf_imoveis_online_foundation` e `allow_general_ledger_entries` já foram aplicadas no projeto. O schema inclui imóveis, contratos, cobranças, pagamentos com `paid_on` separado de autoria/confirmação, comprovantes, anexos, Pix, auditoria e controle de importação. A função `public.review_raf_payment_submission` revisa comprovantes em uma transação: bloqueia a cobrança, impede ultrapassar o saldo, registra a data efetiva separadamente e só então cria a baixa. A função `public.void_raf_payment` estorna uma baixa com motivo obrigatório, mantém o registro para auditoria e recalcula o saldo. Comprovantes aceitos recebem `external_id` estável para que a sincronização repetida não crie nova baixa.

## Importação V36

A importação lê somente o navegador da instalação antiga: localStorage, IndexedDB e Pix. Exibe prévia, conta anexos faltantes e usa fingerprint em `raf_import_runs` para uma segunda execução não duplicar registros. O bucket de anexos é privado e os links do portal são assinados por tempo limitado. O painel administrativo também lista os documentos e abre somente links assinados.

## Validação e publicação

O workflow `.github/workflows/validate.yml` verifica JavaScript, manifestos e testes em cada branch. O workflow `.github/workflows/pages.yml` só publica quando houver push em `main`. Antes de publicar:

- testar dois administradores e dois inquilinos fictícios em dispositivos diferentes;
- testar baixa parcial, quitação e estorno com motivo, mantendo a baixa estornada no histórico;
- conferir isolamento entre contratos, baixa parcial, quitação, documentos e restauração;
- comparar contagens e totais da prévia com a V36;
- só então abrir o pull request e publicar em `main`.

O schema aplicado e os grants estão resumidos em [`SCHEMA.md`](./SCHEMA.md). O plano Free não inclui backup automático. O backup online protegido inclui JSON, Pix e anexos privados; a restauração online exige administrador autenticado e ambiente sem dados para evitar sobrescrita. Guarde uma cópia do arquivo fora do diretório público.
