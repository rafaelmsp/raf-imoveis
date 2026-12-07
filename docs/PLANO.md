# RAF Imóveis — Plano v1.2

## Infraestrutura
Repositório dedicado público apenas para código estático, branch main; Pages por Actions, HTTPS. Banco Supabase separado, região São Paulo, Auth, RLS por imóvel e associação, Storage privado, Realtime. Dois projetos gratuitos ativos na organização: não alterar projetos existentes sem autorização. Usar somente chave publishable no frontend. Nenhum dado financeiro real no Git.

## Funcionalidades
Dashboard: saldo anterior, saldo de caixa, resultado do mês, receitas/despesas efetivas e previstas, pendências, gráficos. Imóveis: unidades, ocupação, contratos, vencimentos, locatários, reajustes. Financeiro: geração mensal idempotente de aluguéis, recebimentos e pagamentos parciais, recorrência, descontos, juros, comprovantes, recibos. Contas Levantadas — Rafael: prestação por competência, repasses, despesas, adiantamentos próprios, reembolsos, saldo e anexos; vincular lançamentos sem duplicidade. Relatórios mensal/anual, aluguéis recebidos/pendentes, inadimplência, contas pagas/a pagar, Rafael, reembolsos, extrato, rentabilidade, ocupação, comparativo e consolidado; filtros e PDF/Excel/WhatsApp. Fechamento bloqueado no banco e reabertura auditada. Usuários: administrador e familiares leitores por convite, sem cadastro público.

## Regras
NUMERIC(14,2), competência distinta de data de liquidação, saldo anterior + receitas efetivas - despesas efetivas, transferências internas não integram receita/despesa consolidada. RLS em tabelas expostas, acesso por imóvel/role, operações atômicas e idempotentes. Anexos privados. PWA cacheia apenas shell público; lançamentos online, sem dados financeiros em cache offline.

## UX e artes
Azul marinho e laranja, identidade original, desktop com menu lateral, mobile com navegação inferior e uma coluna em telas estreitas, claro/escuro. Artes independentes: login-desktop.webp, login-mobile.webp, dashboard-hero.webp, apartamentos.webp, alugueis.webp e patrimonio.webp em public/assets/art/. Não usar imagens como interface.

## Entrega
1. Repositório, Pages, Actions, shell PWA e prévia visual.
2. Inserir artes WebP e validar interface responsiva.
3. Criar Supabase dedicado após resolver quota; migrations, auth, RLS e Storage.
4. Implementar CRUD, lançamentos, pagamentos, sincronização, relatórios reais, fechamento e auditoria.
5. Testar permissões, cálculos, isolamento, instalação e sincronização em múltiplos aparelhos.

A prévia usa exclusivamente dados fictícios. Não está pronta para uso financeiro real.

## Estado da branch online

A branch `feat/online-supabase` já contém a fundação Supabase, migrador V36 idempotente, portal autenticado, revisão transacional de comprovantes, estorno auditado, backup/restauração protegidos, recibos parciais/quitação e documentos privados por link assinado. A publicação real continua bloqueada até criar as contas de aceite, executar a fixture em cópia, testar dois administradores e dois inquilinos em dispositivos diferentes e liberar um inquilino piloto.
