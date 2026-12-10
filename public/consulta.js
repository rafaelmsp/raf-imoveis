(function(){
'use strict';
const root=document.getElementById('screen');
const fmt=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const date=s=>validDate(s)?s.split('-').reverse().join('/'):'Não registrada';
const monthName=m=>new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00:00Z'));
let month=today().slice(0,7),route='inicio',filter='all',state=null;
const tabs=[['inicio','home','Resumo'],['rafael','clipboard','Rafael'],['alugueis','key','Aluguéis'],['financeiro','wallet','Contas']];
const n=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x};
const btn=(text,fn,cls)=>{const b=n('button',cls,text);b.type='button';b.onclick=fn;return b};
const icon=name=>{const i=n('span','ux-icon');i.style.setProperty('--icon','url(./assets/icons/'+name+'.svg)');i.setAttribute('aria-hidden','true');return i};
const total=(rows,fn)=>rows.reduce((a,e)=>a+fn(e),0);
const open=e=>e.amount-e.paid;
const tone=e=>e.paid===e.amount?'paid':e.due<today()?'late':e.paid?'partial':'waiting';
const label=e=>e.paid===e.amount?'Pago':e.due<today()?(e.paid?'Pago em parte · atrasado':'Atrasado'):e.paid?'Pago em parte':'Em aberto';
function go(k,f='all'){filter=f;route=k;render();window.scrollTo(0,0)}
function read(){rentalReadError=false;state=readRentalState()}
function metric(title,value,detail,action,style){const b=btn('',action,'card raf48-metric '+(style||''));const art=n('span','raf49-metric-icon');art.append(icon(({'Aluguéis recebidos':'check','Falta receber':'wallet','Contas pagas':'check','Contas a pagar':'calendar'})[title]||'wallet'));b.append(art,n('span','',title),n('strong','',value),n('small','',detail));return b}
function notice(text){return n('p','raf48-note',text)}
function heading(title,sub){const h=n('section','raf48-heading raf49-banner');h.style.setProperty('--raf49-art','url(./assets/art/'+({inicio:'dashboard-hero',rafael:'patrimonio',alugueis:'alugueis',financeiro:'patrimonio'}[route]||'dashboard-hero')+'.webp)');h.append(n('small','raf49-kicker','RAF IMÓVEIS'),n('h1','',title),n('p','',sub));return h}
function entry(e,isRent=false){
 const a=n('article','card raf48-row raf50-state-'+tone(e)),h=n('div','raf48-rowhead'),info=n('div');
 info.append(n('h3','',isRent?(initialProperties().find(u=>u.id===e.unitId)?.unit||e.description):e.description),n('span','muted',isRent?(e.tenantName||'Inquilino não informado')+' · '+monthName(e.month):e.kind==='expense'?'Despesa':'Receita'));
 h.append(info,n('span','raf48-badge '+tone(e),label(e)));a.append(h,n('strong','raf48-value',fmt(e.amount)),n('p','','Vencimento: '+date(e.due)));
 if(e.paid>0){a.append(n('p','raf50-received','Pago: '+fmt(e.paid)));const p=Array.isArray(e.payments)?e.payments:[];for(const x of p)if(validDate(x.date)&&Number.isSafeInteger(x.amount))a.append(n('p','muted','Pagamento em '+date(x.date)+' · '+fmt(x.amount)))}
 if(e.chargeParts){const p=e.chargeParts;for(const [title,value] of [['Aluguel',p.rent],['IPTU',p.iptu],['Água',p.water],['Multa por atraso',p.fine]])a.append(n('p','muted',title+': '+fmt(value)));const diff=(e.payments||[]).reduce((total,x)=>total+Math.max(0,(x.grossReceived||x.amount)-x.amount),0);if(diff)a.append(n('p','raf48-open','Valor a conferir: '+fmt(diff)))}
 if(open(e)>0)a.append(n('p','raf48-open', (e.kind==='income'?'Falta receber: ':'Falta pagar: ')+fmt(open(e))));
 if(e.receipt&&validAttachment(e.receipt)&&!rafOnlineMemory())a.append(btn('Ver comprovante',()=>viewAttachment(e.receipt)));
 if(isRent&&e.rentReceipt){a.append(n('p','muted','Recibo emitido em '+date(e.rentReceipt.issuedOn)))}
 return a
}
function render(){
 root.replaceChildren();const all=state?.entries||[],rows=all.filter(e=>e.month===month),rents=rows.filter(isRentalEntry),income=rows.filter(e=>e.kind==='income'),expenses=rows.filter(e=>e.kind==='expense'),late=all.filter(e=>isRentalEntry(e)&&open(e)>0&&e.due<today()),raf=rows.filter(e=>e.rafael);
 for(const id of ['desktop','mobile']){const nav=document.getElementById(id);nav.replaceChildren();for(const [k,i,t] of tabs){const a=n('a',route===k?'active':'');a.href='#'+k;a.append(icon(i),n('span','',t));if(route===k)a.setAttribute('aria-current','page');a.onclick=ev=>{ev.preventDefault();go(k)};nav.append(a)}}
 document.getElementById('pageTitle').textContent='Consulta simples';
 const bar=n('div','raf48-month'),prev=btn('‹',()=>shift(-1)),next=btn('›',()=>shift(1)),m=n('input');m.type='month';m.value=month;m.setAttribute('aria-label','Escolher mês');m.onchange=()=>{if(/^\d{4}-\d{2}$/.test(m.value)){month=m.value;render()}};prev.setAttribute('aria-label','Mês anterior');next.setAttribute('aria-label','Próximo mês');bar.append(prev,m,next);root.append(bar);
 if(rentalReadError){root.append(notice('Não foi possível ler os dados salvos. Peça ajuda ao Rafael.'));return}
 if(!state){root.append(notice('Ainda não há dados salvos neste aparelho. Os dados do Rafael estarão disponíveis aqui quando a sincronização for ativada.'));return}
 if(route==='inicio'){
 root.append(heading('Resumo do mês',monthName(month)));const grid=n('div','raf48-grid');
 grid.append(metric('Aluguéis recebidos',fmt(total(rents,e=>e.paid)),rents.filter(e=>!open(e)).length+' aluguel(is) pago(s)',()=>go('alugueis','paid'),'positive'),metric('Falta receber',fmt(total(rents,open)),'Aluguéis deste mês',()=>go('alugueis','open'),'raf50-pending'),metric('Contas pagas',fmt(total(expenses,e=>e.paid)),'Despesas deste mês',()=>go('financeiro','paid'),'raf50-paid-expense'),metric('Contas a pagar',fmt(total(expenses,open)),'Despesas deste mês',()=>go('financeiro','open'),'raf50-pending'));
 root.append(grid);
 const c=n('section','card raf48-callout raf49-rafael');c.append(n('div','raf49-rafael-art'),n('h2','','Contas do Rafael'),n('p','','Despesas e receitas registradas por Rafael.'),btn('Ver contas do Rafael',()=>go('rafael'),'ux-primary'));root.append(c);
 const a=n('section','card raf48-callout '+(late.length?'raf50-overdue':'raf50-clear'));a.append(n('h2','','Aluguéis atrasados'),n('strong','raf48-value',fmt(total(late,open))),n('p','',late.length+' cobrança(s) em atraso, de todos os meses.'),btn('Ver quem está atrasado',()=>go('alugueis','late')));root.append(a);
 const net=total(income,e=>e.paid)-total(expenses,e=>e.paid);const balance=n('section','card raf48-callout '+(net<0?'raf50-overdue':'raf50-clear'));balance.append(n('h2','','Recebido menos contas pagas'),n('strong','raf48-value',fmt(net)),n('p','muted','Resultado dos registros deste mês. Não é o saldo do banco.'));root.append(balance);return;
 }
 let list=route==='rafael'?raf:route==='alugueis'?(filter==='late'?late:rents):expenses;
 root.append(heading(route==='rafael'?'Contas do Rafael':route==='alugueis'?'Aluguéis':'Contas a pagar e pagas',filter==='late'?'Atrasos de todos os meses':monthName(month)));
 const filters=n('div','raf48-filters');for(const [f,t] of [['all','Todos'],['paid','Pagos'],['open','Em aberto'],...(route==='alugueis'?[['late','Atrasados']]:[])]){const b=btn(t,()=>{filter=f;render()},filter===f?'ux-primary':'');b.setAttribute('aria-pressed',String(filter===f));filters.append(b)}root.append(filters);
 if(filter==='paid')list=list.filter(e=>!open(e));else if(filter==='open')list=list.filter(e=>open(e)>0);
 const summary=n('section','card raf48-callout');summary.append(n('h2','','Total desta lista'),n('strong','raf48-value',fmt(total(list,e=>e.amount))),n('p','','Pago: '+fmt(total(list,e=>e.paid))+' · Falta pagar: '+fmt(total(list,open))));root.append(summary);
 if(!list.length)root.append(notice('Nenhum registro encontrado.'));
 for(const e of [...list].sort((a,b)=>a.due.localeCompare(b.due)))root.append(entry(e,route==='alugueis'));
 if(route==='alugueis'&&filter==='all'){const known=restoreRentalUnits(initialProperties(),state);const missing=known.filter(u=>!rents.some(e=>e.unitId===u.id));if(missing.length){root.append(n('h2','','Imóveis sem cobrança neste mês'));for(const u of missing){const a=n('article','card raf48-row');a.append(n('h3','',u.unit),n('p','',u.occupied===true?'Aluguel ainda não registrado':u.occupied===false?'Imóvel vago':u.occupied==='family'?'Uso da família':'Situação não informada'));root.append(a)}}}
}
function shift(x){const [y,m]=month.split('-').map(Number);month=new Date(Date.UTC(y,m-1+x,1)).toISOString().slice(0,7);render()}
document.body.classList.add('raf48-read');
document.querySelector('aside>small').textContent='Consulta dos registros';
const h=document.querySelector('header'),a=h.querySelector('.raf42-account');if(a){a.textContent='Área do Rafael';a.href=rafOnlineMemory()?'?area=online':'./#inicio'}
const t=document.getElementById('theme');if(localStorage.getItem('theme')==='dark')document.body.classList.add('dark');t.onclick=()=>{document.body.classList.toggle('dark');localStorage.setItem('theme',document.body.classList.contains('dark')?'dark':'light')};t.replaceChildren(icon('moon'));
document.querySelector('.notice').textContent=rafOnlineMemory()?'Consulta online · dados compartilhados.':'Consulta dos dados deste aparelho. Entre online para ver os dados compartilhados.';if(!rafOnlineMemory()){const a=n('a','raf42-account','Entrar online');a.href='?area=acesso';document.querySelector('.notice').append(' ',a)}
for(const a of document.querySelectorAll('.brand'))a.href='?area=consulta';
async function refresh(){if(rafOnlineMemory()){try{RAFOnline.writeLocalRemote(await RAFOnline.readRemote());document.querySelector('.notice').textContent='Consulta online · atualizada às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}catch(err){document.querySelector('.notice').textContent='Não foi possível atualizar online. Última consulta nesta tela; entre novamente para atualizar.';return}}read();render()}
window.addEventListener('storage',e=>{if(e.key===RENT_STORAGE||e.key===null){if(!rafOnlineMemory())void refresh()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()});
if(rafOnlineMemory()){const b=btn('Atualizar dados',()=>void refresh());document.querySelector('.notice').after(b);setInterval(()=>{if(!document.hidden)void refresh()},60000)}
read();render();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
