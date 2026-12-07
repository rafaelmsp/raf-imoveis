# Recibos do portal

O recibo do portal é derivado da baixa confirmada, sem criar uma segunda movimentação:

- número: RAF-REC- mais um identificador determinístico do external_id (ou do UUID) da baixa;
- data de emissão original: created_at da baixa, com confirmed_at apenas como fallback já registrado; quando os dois não existem, o documento mostra “não registrada”;
- data efetiva: paid_on;
- valor e saldo após a baixa: calculados pelos pagamentos ativos da cobrança em ordem de data efetiva, criação e UUID;
- competência, imóvel/unidade, contrato, pagador e recebedor: somente os dados mínimos já disponíveis para o contrato/Pix;
- baixa parcial e quitação recebem títulos diferentes;
- estorno mantém a baixa e seu número no histórico, mas o portal marca o documento como invalidado e não oferece uma nova emissão válida.

Não foi necessária alteração de banco: as colunas existentes de raf_payments já preservam o UUID, external_id, created_at, confirmed_at, paid_on e voided_at. Registros antigos sem data de emissão não recebem uma data inventada.

O aceite visual de abrir, reimprimir, imprimir/PDF, segunda baixa, estorno e viewport móvel ainda deve ser executado com fixtures fictícias em navegador; o Actions valida a lógica e a regressão textual, não substitui esse aceite visual.
