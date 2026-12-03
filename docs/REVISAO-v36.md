# Revisão funcional — versão 36

## Corrigido
- Removidas as despesas fictícias predefinidas. Administrador começa sem lançamentos, exceto registros já salvos.
- Migração local do formato v1 de aluguéis para v2: preserva imóveis e cobranças válidos; todos os novos lançamentos, edições e baixas são persistidos.
- Contratos e comprovantes armazenados em IndexedDB, com referências no registro local.
- Novas baixas registram valor, data informada e momento de registro. Baixas antigas não recebem datas inventadas. Exclusão de lançamento com baixa bloqueada; edição preserva valores já liquidados.
- Formulário Rafael inicia pendente; confirmação explícita ao registrar como pago.
- Resultados e gráficos identificados como valores liquidados por competência, não saldo bancário.
- Exportação local de backup JSON de dados textuais (sem anexos ou chave PIX).
- Portal abre tela de acesso não ativado. Demonstração explícita em ?demo=1, sem leitura do cadastro local ou QR real.
- Nenhuma alteração em outros projetos Supabase.

## Limites
- Armazenamento local sem criptografia/autenticação própria, sem sincronização, sem garantia contra limpeza do navegador. A origem compartilhada do GitHub Pages não é fronteira de segurança. Não disponibilizar o portal a clientes reais ainda.
- Backup JSON exportável; restauração automatizada e backup dos anexos pendentes. Arquivos previamente perdidos em versões temporárias não são recuperáveis.
- PIX estático administrativo; titularidade e pagamento não verificados pela instituição financeira, confirmação manual. Não há integração bancária.
- Supabase sem projeto dedicado. SQL é rascunho não aplicado; login, autorização por contrato e operações transacionais servidor ainda pendentes.
- Não há emissão de recibos de quitação reais no portal, fechamento contábil, cálculo contratual de multas/juros ou reajustes automáticos.
