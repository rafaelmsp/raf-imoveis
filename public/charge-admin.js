/* Administração das taxas: sem alteração retroativa de cobranças já emitidas. */
function waterSettingsView(){
 const record=waterByMonth[month],count=Object.keys(record?.shares||{}).length;
 return '<section class="section card"><h2>Rateio da água do mês</h2><p>Valor total: <strong>'+fmt(record?.total||0)+'</strong> · Imóveis participantes: <strong>'+count+'</strong></p><p class="muted">Divida a conta entre os imóveis selecionados, excluindo os isentos. A divisão fica registrada por mês. Não altera cobranças anteriores automaticamente.</p><button class="ux-primary" type="button" data-water-config>Configurar água do mês</button></section>'
}
function waterSettingsDialog(){
 const current=waterByMonth[month],eligible=units.filter(u=>!u.waterExempt),selected=current?Object.keys(current.shares):eligible.filter(u=>u.occupied===true).map(u=>u.id);
 modal('Rateio da água — '+month,'<label>Valor total da água (R$)<input name="waterTotal" type="number" min="0" step=".01" max="21474836.47" value="'+((current?.total||0)/100)+'" required></label><h3>Imóveis que pagam água</h3><p class="muted">Selecione os imóveis participantes. Os isentos não aparecem nesta lista.</p>'+eligible.map(u=>'<label class="raf54-check"><input type="checkbox" name="waterUnit" value="'+esc(u.id)+'" '+(selected.includes(u.id)?'checked':'')+'> '+esc(u.unit)+'</label>').join('')+'<p class="muted" data-water-preview></p>',f=>{
 const total=RafCharges.money(Math.round(Number(f.get('waterTotal'))*100)),ids=f.getAll('waterUnit').filter(id=>eligible.some(u=>u.id===id)),shares=RafCharges.split(total,ids);const previous=waterByMonth;waterByMonth={...waterByMonth,[month]:{total,shares}};try{persistRentState()}catch(err){waterByMonth=previous;throw err}
 });
 const d=[...document.querySelectorAll('dialog')].at(-1),form=d.querySelector('form');const preview=()=>{try{const total=RafCharges.money(Math.round(Number(form.elements.waterTotal.value)*100)),ids=[...form.querySelectorAll('[name=waterUnit]:checked')].map(x=>x.value),shares=RafCharges.split(total,ids),values=Object.values(shares);d.querySelector('[data-water-preview]').textContent=ids.length+' imóveis · '+(values.length?fmt(Math.min(...values))+(Math.min(...values)!==Math.max(...values)?' a '+fmt(Math.max(...values)):''):'—')+' por imóvel'}catch(e){d.querySelector('[data-water-preview]').textContent=e.message}};form.addEventListener('input',preview);preview()
}
function rentPartsView(e,u){
 const p=e?.chargeParts||(!e&&u.rent>0?RafCharges.base(u,waterByMonth[month]):null);
 if(!p)return e&&!e.paid&&!e.rentReceipt?'<button type="button" data-rent-parts="'+esc(e.id)+'">Discriminar taxas</button>':'';
 const fine=e&&e.paid<e.amount&&e.due<today()?Math.max(p.fine,Math.round(p.rent/10)):p.fine;const difference=(e?.payments||[]).reduce((n,x)=>n+Math.max(0,(x.grossReceived||x.amount)-x.amount),0);
 return '<div class="raf54-parts"><span>Aluguel <b>'+fmt(p.rent)+'</b></span><span>IPTU '+esc(e?.iptuInstallment||u.iptuInstallment||'')+' <b>'+fmt(p.iptu)+'</b></span><span>Água <b>'+fmt(p.water)+'</b></span><span>Multa registrada <b>'+fmt(p.fine)+'</b></span>'+(fine>p.fine?'<span class="negative">Multa prevista se pagar hoje <b>'+fmt(fine)+'</b></span>':'')+(difference?'<span class="negative">Valor recebido a conciliar <b>'+fmt(difference)+'</b></span>':'')+'</div>'
}
function editRentParts(e){
 if(e.paid||e.rentReceipt){alert('Cobrança com pagamento registrado. Não altere os valores históricos.');return}
 const u=units.find(x=>x.id===e.unitId),p=e.chargeParts||RafCharges.parts(e.amount);
 const field=(label,key,value)=>'<label>'+label+'<input name="'+key+'" type="number" min="0" step=".01" max="21474836.47" value="'+value/100+'" required></label>';
 modal('Detalhar cobrança — '+esc(e.description),field('Aluguel base','rent',p.rent)+field('IPTU','iptu',p.iptu)+field('Água','water',p.water)+'<label>Parcela do IPTU<input name="installment" maxlength="40" value="'+esc(e.iptuInstallment||u?.iptuInstallment||'')+'"></label><p class="muted">A multa de 10% será calculada pela data do pagamento. Confira o aluguel base para não contar taxas duas vezes.</p>',f=>{
 const val=k=>RafCharges.money(Math.round(Number(f.get(k))*100)),parts=RafCharges.parts(val('rent'),val('iptu'),val('water'));if(!parts.rent)throw Error('Informe o aluguel base.');const prev={...e};Object.assign(e,{chargeParts:parts,amount:RafCharges.sum(parts),iptuInstallment:String(f.get('installment')||'').slice(0,40)});try{persistRentState()}catch(err){Object.assign(e,prev);throw err}
 })
}
function feePartsAt(e,date){
 const p=RafCharges.atDate(e.chargeParts,e.due,date);
 if(e.paid>0&&e.chargeParts.fine>p.fine)p.fine=e.chargeParts.fine;
 return p
}
function feePayDialog(e){
 const fields='<p data-fee-preview></p><label>Data real do pagamento<input name="paidOn" type="date" max="'+today()+'" value="'+today()+'" required></label><label>Valor recebido (R$)<input name="amount" type="number" min=".01" step=".01" max="21474836.47" required></label><label>Observação para diferença (se houver)<input name="reconciliation" maxlength="500" placeholder="Ex.: valor excedente a esclarecer"></label><p class="muted">A multa é única e incide somente sobre o aluguel, não sobre água ou IPTU. Confira o comprovante e o crédito no banco.</p>';
 modal('Registrar pagamento',fields,f=>{
 const date=String(f.get('paidOn')),gross=cents(f.get('amount'));if(!validDate(date)||date>today())throw Error('Data de pagamento inválida.');const parts=feePartsAt(e,date),amount=RafCharges.sum(parts);const paid=Math.min(gross,amount-e.paid),difference=gross-paid,note=String(f.get('reconciliation')||'').trim();if(paid<=0)throw Error('Não há saldo em aberto.');if(difference&&(!note||!confirm('Recebido '+fmt(gross)+'; quitar '+fmt(paid)+' e manter '+fmt(difference)+' a conciliar, sem classificar como multa?')))throw Error('Informe o motivo da diferença e confirme a conciliação pendente.');const prev={...e};Object.assign(e,{chargeParts:parts,amount,paid:e.paid+paid,payments:[...(e.payments||[]),{id:crypto.randomUUID(),amount:paid,grossReceived:gross,reconciliationNote:difference?note:'',date,recordedAt:new Date().toISOString()}]});try{persistRentState()}catch(err){Object.assign(e,prev);throw err}
 });
 const d=[...document.querySelectorAll('dialog')].at(-1),form=d.querySelector('form'),date=form.elements.paidOn,amount=form.elements.amount;const update=()=>{if(!validDate(date.value))return;const p=feePartsAt(e,date.value),balance=RafCharges.sum(p)-e.paid;amount.value=balance/100;d.querySelector('[data-fee-preview]').textContent='Aluguel: '+fmt(p.rent)+' · IPTU: '+fmt(p.iptu)+' · Água: '+fmt(p.water)+' · Multa: '+fmt(p.fine)+' · Saldo: '+fmt(balance)};date.addEventListener('change',update);update()
}
document.getElementById('screen').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.hasAttribute('data-water-config'))waterSettingsDialog();if(b.dataset.rentParts){const e=entries.find(x=>x.id===b.dataset.rentParts);if(e)editRentParts(e)}});
