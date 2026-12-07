const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const online=fs.readFileSync('public/raf-online.js','utf8');

test('recibo usa número determinístico e a emissão original da baixa',()=>{
  assert.match(online,/function receiptNumber\(payment\)/);
  assert.match(online,/payment\?\.external_id\|\|payment\?\.id/);
  assert.match(online,/function receiptIssuedAt\(payment\)/);
  assert.match(online,/payment\?\.created_at\|\|payment\?\.confirmed_at/);
  assert.match(online,/Emitido originalmente em/);
  assert.match(online,/Data efetiva do pagamento/);
  assert.doesNotMatch(online,/Emitido em '\+safe\(new Date\(\)\.toLocaleString/);
});

test('recibo parcial, quitação e estorno permanecem vinculados à baixa',()=>{
  assert.match(online,/const kind=remaining\?'Recibo parcial':'Recibo de quitação'/);
  assert.match(online,/sortedActivePayments\(data\.payments,charge\.id\)/);
  assert.match(online,/recibo invalidado/);
  assert.match(online,/Em caso de estorno, ele fica invalidado/);
  assert.match(online,/receiptNumber\(payment\)/);
});
