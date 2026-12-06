/* RAF Imóveis v39 — backup local criptografado e restauração validada */
(function(){
'use strict';
const root=document.getElementById('screen');
const MAX=100*1024*1024, MIME=['application/pdf','image/jpeg','image/png','image/webp'];
const onlineBackup=()=>globalThis.__rafOnlineMode===true;
const backupLedgerRaw=()=>onlineBackup()?(globalThis.__rafOnlineLedgerRaw||null):localStorage.getItem(RENT_STORAGE);
const backupPixRaw=()=>onlineBackup()?(globalThis.__rafOnlinePix?JSON.stringify(globalThis.__rafOnlinePix):null):localStorage.getItem(PIX_STORAGE);
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)};
const from64=s=>{assert(typeof s==='string'&&s.length<=MAX*1.4,'Conteúdo de arquivo inválido ou muito grande.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
async function key(password,salt){const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encrypt(data,password){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const raw=encoder.encode(JSON.stringify(data));assert(raw.length<=MAX,'Backup muito grande para exportação única (100 MB).');const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),raw);return {format:'raf-imoveis-encrypted',version:1,salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(ciphertext))}}
async function decrypt(w,password){assert(w.version===1,'Versão de backup criptografado não suportada.');const salt=from64(w.salt),iv=from64(w.iv);assert(salt.length===16&&iv.length===12,'Arquivo inválido.');try{return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(password,salt),from64(w.data))))}catch{throw Error('Senha incorreta ou arquivo danificado.')}}
function refs(s){return [...s.units.map(u=>u.contract),...s.entries.map(e=>e.receipt)].filter(Boolean)}
function validate(s){
 assert(obj(s)&&[1,2].includes(s.version)&&Array.isArray(s.units)&&Array.isArray(s.entries),'Backup não reconhecido.');
 const expected=new Set(initialProperties().map(u=>u.id));
 assert(s.units.length===expected.size&&s.units.every(u=>obj(u)&&expected.has(u.id)&&[true,false,null,'family'].includes(u.occupied)&&Number.isSafeInteger(u.rent)&&u.rent>=0&&(u.due===null||Number.isInteger(u.due)&&u.due>=1&&u.due<=31)&&obj(u.tenant)&&obj(u.lease))&&new Set(s.units.map(u=>u.id)).size===expected.size,'Cadastro de imóveis incompatível ou incompleto.');
 for(const u of s.units){for(const v of Object.values(u.tenant))assert(typeof v==='string'||v===null,'Dados de inquilino inválidos.');for(const v of Object.values(u.lease))assert(typeof v==='string'||typeof v==='number'||v===null,'Dados de contrato inválidos.')}
 assert(s.entries.every(validEntry)&&new Set(s.entries.map(e=>e.id)).size===s.entries.length,'Lançamentos inválidos ou duplicados.');
 for(const e of s.entries){if(e.category==='rent')assert(isRentalEntry(e)&&expected.has(e.unitId),'Cobrança de imóvel inválida.');for(const k of ['tenantName','category','paymentMethod'])if(e[k]!=null)assert(typeof e[k]==='string','Campo de lançamento inválido.');if(e.payments!=null){assert(Array.isArray(e.payments)&&e.payments.every(p=>obj(p)&&validDate(p.date)&&Number.isSafeInteger(p.amount)&&p.amount>0)&&e.payments.reduce((a,p)=>a+p.amount,0)<=e.paid,'Histórico de pagamento inválido.')}}
 for(const r of refs(s))assert(validAttachment(r)&&MIME.includes(r.type)&&r.size<=15*1024*1024,'Referência de documento inválida.');
 return s;
}
function pixValue(p){if(p===null)return null;assert(obj(p)&&['real','demo'].includes(p.mode),'Configuração PIX inválida.');return {...RafPix.config(p),mode:p.mode}}
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
async function snapshot(){assertLedgerCurrent();const baseline=rentalBaseline,pixRaw=backupPixRaw(),ledgerRaw=backupLedgerRaw(),ledger=validate(JSON.parse(JSON.stringify(ledgerSnapshot()))),files=[];for(const r of new Map(refs(ledger).map(r=>[r.id,r])).values()){const blob=await getAttachment(r);assert(blob.size===r.size&&blob.type===r.type,'Documento ausente ou incompatível: '+r.name);files.push({ref:r,data:b64(new Uint8Array(await blob.arrayBuffer()))})}assert(backupLedgerRaw()===baseline&&backupPixRaw()===pixRaw,'Dados alterados nesta aba. Recarregue e tente novamente.');return {format:'raf-imoveis-full',version:1,createdAt:new Date().toISOString(),ledger,pix:pixRaw?pixValue(JSON.parse(pixRaw)):null,files}}
async function prepare(w,password){
 if(w.format==='raf-imoveis-encrypted')w=await decrypt(w,password);
 if(w.format==='raf-imoveis-online'){assert(onlineBackup()&&globalThis.RAFOnline?.prepareRemoteBackup,'Backup online só pode ser restaurado na área autenticada.');return {remote:RAFOnline.prepareRemoteBackup(w)}}
 const full=w.format==='raf-imoveis-full';
 assert(full?w.version===1:[1,2].includes(w.version),'Versão de backup não suportada.');
 const ledger=validate(full?w.ledger:w),pix=full?pixValue(w.pix):undefined,files=new Map();
 if(full){assert(Array.isArray(w.files),'Documentos ausentes no backup.');for(const f of w.files){assert(obj(f)&&validAttachment(f.ref)&&MIME.includes(f.ref.type)&&f.ref.size<=15*1024*1024&&!files.has(f.ref.id),'Documento inválido ou duplicado.');const bytes=from64(f.data);assert(bytes.length===f.ref.size,'Documento incompleto.');files.set(f.ref.id,{ref:f.ref,bytes})}for(const r of refs(ledger)){const f=files.get(r.id);assert(f&&f.ref.size===r.size&&f.ref.type===r.type,'Documento referenciado não encontrado.')}assert(files.size===new Set(refs(ledger).map(r=>r.id)).size,'Documentos não vinculados no backup.')}
 else assert(refs(ledger).length===0,'Backup antigo contém referências a arquivos não incluídos. Não será restaurado para evitar perda silenciosa.');
 return {ledger,pix,files,full};
}
async function restore(p,expectedLedger,expectedPix){
 const oldLedger=backupLedgerRaw(),oldPix=backupPixRaw();
 assert(oldLedger===expectedLedger&&oldPix===expectedPix,'Os dados locais mudaram. Reabra a restauração.');
 const ledger=structuredClone(p.ledger),map=new Map();
 // Use fresh attachment IDs so existing local files are never overwritten.
 if(p.files.size){const db=await attachmentDb();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error('Falha ao restaurar documentos.'));for(const [id,f] of p.files){const ref={...f.ref,id:crypto.randomUUID()};map.set(id,ref);store.put(new Blob([f.bytes],{type:ref.type}),ref.id)}})}
 for(const u of ledger.units)if(u.contract)u.contract={...u.contract,id:map.get(u.contract.id).id};for(const e of ledger.entries)if(e.receipt)e.receipt={...e.receipt,id:map.get(e.receipt.id).id};
 let wroteLedger=false,wrotePix=false;
 try{assert(localStorage.getItem(RENT_STORAGE)===oldLedger&&localStorage.getItem(PIX_STORAGE)===oldPix,'Dados alterados em outra aba.');
 localStorage.setItem(RENT_STORAGE,JSON.stringify({...ledger,version:2}));wroteLedger=true;
 if(p.full){if(p.pix)localStorage.setItem(PIX_STORAGE,JSON.stringify(p.pix));else localStorage.removeItem(PIX_STORAGE);wrotePix=true}
 }catch(err){if(wroteLedger){if(oldLedger===null)localStorage.removeItem(RENT_STORAGE);else localStorage.setItem(RENT_STORAGE,oldLedger)}if(wrotePix){if(oldPix===null)localStorage.removeItem(PIX_STORAGE);else localStorage.setItem(PIX_STORAGE,oldPix)}throw err}
}
function n(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn,cls){const b=n('button',text,cls);b.type='button';b.onclick=fn;return b}
function dialog(mode){
 const d=n('dialog',null,'raf37-dialog');const f=n('form');d.append(f);f.append(n('h2',mode==='export'?'Backup completo protegido':'Restaurar backup'),n('p',mode==='export'?(onlineBackup()?'Inclui dados, Pix e anexos privados baixados do servidor. Protegido por senha.':'Inclui imóveis, inquilinos, pagamentos, documentos e Pix. Protegido por senha; guarde a senha em local seguro.'):'Confira o conteúdo antes de substituir os dados deste dispositivo. Não sincroniza automaticamente com outros aparelhos.','muted'));
 const label=n('label','Senha do backup'),pass=n('input');pass.type='password';pass.autocomplete='new-password';label.append(pass);
 const info=n('p',null,'muted');info.setAttribute('role','status');const actions=n('div',null,'raf37-actions'),run=n('button',mode==='export'?'Baixar backup':'Conferir arquivo','ux-primary');run.type='submit';
 const cancel=button('Cancelar',()=>d.close());actions.append(run,cancel);let file,confirmPass;
 if(mode==='export'){pass.required=true;pass.minLength=10;const l=n('label','Confirme a senha');confirmPass=n('input');confirmPass.type='password';confirmPass.required=true;confirmPass.minLength=10;confirmPass.autocomplete='new-password';l.append(confirmPass);f.append(label,l)}
 else{const l=n('label','Arquivo JSON');file=n('input');file.type='file';file.accept='.json,application/json';file.required=true;l.append(file);f.append(l,label,n('small','Para backups antigos sem senha, deixe o campo vazio.','muted'))}
 f.append(info,actions);d.onclose=()=>d.remove();document.body.append(d);d.showModal();
 let prepared=null,busy=false,baseline,pixBaseline;
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 f.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;run.disabled=cancel.disabled=true;try{
 if(mode==='export'){assert(pass.value.length>=10&&pass.value===confirmPass.value,'As senhas precisam ser iguais e ter pelo menos 10 caracteres.');info.textContent='Preparando documentos e protegendo backup…';const out=await encrypt(onlineBackup()?await RAFOnline.exportRemoteBackup():await snapshot(),pass.value);download(out,'raf-imoveis-completo-'+today()+'.json');info.textContent='Backup gerado. Confira o arquivo na pasta de downloads.';pass.value=confirmPass.value='';}
 else if(!prepared){assert(file.files[0]&&file.files[0].size<=MAX*1.4,'Selecione um backup de até 140 MB.');baseline=localStorage.getItem(RENT_STORAGE);pixBaseline=localStorage.getItem(PIX_STORAGE);info.textContent='Validando arquivo e documentos…';prepared=await prepare(JSON.parse(await file.files[0].text()),pass.value);if(prepared.remote)info.textContent='Backup online validado: '+prepared.remote.properties.length+' imóveis, '+prepared.remote.charges.length+' cobranças e '+prepared.remote.attachments.length+' anexos. Será restaurado somente em ambiente online vazio.';else info.textContent=`Arquivo validado: ${prepared.ledger.units.length} imóveis, ${prepared.ledger.entries.length} lançamentos, ${prepared.files.size} documentos. ${prepared.full?'A chave Pix também será restaurada.':'A chave Pix atual será preservada. Backup antigo não inclui documentos.'} Esta ação substitui os dados locais.`;file.disabled=pass.disabled=true;run.textContent='Substituir dados locais';const l=n('label'),c=n('input');c.type='checkbox';c.required=true;l.append(c,document.createTextNode(' Já guardei uma cópia dos dados atuais ou estou restaurando em um dispositivo vazio.'));f.insertBefore(l,actions);}
 else{if(!confirm(prepared.remote?'Restaurar no ambiente online vazio?':'Substituir os dados locais pelo backup conferido?'))return;if(prepared.remote){await RAFOnline.restoreRemoteBackup(prepared.remote,label=>info.textContent=label)}else{info.textContent='Restaurando…';await restore(prepared,baseline,pixBaseline)}info.textContent='Restauração concluída. Recarregando…';location.reload()}
 }catch(err){info.textContent=err.message||'Não foi possível concluir.'}finally{busy=false;run.disabled=cancel.disabled=false}}
}
function enhance(){const target=root.querySelector('#backup');if(!target||root.querySelector('#raf39-backup'))return;const panel=n('section',null,'card section');panel.id='raf39-backup';panel.append(n('h2',onlineBackup()?'Backup de dados online':'Backup e recuperação'),n('p',onlineBackup()?'Baixa uma cópia protegida dos dados e anexos privados carregados do servidor. A restauração online exige ambiente vazio e usuários Auth já criados.':'Proteja seus dados e transfira uma cópia para outro dispositivo. A restauração substitui o cadastro local; não é uma sincronização.','muted'));const actions=n('div',null,'raf37-actions');const exportButton=button(onlineBackup()?'Baixar dados online com senha':'Backup completo com senha',()=>dialog('export'),'ux-primary');const restoreButton=button('Restaurar backup JSON',()=>dialog('restore'));if(onlineBackup())restoreButton.title='Restauração online exige ambiente vazio e usuários Auth já criados.';actions.append(exportButton,restoreButton);panel.append(actions);root.append(panel);target.textContent=onlineBackup()?'Dados online carregados nesta aba':'Backup simples (sem documentos)'}
const observer=new MutationObserver(enhance);observer.observe(root,{childList:true,subtree:true});enhance();
})();
