/* Read-only inventory of the browser data before an online migration. */
(function(){
'use strict';
const root=document.getElementById('screen');
const money=value=>(value/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const mask=value=>value.length<=4?'••••':'••••'+value.slice(-4);
async function preview(){
 assertLedgerCurrent();
 const baseline=rentalBaseline;
 const pixRaw=localStorage.getItem(PIX_STORAGE);
 const snapshot=ledgerSnapshot();
 const refs=[...snapshot.units.map(u=>u.contract),...snapshot.entries.map(e=>e.receipt)].filter(Boolean);
 const unique=[...new Map(refs.map(ref=>[ref.id,ref])).values()];
 const missing=[];
 for(const ref of unique){
  try{const file=await getAttachment(ref);if(file.size!==ref.size||file.type!==ref.type)missing.push(ref.name)}
  catch{missing.push(ref.name)}
 }
 if(localStorage.getItem(RENT_STORAGE)!==baseline||localStorage.getItem(PIX_STORAGE)!==pixRaw)throw Error('Dados alterados durante a conferência. Recarregue e tente novamente.');
 let pix='Não configurado';
 if(pixRaw){const value=JSON.parse(pixRaw);pix=String(value.type||'Chave')+' '+mask(String(value.key||''))+' · '+(value.mode==='real'?'real':'teste')}
 const rent=snapshot.entries.filter(e=>e.category==='rent');
 return [
  ['Imóveis',snapshot.units.length],['Cobranças de aluguel',rent.length],['Outros lançamentos',snapshot.entries.length-rent.length],
  ['Valor cobrado em aluguéis',money(rent.reduce((sum,e)=>sum+e.amount,0))],
  ['Valor recebido em aluguéis',money(rent.reduce((sum,e)=>sum+e.paid,0))],
  ['Saldo aberto de aluguéis',money(rent.reduce((sum,e)=>sum+e.amount-e.paid,0))],
  ['Anexos referenciados',unique.length],['Anexos faltantes',missing.length],['Pix',pix]
 ].map(([label,value])=>`${label}: ${value}`).join('\n')+(missing.length?'\nArquivos faltantes: '+missing.join(', '):'');
}
function enhance(){
 const target=root.querySelector('#raf39-backup');
 if(!target||target.querySelector('#raf-migration-preview'))return;
 const button=document.createElement('button');button.id='raf-migration-preview';button.type='button';button.textContent='Conferir dados para migração';
 const output=document.createElement('pre');output.className='muted';output.setAttribute('role','status');
 button.onclick=async()=>{button.disabled=true;output.textContent='Conferindo dados e anexos…';try{output.textContent=await preview()}catch(error){output.textContent=error.message}finally{button.disabled=false}};
 target.append(button,output);
}
new MutationObserver(enhance).observe(root,{childList:true,subtree:true});enhance();
})();
