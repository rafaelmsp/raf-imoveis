const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../public/charge-domain.js');
test('rateio distribui todos os centavos, sem duplicar imóveis',()=>{
 const r=R.split(10001,['b','a','b','c']);
 assert.deepEqual(r,{a:3334,b:3334,c:3333});
 assert.equal(Object.values(r).reduce((s,x)=>s+x,0),10001);
 assert.throws(()=>R.split(100,[]));
});
test('multa única de 10% apenas sobre aluguel, na data do pagamento',()=>{
 const p=R.parts(150000,12000,9500);
 assert.equal(R.sum(R.atDate(p,'2026-10-10','2026-10-10')),171500);
 assert.equal(R.sum(R.atDate(p,'2026-10-10','2026-10-11')),186500);
 assert.equal(R.atDate(R.atDate(p,'2026-10-10','2026-10-11'),'2026-10-10','2026-10-30').fine,15000);
});
test('imóvel isento não paga água; IPTU continua independente',()=>{
 const unit={id:'a',rent:150000,iptuCents:12000,waterExempt:true};
 const record={shares:{a:9500}};
 assert.equal(R.sum(R.base(unit,record)),162000);
 assert.equal(R.sum(R.base({...unit,waterExempt:false},record)),171500);
});
test('valores inválidos e negativos são rejeitados',()=>{
 assert.throws(()=>R.parts(1,-1));assert.throws(()=>R.parts(1.5));
 assert.throws(()=>R.parts(2147483647,1));
});
