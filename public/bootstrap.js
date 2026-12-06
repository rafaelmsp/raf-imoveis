/* RAF Imóveis — interface única, sem autenticação simulada.
 * A área pública não carrega scripts administrativos nem lê o cadastro local.
 * A seleção de área é navegação, não uma fronteira de segurança. */
(async()=>{
 const root=document.getElementById('screen');
 const mode=new URLSearchParams(location.search).get('area');
 const publicArea=mode==='inquilino'||mode==='acesso';
 const add=(path)=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=path;s.async=false;s.onload=resolve;s.onerror=()=>reject(Error('Não foi possível carregar '+path));document.body.append(s)});
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 function link(txt,url,cls){const a=el('a',cls,txt);a.href=url;return a}
 const header=document.querySelector('header');
 const access=link('Minha conta','?area=acesso','raf42-account');header.insertBefore(access,document.getElementById('theme'));if(!publicArea&&mode!=='consulta'){const view=link('Consulta fácil','?area=consulta','raf42-account raf48-entry');header.insertBefore(view,access);access.hidden=true;}
 if(mode==='consulta'){try{for(const path of ['./attachments.js?v=36','./rent-storage.js?v=36','./properties.js?v=36','./consulta.js?v=50'])await add(path)}catch(err){root.textContent='Não foi possível abrir a consulta. '+err.message}return}
 if(publicArea){
  document.body.classList.add('raf42-public');
  document.querySelector('aside').hidden=true;document.querySelector('#mobile').hidden=true;
  document.querySelector('.notice').hidden=true;document.querySelector('.footer-install').hidden=true;
  document.querySelector('#install')?.setAttribute('hidden','');access.hidden=true;
  document.querySelector('#pageTitle').textContent='Acesso ao RAF Imóveis';
  const theme=document.getElementById('theme');theme.onclick=()=>{document.body.classList.toggle('dark')};
  for(const a of document.querySelectorAll('.brand'))a.href='?area=acesso';
  const h=el('section','hero raf42-hero');h.append(el('small','','RAF IMÓVEIS'),el('h1','',mode==='inquilino'?'Seu aluguel, sem complicação.':'Bem-vindo ao RAF Imóveis'),el('p','','Gestão dos imóveis, aluguéis, pagamentos e recibos em um único aplicativo.'));
  const card=el('section','card raf42-access');card.append(el('h2','',mode==='inquilino'?'Área do inquilino':'Acesse sua conta'));
  const p=el('p','raf42-note','O login individual ainda não foi ativado. Não informe senhas ou dados pessoais nesta etapa.');
  if(mode==='acesso'){
   const options=el('div','raf42-options');options.append(link('Administração local','./#inicio','raf42-option'),link('Área do inquilino','?area=inquilino','raf42-option'));card.append(options,p);
  }else{
   card.append(el('p','muted','Quando o acesso estiver habilitado, você poderá consultar seu aluguel e pagar diretamente pelo Pix, sem arquivos ou instalações adicionais.'));
   const features=el('div','raf42-options');for(const name of ['Meu aluguel','Pagamento Pix','Histórico e vencimentos','Meus recibos'])features.append(el('div','raf42-option',name));card.append(features,p,link('Voltar ao acesso','?area=acesso','raf42-account'));
  }
  root.replaceChildren(h,card);document.querySelector('.footer-caption').textContent='RAF Imóveis · Uma aplicação, acessos individuais';
  if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
  return;
 }
 try{
  root.textContent='Carregando RAF Imóveis…';
  for(const path of ['./attachments.js?v=36','./rent-storage.js?v=36','./properties.js?v=36','./rents.js?v=35','./vendor/qrcode-generator-1.4.4.js','./pix-core.js?v=25','./pix-settings.js?v=33','./lease-domain.js?v=42','./app.js?v=46','./premium.js?v=36','./charts.js?v=36','./rafael-form.js?v=36','./rafael-transactions.js?v=36','./workflow.js?v=46','./backup.js?v=39','./migration-preview.js?v=1'])await add(path);
 }catch(err){root.replaceChildren(el('p','notice',err.message+' Recarregue o aplicativo. Os dados locais não foram apagados.'))}
})();
