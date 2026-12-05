(function(){
'use strict';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const to64=b=>btoa(String.fromCharCode(...b)),from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
async function key(pass,salt){const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
function validate(p){assert(p&&p.version===1&&typeof p.name==='string'&&p.name.trim()&&typeof p.unit==='string'&&p.unit.trim()&&validDate(p.createdOn)&&Array.isArray(p.bills),'Arquivo de locação inválido.');
 assert(p.bills.every(b=>b&&typeof b.id==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(b.month)&&validDate(b.due)&&Number.isSafeInteger(b.amount)&&b.amount>0&&Number.isSafeInteger(b.paid)&&b.paid>=0&&b.paid<=b.amount&&Array.isArray(b.payments)&&b.payments.every(x=>validDate(x.date)&&Number.isSafeInteger(x.amount)&&x.amount>0)&&b.payments.reduce((n,x)=>n+x.amount,0)<=b.paid&&(!b.pix||(typeof b.pix==='string'&&b.pix.length<=1000&&b.paid<b.amount))&&(!b.issuer||(typeof b.issuer==='string'&&b.paid===b.amount&&b.payments.reduce((n,x)=>n+x.amount,0)===b.paid))),'Cobranças inválidas.');
 assert(new Set(p.bills.map(b=>b.id)).size===p.bills.length,'Cobranças duplicadas.');return p}
async function seal(p,pass){validate(p);assert(pass.length>=12,'Use senha de pelo menos 12 caracteres.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),raw=enc.encode(JSON.stringify(p));assert(raw.length<500000,'Arquivo de locação muito grande.');const bytes=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(pass,salt),raw));let data='';for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192));return {format:'raf-tenant-packet',version:1,salt:to64(salt),iv:to64(iv),data:btoa(data)}}
async function open(w,pass){assert(w?.format==='raf-tenant-packet'&&w.version===1&&typeof w.data==='string'&&w.data.length<700000,'Selecione um arquivo individual RAF válido.');const salt=from64(w.salt),iv=from64(w.iv);assert(salt.length===16&&iv.length===12,'Arquivo inválido.');let p;try{p=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},await key(pass,salt),from64(w.data))))}catch{throw Error('Senha incorreta ou arquivo danificado.')}return validate(p)}
globalThis.RafTenantPacket=Object.freeze({seal,open,validate});
})();
