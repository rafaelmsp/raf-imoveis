/* RAF Imóveis — public shell plus authenticated Supabase area. */
(async()=>{
 const root=document.getElementById('screen');
 const mode=new URLSearchParams(location.search).get('area');
 const publicArea=mode==='inquilino';
 const onlineMode=mode==='online';
 const accessMode=mode==='acesso';
 const add=(path)=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path;s.async=false;s.onload=resolve;s.onerror=()=>reject(Error('Não foi possível carregar '+path));document.body.append(s)});
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 function link(txt,url,cls){const a=el('a',cls,txt);a.href=url;return a}
 const header=document.querySelector('header');
 const access=link('Minha conta','?area=acesso','raf42-account');header.insertBefore(access,document.getElementById('theme'));
 if(!publicArea&&mode!=='consulta'&&!onlineMode&&!accessMode){const view=link('Consulta fácil','?area=consulta','raf42-account raf48-entry');header.insertBefore(view,access);access.hidden=true;}
 if(mode==='consulta'){try{for(const path of ['./attachments.js?v=36','./rent-storage.js?v=36','./properties.js?v=36','./consulta.js?v=50'])await add(path)}catch(err){root.textContent='Não foi possível abrir a consulta. '+err.message}return}
 if(accessMode||onlineMode){
  document.body.classList.add('raf42-public');
  document.querySelector('aside').hidden=true;document.querySelector('#mobile').hidden=true;
  document.querySelector('.notice').hidden=true;document.querySelector('.footer-install').hidden=true;
  access.hidden=true;document.querySelector('#pageTitle').textContent='RAF Imóveis online';
  for(const a of document.querySelectorAll('.brand'))a.href='?area=acesso';
  const theme=document.getElementById('theme');theme.onclick=()=>{document.body.classList.toggle('dark')};
  try{await add('./raf-online.js?v=1')}catch(error){root.textContent=error.message;return}
  if(accessMode){RAFOnline.renderAccess(root);return}
  const ready=await RAFOnline.prepareOnline(root);if(!ready)return;
  root.textContent='Carregando RAF Imóveis online…';
  try{
   for(const path of ['./attachments.js?v=36','./rent-storage.js?v=36','./properties.js?v=36','./rents.js?v=35','./vendor/qrcode-generator-1.4.4.js','./pix-core.js?v=25','./pix-settings.js?v=33','./lease-domain.js?v=42','./app.js?v=46','./premium.js?v=36','./charts.js?v=36','./rafael-form.js?v=36','./rafael-transactions.js?v=36','./workflow.js?v=46','./backup.js?v=39','./migration-preview.js?v=1'])await add(path);
   RAFOnline.enableAutosync();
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
  const h=el('section','hero raf42-hero');h.append(el('small','','RAF IMÓVEIS'),el('h1','','Seu aluguel, sem complicação.'),el('p','','Consulte cobranças, pagamentos e recibos pelo acesso individual.'));
  const card=el('section','card raf42-access');card.append(el('h2','','Área do inquilino'),el('p','raf42-note','O acesso do inquilino será liberado após o convite e a vinculação do contrato.'));
  const features=el('div','raf42-options');for(const name of ['Meu aluguel','Pagamento Pix','Histórico e vencimentos','Meus recibos'])features.append(el('div','raf42-option',name));card.append(features,link('Voltar ao acesso','?area=acesso','raf42-account'));
  root.replaceChildren(h,card);document.querySelector('.footer-caption').textContent='RAF Imóveis · Acessos individuais';return;
 }
 try{
  root.textContent='Carregando RAF Imóveis…';
  for(const path of ['./attachments.js?v=36','./rent-storage.js?v=36','./properties.js?v=36','./rents.js?v=35','./vendor/qrcode-generator-1.4.4.js','./pix-core.js?v=25','./pix-settings.js?v=33','./lease-domain.js?v=42','./app.js?v=46','./premium.js?v=36','./charts.js?v=36','./rafael-form.js?v=36','./rafael-transactions.js?v=36','./workflow.js?v=46','./backup.js?v=39','./migration-preview.js?v=1'])await add(path);
 }catch(err){root.replaceChildren(el('p','notice',err.message+' Recarregue o aplicativo. Os dados locais não foram apagados.'))}
})();