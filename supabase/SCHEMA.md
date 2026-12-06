# RAF Imóveis online — schema aplicado

Projeto Supabase: `aixydlwwmmcsvfiuqfvs` · região `sa-east-1` · PostgreSQL 17 · plano Free.

## Histórico aplicado

| Versão | Nome |
| --- | --- |
| 20261206061008 | `raf_imoveis_online_foundation` |
| 20261206061103 | `allow_general_ledger_entries` |
| 20261206061114 | `allow_general_ledger_entries` |
| 20261206072329 | `review_raf_payment_submission` |
| 20261206083227 | `void_raf_payment` |\n| 20261206083629 | `review_payment_external_id` |

## Dados públicos protegidos por RLS

- `raf_workspaces`: workspace singleton.
- `raf_memberships`: usuário, papel `admin` ou `tenant`, e contrato vinculado.
- `raf_properties`: unidade, ocupação, aluguel e contrato resumido.
- `raf_contracts`: histórico/contrato, usuário do inquilino e vigência.
- `raf_charges`: aluguel, receitas e despesas; competência é sempre o primeiro dia do mês.
- `raf_payments`: baixas parciais, `paid_on`, autor da criação, confirmação e estorno.
- `public.void_raf_payment`: estorno transacional com motivo e auditoria, sem apagar a baixa.
- `raf_payment_submissions`: aviso/comprovante enviado pelo inquilino, separado da baixa confirmada.
- `raf_attachments`: metadados dos documentos no bucket privado.
- `raf_pix_config`: chave Pix compartilhada do workspace.
- `raf_import_runs`: fingerprint da origem para impedir importação duplicada.
- `raf_audit_log`: histórico de ações administrativas.

A baixa de aluguel tem índices únicos por workspace/origem e por contrato/competência. Isso impede duplicidade mesmo quando duas abas tentam gravar ao mesmo tempo. O estorno marca `voided_at`/`void_reason`; o valor deixa de compor o saldo, mas permanece consultável.

## Autorização

As funções privadas `private.is_raf_admin()` e `private.is_raf_tenant_for(uuid)` usam o vínculo em `raf_memberships`, nunca dados editáveis do perfil. Inquilinos só leem o próprio contrato, cobranças, pagamentos, documentos e submissões. Eles não recebem permissão de inserir diretamente em `raf_payments`.

## Revisão transacional

`public.review_raf_payment_submission(uuid, text, date, text)` é uma função SECURITY INVOKER exposta apenas para `authenticated`. Ela:

1. exige um administrador;
2. bloqueia a submissão e a cobrança;
3. confere o saldo confirmado e rejeita excesso;
4. em `accept`, insere a baixa com a data efetiva e registra a auditoria;
5. em `reject`, apenas registra a decisão;
6. retorna o saldo restante.

A chamada sem usuário autenticado falha com `42501`.

## Storage

O bucket `raf-private` é privado, limitado a 15 MB e aceita PDF/JPEG/PNG/WebP. Os caminhos começam pelo UUID do contrato. O portal gera links assinados temporários; nenhum anexo privado é publicado no GitHub Pages.

## Estado atual

O workspace existe, mas `raf_memberships`, imóveis, contratos, cobranças, pagamentos, submissões e anexos estão vazios. Nenhum dado real foi migrado.
