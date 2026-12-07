const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const online=fs.readFileSync('public/raf-online.js','utf8');

test('recibo usa número determinístico e a emissão original da baixa',()=>{
  assert.match(online,/function receiptNumber\(payment\)/);
  assert.match(online,/payment\?\.external_id\|\|payment\?\.id/);
  assert.match(online,/function receiptIssuedAt\(payment\)/);
  assert.match(online,/payment\?\.confirmed_at\|\|null/);
  assert.match(online,/Emitido originalmente em/);
  assert.match(online,/Data efetiva do pagamento/);
  assert.doesNotMatch(online,/Emitido em '\+safe\(new Date\(\)\.toLocaleString/);
});

test('número e data do recibo são estáveis em reimpressões fictícias',()=>{
  const stableStart=online.indexOf('function normalizeIdentity');
  const stableEnd=online.indexOf('function externalUnit',stableStart);
  const receiptStart=online.indexOf('function receiptNumber');
  const receiptEnd=online.indexOf('function openTenantReceipt',receiptStart);
  const sandbox={module:{exports:{}}};
  vm.runInNewContext("function asArray(x){return Array.isArray(x)?x:[]}\n"+online.slice(stableStart,stableEnd)+online.slice(receiptStart,receiptEnd)+"\nmodule.exports={receiptNumber,receiptIssuedAt,sortedActivePayments};",sandbox);
  const one={id:'payment-1',external_id:'legacy-payment-entry-1',amount_cents:60000,paid_on:'2025-02-09',created_at:'2025-02-09T12:00:00Z',confirmed_at:'2025-02-09T12:00:00Z'};
  const two={id:'payment-2',external_id:'legacy-payment-entry-2',amount_cents:60000,paid_on:'2025-02-10',created_at:'2025-02-10T12:00:00Z'};
  assert.equal(sandbox.module.exports.receiptNumber(one),sandbox.module.exports.receiptNumber({...one}));
  assert.notEqual(sandbox.module.exports.receiptNumber(one),sandbox.module.exports.receiptNumber(two));
  assert.equal(sandbox.module.exports.receiptIssuedAt(one),'2025-02-09T12:00:00Z');
  assert.equal(sandbox.module.exports.receiptIssuedAt({id:'old-payment',created_at:'2026-12-07T00:00:00Z'}),null);
  assert.deepEqual(sandbox.module.exports.sortedActivePayments([{...two,charge_id:'c'},{...one,charge_id:'c',voided_at:null}], 'c').map(x=>x.id),['payment-1','payment-2']);
});

test('recibo parcial, quitação e estorno permanecem vinculados à baixa',()=>{
  assert.match(online,/const kind=remaining\?'Recibo parcial':'Recibo de quitação'/);
  assert.match(online,/sortedActivePayments\(data\.payments,charge\.id\)/);
  assert.match(online,/recibo invalidado/);
  assert.match(online,/Em caso de estorno, ele fica invalidado/);
  assert.match(online,/receiptNumber\(payment\)/);
});
