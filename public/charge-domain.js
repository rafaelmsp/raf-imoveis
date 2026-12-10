/* Cobranças discriminadas em centavos. */
(function(g){
const money=n=>{if(!Number.isSafeInteger(n)||n<0||n>2147483647)throw Error('Valor inválido.');return n};
function split(total,ids){money(total);const sorted=[...new Set(ids)].sort();if(total&&!sorted.length)throw Error('Selecione pelo menos um imóvel para dividir a água.');const base=sorted.length?Math.floor(total/sorted.length):0;return Object.fromEntries(sorted.map((id,i)=>[id,base+(i<total%sorted.length?1:0)]))}
function parts(rent,iptu=0,water=0,fine=0){const p={rent:money(rent),iptu:money(iptu),water:money(water),fine:money(fine)};money(p.rent+p.iptu+p.water+p.fine);return p}
const sum=p=>p.rent+p.iptu+p.water+p.fine;
function atDate(p,due,date){return parts(p.rent,p.iptu,p.water,date>due?Math.round(p.rent/10):0)}
function base(u,record){return parts(u.rent,u.iptuCents||0,u.waterExempt?0:(record?.shares?.[u.id]||0))}
const api={split,parts,sum,atDate,base,money};g.RafCharges=Object.freeze(api);if(typeof module!=='undefined')module.exports=api;
})(globalThis);
