# Portal do Cliente — fase demonstrativa

- Frontend independente em public/portal, com fixtures fictícias em memória.
- Sem autenticação, sem dados reais, sem acesso a cadastros administrativos, sem PIX válido.
- Dashboard, pagamentos, relatório individual, CSV, impressão/PDF, recibos fictícios, contrato de exemplo, perfil e PWA.
- Simulação de comprovante: apenas muda para Em análise, nunca confirma o pagamento.
- Futuro: Auth + vínculo usuário/contrato, RLS, armazenamento privado, confirmação de pagamento via backend, auditoria. Nenhum segredo no frontend.
- As duas áreas não compartilham registros reais nesta fase. A navegação administrativa é exclusivamente para a demonstração atual; antes de produção, proteger os dois ambientes e remover esse link do portal.
