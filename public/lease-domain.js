/* Regras comuns de locação. Persistência e autorização pertencem à camada de dados. */
(()=>{
 'use strict';
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 function receiptData(e,unit,now){
  check(e&&e.kind==='income'&&e.category==='rent'&&e.unitId===unit?.id,'Cobrança de aluguel inválida.');
  check(Number.isSafeInteger(e.amount)&&e.amount>0&&e.paid===e.amount,'A cobrança precisa estar integralmente quitada.');
  check(typeof e.tenantName==='string'&&e.tenantName.trim(),'Inquilino histórico não identificado.');
  check(typeof e.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(e.month)&&validDate(now),'Competência ou data inválida.');
  const p=e.payments;
  check(Array.isArray(p)&&p.length&&p.every(x=>validDate(x.date)&&x.date<=now&&Number.isSafeInteger(x.amount)&&x.amount>0)&&p.reduce((a,x)=>a+x.amount,0)===e.paid,'Histórico de baixas incompleto. Confira os valores e datas.');
  return {entryId:e.id,unitId:unit.id,unit:unit.unit,tenant:e.tenantName,month:e.month,amount:e.paid,payments:p.map(x=>({date:x.date,amount:x.amount})).sort((a,b)=>a.date.localeCompare(b.date)||a.amount-b.amount)};
 }
 function issue(e,unit,signer,now,id){
  check(typeof signer==='string'&&signer.trim()&&signer.trim().length<=180,'Informe o responsável pela quitação.');
  check(typeof id==='string'&&id.length>0,'Identificador inválido.');
  return {version:1,id,...receiptData(e,unit,now),issuer:signer.trim(),issuedOn:now};
 }
 function verify(e,unit){
  const r=e?.rentReceipt;if(!r)return null;
  check(r.version===1&&typeof r.id==='string'&&r.id&&typeof r.issuer==='string'&&r.issuer.trim()&&r.issuer.length<=180&&validDate(r.issuedOn),'Recibo inválido.');
  const expected=receiptData(e,unit,r.issuedOn);
  for(const k of Object.keys(expected))check(JSON.stringify(r[k])===JSON.stringify(expected[k]),'Recibo divergente da cobrança. Confira o histórico.');
  return r;
 }
 globalThis.RafLease=Object.freeze({issue,verify,receiptData});
})();
