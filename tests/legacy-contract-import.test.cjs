const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const online=fs.readFileSync('public/raf-online.js','utf8');

function helpers(){
  const start=online.indexOf('function asArray');
  const end=online.indexOf('async function readRemote');
  assert.ok(start>=0&&end>start,'helper boundary not found');
  const sandbox={module:{exports:{}}};
  vm.runInNewContext("const WORKSPACE='00000000-0000-0000-0000-000000000001';\n"+online.slice(start,end)+"\nmodule.exports={legacyContractPlan,contractRows,externalContract};",sandbox);
  return sandbox.module.exports;
}

function fixture(){
  return {
    version:2,
    units:[{
      id:'fundos-101',
      unit:'AP 101 Fundos',
      occupied:true,
      rent:120000,
      due:10,
      tenant:{name:'Bruno Atual',email:'bruno@example.invalid'},
      lease:{start:'2025-02-01',end:'2026-01-31',deposit:240000,notes:'contrato atual'}
    }],
    entries:[
      {id:'rent-2025-01-fundos-101',unitId:'fundos-101',kind:'income',category:'rent',description:'Aluguel janeiro — Alice',amount:110000,paid:110000,month:'2025-01',due:'2025-01-10',tenantName:'Alice Anterior',payments:[{id:'p-alice',amount:110000,date:'2025-01-09'}]},
      {id:'rent-2025-02-fundos-101',unitId:'fundos-101',kind:'income',category:'rent',description:'Aluguel fevereiro — Bruno',amount:120000,paid:60000,month:'2025-02',due:'2025-02-10',tenantName:'Bruno Atual',payments:[{id:'p-bruno-1',amount:60000,date:'2025-02-09'}]},
      {id:'rent-2025-03-fundos-101',unitId:'fundos-101',kind:'income',category:'rent',description:'Aluguel março — Bruno',amount:120000,paid:120000,month:'2025-03',due:'2025-03-10',tenantName:'Bruno Atual',payments:[{id:'p-bruno-2',amount:120000,date:'2025-03-09'}]},
      {id:'legacy-ambiguous',unitId:'fundos-101',kind:'income',category:'rent',description:'Lançamento sem inquilino',amount:120000,paid:0,month:'2024-01',due:'2024-01-10',payments:[]}
    ]
  };
}

test('contratos históricos usam identidade por inquilino/período, não somente pelo imóvel',()=>{
  const api=helpers();
  const plan=api.legacyContractPlan(fixture());
  assert.equal(plan.rows.length,2,'Alice e Bruno devem ser contratos distintos');
  const alice=plan.entryPlans.get('rent-2025-01-fundos-101');
  const bruno=plan.entryPlans.get('rent-2025-02-fundos-101');
  assert.ok(alice&&bruno);
  assert.notEqual(alice.external_id,bruno.external_id);
  assert.match(alice.external_id,/legacy-contract-/);
  assert.doesNotMatch(alice.external_id,/legacy-contract-fundos-101$/);
  assert.equal(plan.entryPlans.get('rent-2025-03-fundos-101').external_id,bruno.external_id);
  assert.equal(plan.needsReview.length,1);
  assert.equal(plan.needsReview[0].entry_id,'legacy-ambiguous');
});

test('reimportação da mesma origem é determinística e não duplica contratos',()=>{
  const api=helpers();
  const first=api.legacyContractPlan(fixture());
  const second=api.legacyContractPlan(JSON.parse(JSON.stringify(fixture())));
  assert.deepEqual(first.rows.map(x=>x.external_id),second.rows.map(x=>x.external_id));
  assert.equal(new Set(first.rows.map(x=>x.external_id)).size,first.rows.length);
  assert.equal(second.entryPlans.get('rent-2025-01-fundos-101').external_id,first.entryPlans.get('rent-2025-01-fundos-101').external_id);
});

test('entradas sem atribuição segura ficam marcadas para revisão',()=>{
  const api=helpers();
  const data=fixture();
  data.entries.push({id:'missing-unit',unitId:'desconhecida',kind:'income',category:'rent',description:'Sem unidade',amount:100,paid:0,month:'2025-04',due:'2025-04-10',payments:[]});
  const plan=api.legacyContractPlan(data);
  assert.equal(plan.entryPlans.get('missing-unit'),null);
  assert.ok(plan.needsReview.some(x=>x.entry_id==='missing-unit'&&x.reason==='contract-identity-missing'));
});


test('mesmo inquilino em unidades diferentes não compartilha contrato',()=>{
  const api=helpers();
  const data=fixture();
  data.units.push({id:'lojas-A',unit:'Loja A',occupied:true,rent:120000,due:10,tenant:{name:'Bruno Atual'},lease:{start:'2025-02-01',end:'2026-01-31',deposit:0,notes:''}});
  data.entries.push({id:'rent-2025-02-lojas-A',unitId:'lojas-A',kind:'income',category:'rent',description:'Loja A',amount:120000,paid:0,month:'2025-02',due:'2025-02-10',tenantName:'Bruno Atual',payments:[]});
  const plan=api.legacyContractPlan(data);
  const first=plan.entryPlans.get('rent-2025-02-fundos-101');
  const second=plan.entryPlans.get('rent-2025-02-lojas-A');
  assert.ok(first&&second);
  assert.notEqual(first.external_id,second.external_id);
});

test('mesmo nome fora da vigência conhecida não é atribuído por adivinhação',()=>{
  const api=helpers();
  const data=fixture();
  data.entries.push({id:'same-name-old-period',unitId:'fundos-101',kind:'income',category:'rent',description:'Período anterior',amount:120000,paid:0,month:'2024-01',due:'2024-01-10',tenantName:'Bruno Atual',payments:[]});
  const plan=api.legacyContractPlan(data);
  assert.equal(plan.entryPlans.get('same-name-old-period'),null);
  assert.ok(plan.needsReview.some(x=>x.entry_id==='same-name-old-period'&&x.reason==='entry-outside-current-contract-period'));
});

test('leitura remota segue contrato da cobrança e preserva o identificador no ledger local',()=>{
  assert.match(online,/const contractById=new Map/);
  assert.match(online,/const c=contractById\.get\(ch\.contract_id\)/);
  assert.match(online,/contractExternalId:c\?\.external_id/);
  assert.doesNotMatch(online,/const contractByProperty=new Map/);
  assert.match(online,/needs_review:plan\.needsReview/);
  assert.match(online,/payment-issued-date-missing/);
  assert.match(online,/confirmed_at:confirmedAt/);
});
