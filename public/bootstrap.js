/* RAF Imóveis — public shell plus authenticated Supabase area. */
(async()=>{
 const root=document.getElementById('screen');
 const mode=new URLSearchParams(location.search).get('area');
 const publicArea=mode==='inquilino';
 const onlineMode=mode==='online';
 const accessMode=mode==='acesso';
 const pixMode=mode==='pix-online';
 const accountMode=mode==='conta', enrollmentMode=mode==='primeiro-acesso';
 const add=(path)=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path;s.async=false;s.onload=resolve;s.onerror=()=>reject(Error('Não foi possível carregar '+path));document.body.append(s)});
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 function link(txt,url,cls){const a=el('a',cls,txt);a.href=url;return a}
 const header=document.querySelector('header');
 const access=link('Minha conta','?area=acesso','raf42-account');header.insertBefore(access,document.getElementById('theme'));
 if(!publicArea&&mode!=='consulta'&&!onlineMode&&!accessMode&&!pixMode&&!accountMode&&!enrollmentMode){const view=link('Consulta fácil','?area=consulta','raf42-account raf48-entry');header.insertBefore(view,access);access.textContent='Acesso online';}
 if(mode==='consulta'){try{await add('./raf-online.js?v=55');const session=await RAFOnline.currentSession();if(session){const account=await RAFOnline.admin();globalThis.__rafProfile=account.profile;const remote=await RAFOnline.readRemote();globalThis.__rafOnlineMode=true;RAFOnline.writeLocalRemote(remote)}for(const path of ['./attachments.js?v=36','./rent-storage.js?v=54','./properties.js?v=54','./consulta.js?v=54'])await add(path)}catch(err){root.replaceChildren(el('p','notice','Não foi possível abrir a consulta online: '+err.message),link('Entrar online','?area=acesso','raf42-account'),link('Voltar aos dados locais','./#inicio','raf42-account'))}return}
 if(accessMode||onlineMode||pixMode||accountMode||enrollmentMode){
  document.body.classList.add('raf42-public');
  document.querySelector('aside').hidden=true;document.querySelector('#mobile').hidden=true;
  document.querySelector('.notice').hidden=true;document.querySelector('.footer-install').hidden=true;
  access.hidden=true;document.querySelector('#pageTitle').textContent='RAF Imóveis online';
  for(const a of document.querySelectorAll('.brand'))a.href='?area=acesso';
  const theme=document.getElementById('theme');theme.onclick=()=>{document.body.classList.toggle('dark')};
  try{await add('./raf-online.js?v=55')}catch(error){root.textContent=error.message;return}
  if(accessMode){RAFOnline.renderAccess(root);return}
  if(enrollmentMode){RAFOnline.renderEnrollment(root);return}
  if(accountMode){try{await RAFOnline.prepareAccount(root)}catch(err){root.replaceChildren(el('p','notice',err.message),link('Entrar novamente','?area=acesso','raf42-account'))}return}
  if(pixMode){try{await add('./pix-core.js?v=25');await RAFOnline.preparePix(root)}catch(err){root.replaceChildren(el('p','notice',err.message),link('Entrar novamente','?area=acesso','raf42-account'))}return}
  const ready=await RAFOnline.prepareOnline(root);if(!ready)return;document.body.classList.remove('raf42-public');document.querySelector('aside').hidden=false;document.querySelector('#mobile').hidden=false;document.querySelector('.footer-install').hidden=false;document.querySelector('aside>small').textContent='Modo online';const view=link('Consulta fácil','?area=consulta','raf42-account raf48-entry');header.insertBefore(view,document.getElementById('theme'));
  root.textContent='Carregando RAF Imóveis online…';
  try{
   for(const path of ['./attachments.js?v=36','./rent-storage.js?v=54','./properties.js?v=54','./charge-domain.js?v=54','./charge-admin.js?v=54','./rents.js?v=54','./vendor/qrcode-generator-1.4.4.js','./pix-core.js?v=25','./pix-settings.js?v=54','./lease-domain.js?v=42','./app.js?v=54','./premium.js?v=36','./charts.js?v=36','./rafael-form.js?v=36','./rafael-transactions.js?v=36','./workflow.js?v=46','./backup.js?v=39','./migration-preview.js?v=1'])await add(path);
   RAFOnline.enableAutosync();
   await RAFOnline.renderSubmissionReview(root);
   await RAFOnline.renderPaymentHistory(root);
   await RAFOnline.renderAttachmentLibrary(root);
  }catch(err){root.replaceChildren(el('p','notice',err.message+' Recarregue o aplicativo. Os dados online não foram apagados.'))}
  return;
 }
 if(publicArea){
  document.body.classList.add('raf42-public');
  document.querySelector('aside').hidden=true;document.querySelector('#mobile').hidden=true;
  document.querySelector('.notice').hidden=true;document.querySelector('.footer-install').hidden=true;
  access.hidden=true;document.querySelector('#pageTitle').textContent='Área do inquilino';
  const theme=document.getElementById('theme');theme.onclick=()=>{document.body.classList.toggle('dark')};
  for(const a of document.querySelectorAll('.brand'))a.href='?area=acesso';
  try{
   await add('./raf-online.js?v=55');
   await add('./vendor/qrcode-generator-1.4.4.js');
   await add('./pix-core.js?v=25');
   const ready=await RAFOnline.prepareTenant(root);
   if(!ready)return;
   document.querySelector('.footer-caption').textContent='RAF Imóveis · Portal do inquilino';
  }catch(err){
   root.replaceChildren(el('p','notice',err.message+' Recarregue o aplicativo.'));
  }
  return;
 }
 try{
  root.textContent='Carregando RAF Imóveis…';
  for(const path of ['./attachments.js?v=36','./rent-storage.js?v=54','./properties.js?v=54','./charge-domain.js?v=54','./charge-admin.js?v=54','./rents.js?v=54','./vendor/qrcode-generator-1.4.4.js','./pix-core.js?v=25','./pix-settings.js?v=54','./lease-domain.js?v=42','./app.js?v=54','./premium.js?v=36','./charts.js?v=36','./rafael-form.js?v=36','./rafael-transactions.js?v=36','./workflow.js?v=46','./backup.js?v=39','./migration-preview.js?v=1'])await add(path);
 }catch(err){root.replaceChildren(el('p','notice',err.message+' Recarregue o aplicativo. Os dados locais não foram apagados.'))}
})();