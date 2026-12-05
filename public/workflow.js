/* RAF Imóveis v37 — progressive admin workflow */
(function(){
'use strict';
const root=document.getElementById('screen');
if(!root)return;
let query='',lastRoute='';
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const date=s=>s&&validDate(s)?s.split('-').reverse().join('/'):'Não registrada';
const node=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
const btn=(txt,fn,cls='')=>{const b=node('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
const go=(route)=>{if(location.hash==='#'+route)render();else location.hash=route};
function openRents(f='all'){rentFilter=f;go('alugueis')}
function focusRent(id){const e=entries.find(x=>x.id===id);if(!e)return;month=e.month;pixSelectedId=e.id;go('pix')}
function printableReceipt(e){
 try{
 assertLedgerCurrent();
 if(!isRentalEntry(e)||e.paid!==e.amount)throw Error('Recibo disponível apenas para cobrança de aluguel quitada.');
 const p=Array.isArray(e.payments)?e.payments:[];
 if(!p.length||p.some(x=>!validDate(x.date)||x.date>today()||!Number.isSafeInteger(x.amount)||x.amount<=0)||p.reduce((s,x)=>s+x.amount,0)!==e.paid)throw Error('As datas ou valores das baixas não estão completos. Não é possível emitir quitação automática para este registro.');
 if(!String(e.tenantName||'').trim())throw Error('A cobrança não possui identificação histórica do inquilino. Não emita recibo até conferir o registro.');
 const d=node('dialog','raf37-dialog');const form=node('form');d.append(form);
 form.append(node('h2','','Recibo de aluguel'),node('p','muted','Confira os recebimentos efetivos e identifique quem dará a quitação.'));
 const l=node('label','','Nome do responsável pela quitação');const issuer=node('input');issuer.required=true;issuer.maxLength=180;l.append(issuer);form.append(l);
 const check=node('label','raf37-check');const cb=node('input');cb.type='checkbox';cb.required=true;check.append(cb,document.createTextNode(' Confirmo o recebimento integral e tenho autorização para emitir este recibo.'));form.append(check);
 const footer=node('div','raf37-actions');const submit=node('button','ux-primary','Visualizar recibo');submit.type='submit';footer.append(submit,btn('Cancelar',()=>d.close()));form.append(footer);
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 form.onsubmit=ev=>{ev.preventDefault();try{assertLedgerCurrent();const signer=issuer.value.trim();if(!signer)throw Error('Informe o responsável.');d.close();const receipt=node('dialog','raf37-dialog raf37-receipt');const sheet=node('section','raf37-paper');
 sheet.append(node('small','','RAF IMÓVEIS · QUITAÇÃO DE ALUGUEL'),node('h2','','Recibo de aluguel'),node('h3','',fmt(e.paid)),node('p','',`Recebi de ${e.tenantName}, referente ao imóvel ${units.find(u=>u.id===e.unitId)?.unit||e.description}, a quantia de ${fmt(e.paid)}, correspondente à cobrança de aluguel da competência ${e.month.split('-').reverse().join('/')}, dando quitação exclusivamente a esta cobrança.`));
 const list=node('ul');for(const x of [...p].sort((a,b)=>a.date.localeCompare(b.date)))list.append(node('li','',`${date(x.date)} — ${fmt(x.amount)}`));sheet.append(list,node('p','',`Emitido em ${date(today())}.`),node('p','',`Responsável: ${signer}`),node('p','raf37-sign','__________________________________'),node('small','','Assinatura do responsável · Identificador: '+e.id));
 const actions=node('div','raf37-actions');actions.append(btn('Imprimir / salvar PDF',()=>{document.body.classList.add('raf37-print');try{window.print()}finally{document.body.classList.remove('raf37-print')}},'ux-primary'),btn('Fechar',()=>receipt.close()));
 receipt.append(sheet,actions);receipt.onclose=()=>receipt.remove();document.body.append(receipt);receipt.showModal();
 }catch(err){alert(err.message)}};
 }catch(err){alert(err.message)}
}
function dashboard(){
 if(root.querySelector('.raf37-hub'))return;
 const list=entries.filter(e=>isRentalEntry(e)),selected=list.filter(e=>e.month===month);
 const late=list.filter(e=>e.paid<e.amount&&e.due<today()),open=selected.filter(e=>e.paid<e.amount),ready=units.filter(u=>u.occupied===true&&u.rent>0&&u.due&&!selected.some(e=>e.unitId===u.id));
 const panel=node('section','raf37-hub card');panel.append(node('small','raf37-eyebrow','CENTRAL DE GESTÃO'),node('h2','','O que precisa da sua atenção?'),node('p','muted','Ações rápidas baseadas nos seus registros locais.'));
 const grid=node('div','raf37-grid');
 for(const [label,count,desc,action] of [['Atrasados',late.length,'Todas as competências',()=>{rentArrearsExpanded=true;openRents('late')}],['A receber',open.length,'Cobranças do mês',()=>openRents('unpaid')],['A gerar',ready.length,'Imóveis aptos no mês',()=>openRents('missing')],['Quitados',selected.filter(e=>e.paid===e.amount).length,'Cobranças do mês',()=>openRents('paid')]]){
 const b=btn('',action,'raf37-tile');b.append(node('span','',label),node('strong','',String(count)),node('small','',desc));grid.append(b)}
 panel.append(grid);
 const actions=node('div','raf37-actions');actions.append(btn('Gerenciar imóveis',()=>go('imoveis')),btn('Cobrança Pix',()=>go('pix'),'ux-primary'),btn('Relatórios e backup',()=>go('relatorios')));panel.append(actions);
 root.querySelector('.hero')?.after(panel);
}
function searchCards(route){
 const selector=route==='imoveis'?'.property-unit':'.rent-card';
 const panel=root.querySelector(route==='imoveis'?'.property-overview':'.rent-panel');
 if(!panel||panel.querySelector('.raf37-search'))return;
 const bar=node('div','raf37-search'),label=node('label','','Buscar por imóvel ou inquilino'),input=node('input');input.type='search';input.placeholder='Ex.: AP 201, Loja A, nome';input.value=query;label.append(input);const count=node('small','muted');count.setAttribute('aria-live','polite');bar.append(label,count);
 const apply=()=>{let n=0;for(const card of panel.querySelectorAll(selector)){const visible=normalize(card.textContent).includes(normalize(query.trim()));card.hidden=!visible;if(visible)n++}for(const g of panel.querySelectorAll('.property-group,.rent-group'))g.hidden=![...g.querySelectorAll(selector)].some(c=>!c.hidden);count.textContent=n+' imóvel(is) encontrado(s).'};
 input.addEventListener('input',()=>{query=input.value;apply()});bar.append(btn('Limpar',()=>{query='';input.value='';apply();input.focus()}));
 (panel.querySelector('.property-head,.rent-panel-head')||panel.firstElementChild).after(bar);apply();
}
function receipts(){
 for(const card of root.querySelectorAll('[data-rent-unit]')){
 const u=units.find(x=>x.id===card.dataset.rentUnit),e=u&&rentEntry(u);
 if(!e||e.paid!==e.amount||card.querySelector('.raf37-receipt-btn'))continue;
 const b=btn('Emitir recibo',()=>printableReceipt(e),'raf37-receipt-btn');card.querySelector('.rent-actions')?.append(b);
 }
}

function openPreview(u){
 const d=node('dialog','raf37-dialog');d.style.width='min(94vw,680px)';
 const header=node('div','raf37-actions');header.append(btn('Fechar',()=>d.close()));d.append(node('small','raf37-eyebrow','PRÉVIA ADMINISTRATIVA · NÃO COMPARTILHAR'),node('h2','',u.unit),node('p','muted','Visão local dos dados cadastrados. Não é um portal autenticado nem um link para o inquilino.'),node('h3','',u.tenant.name||'Inquilino não identificado'));
 if(u.occupied!==true){d.append(node('p','muted','Este imóvel não está marcado como locado.'))}
 const list=entries.filter(e=>isRentalEntry(e)&&e.unitId===u.id).sort((a,b)=>b.month.localeCompare(a.month));
 const active=list.filter(e=>e.tenantName&&u.tenant.name&&normalize(e.tenantName)===normalize(u.tenant.name));
 const summary=node('section','card');summary.append(node('small','','Aluguel mensal cadastrado'),node('strong','',u.rent>0?fmt(u.rent):'Não definido'),node('p','muted',u.due?'Vencimento habitual: dia '+u.due:'Vencimento não definido'));d.append(summary,node('h3','','Histórico de cobranças'));
 if(!active.length)d.append(node('p','muted','Nenhuma cobrança identificada com o nome do inquilino atual.'));
 if(active.length!==list.length)d.append(node('p','muted','Cobranças antigas sem identificação correspondente foram omitidas. Confira o cadastro e o histórico antes de emitir documentos.'));
 for(const e of active){
 const row=node('section','card');row.style.marginBottom='10px';const line=node('div','row');const info=node('div');info.append(node('b','',e.month.split('-').reverse().join('/')),node('small','',`Vencimento: ${date(e.due)}`));const right=node('div','right');right.append(node('b','',fmt(e.amount)),node('small','',status(e)));line.append(info,right);row.append(line,node('p','','Recebido: '+fmt(e.paid)+' · Em aberto: '+fmt(e.amount-e.paid)));
 for(const p of e.payments||[])if(validDate(p.date)&&Number.isSafeInteger(p.amount))row.append(node('small','',`Pagamento: ${date(p.date)} · ${fmt(p.amount)}`),node('br'));
 const actions=node('div','raf37-actions');if(e.paid===e.amount)actions.append(btn('Emitir recibo',()=>{d.close();printableReceipt(e)}));else actions.append(btn('Gerar Pix',()=>{d.close();focusRent(e.id)},'ux-primary'),btn('Registrar pagamento',()=>{d.close();payDialog(e)}));row.append(actions);d.append(row)
 }
 d.append(header);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
function previews(){
 for(const card of root.querySelectorAll('.property-unit')){
 const u=units.find(x=>x.id===card.dataset.unitId);if(!u||card.querySelector('.raf37-preview'))continue;
 card.append(btn('Prévia do portal',()=>openPreview(u),'raf37-preview'));
 }
}

function enhance(){
 observer.disconnect();
 try{const route=location.hash.slice(1)||'inicio';if(route!==lastRoute){query='';lastRoute=route}if(route==='inicio')dashboard();if(route==='imoveis'||route==='alugueis')searchCards(route);if(route==='alugueis')receipts();if(route==='imoveis')previews();}
 finally{observer.observe(root,{childList:true,subtree:true})}
}
const observer=new MutationObserver(enhance);
enhance();
})();
