import {watchAccount} from '/shared.js';
import {combine,partsOf} from '/calendar/assets/combinations.js';
import {startPicker} from './emoji.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const svg=(body,extra='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${body}</svg>`;
const GLYPH={
 check:svg('<path d="m5.500 12.500 4.200 4.200L19 7.500"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),
 back:svg('<path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-6-6z"/><path d="m12.500 10 4 4m0-4-4 4"/>'),
 trash:svg('<path d="M4 7h16M10 11v6m4-6v6M6 7l1 12.500h10L18 7M9 7V4.500h6V7"/>'),
 down:svg('<path d="M12 4v13m-6-5.500 6 6 6-6"/>'),edit:svg('<path d="m4 20 1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500z"/><path d="m14.500 6 3 3"/>'),minus:svg('<path d="M5 12h14"/>'),restart:svg('<path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600"/><path d="M4 4v4.500h4.500"/>'),undo:svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
 keep:svg('<path d="M12 3.500 19 6v5.500c0 4.200-2.800 7.400-7 9-4.200-1.600-7-4.800-7-9V6z"/>'),
 rate:svg('<path d="M4 17a8 8 0 0 1 16 0"/><path d="m12 17 4-5"/>'),
 food:svg('<path d="M7 3v7a2 2 0 0 0 4 0V3m-2 0v18M17 21V3c-2.500 2-3 5-3 8h3"/>')
};
let owner=null,account=null,items=[],busy=false,draft=null;
const key=()=>'lookinwards-status:'+owner+':'+section;
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{$('#status').textContent='Device storage is full.';return false}};
const DAY=864e5;
// ---- data: the meters and every entry are rows of the same synced list
const cache=new Map();
const info=r=>{const k=r.id+':'+r.t;if(!cache.has(k)){let v=null;try{v=JSON.parse(r.text)}catch{}cache.set(k,v)}return cache.get(k)};
function model(){
 const lib=[],ent=new Map();
 for(const r of items){if(r.gone)continue;const v=info(r);if(!v)continue;
  if(v.k==='m')lib.push({...v,id:r.id,at:v.s??r.at});
  else if(v.k==='e'){if(!ent.has(v.a))ent.set(v.a,[]);ent.get(v.a).push({id:r.id,v:v.v,w:v.w})}}
 lib.sort((a,b)=>(a.o??a.at)-(b.o??b.at)||a.id.localeCompare(b.id));
 for(const l of ent.values())l.sort((a,b)=>a.w-b.w);
 return {lib,ent};
}
// plain data: days since the last time it was logged
const sinceAt=(a,slips,t)=>{let from=a.at;for(const s of slips){if(s.w>t)break;from=s.w}return (t-from)/DAY};
const avg=l=>l.length?l.reduce((s,e)=>s+e.v,0)/l.length:null;
const WIN=30*DAY;
const fmt=v=>v==null?'–':(Math.round(v*10)/10).toString();
// ---- drawing
const iconHtml=t=>{const p=partsOf(t);return p.length>1?`<span class="mix" data-n="${p.length}">${p.map(x=>`<i>${esc(x)}</i>`).join('')}</span>`:esc(t)};
// one plot for every kind: points are [time, value]; bars optional
function plot({pts,bars,lo,hi,t0,t1,ticks}){
 const W=300,H=130,L=4,R=8,T=10,B=8,X=t=>L+(W-L-R)*(t-t0)/(t1-t0),Y=v=>H-B-(H-T-B)*(v-lo)/(hi-lo);
 const grid=ticks.map(v=>`<path class="grid" d="M${L} ${Y(v).toFixed(1)}H${W-R}"/><text x="${W-R}" y="${(Y(v)-3).toFixed(1)}" class="tick">${v}</text>`).join('');
 const b=(bars||[]).map(p=>`<path class="bar" d="M${X(p[0]).toFixed(1)} ${Y(lo)}V${Y(p[1]).toFixed(1)}"/>`).join('');
 let line='',dot='';
 if(pts.length){
  const d=pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(''),last=pts[pts.length-1];
  line=`<path class="area" d="${d}L${X(last[0]).toFixed(1)} ${Y(lo)}L${X(pts[0][0]).toFixed(1)} ${Y(lo)}Z"/><path class="line" d="${d}"/>`;
  dot=`<i class="dotp" style="left:${(100*X(last[0])/W).toFixed(2)}%;top:${(100*Y(last[1])/H).toFixed(2)}%"></i>`;
 }
 return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="plot">${grid}${b}${line}</svg>${dot}`;
}
function view(a,list,now){
 if(a.m==='keep'){
  const t0=Math.min(Math.max(a.at,now-90*DAY),now-7*DAY),since=t=>{let f=a.at;for(const s of list)if(s.w<=t)f=s.w;return (t-f)/DAY};
  const pts=[[t0,since(t0)]];
  list.forEach((s,i)=>{if(s.w>t0){pts.push([s.w,(s.w-(i?list[i-1].w:a.at))/DAY]);pts.push([s.w,0])}});
  pts.push([now,since(now)]);
  const hi=Math.max(1,Math.ceil(Math.max(...pts.map(p=>p[1]))));
  return {num:since(now)<10?fmt(Math.floor(since(now)*10)/10):String(Math.floor(since(now))),cap:'days since last',svg:plot({pts,lo:0,hi,t0,t1:now,ticks:[hi]}),span:Math.round((now-t0)/DAY)};
 }
 const t0=now-WIN,live=list.filter(e=>e.w>=t0);
 if(a.m==='food'){
  const roll=live.map(e=>[e.w,avg(list.filter(x=>x.w<=e.w&&x.w>e.w-7*DAY))]);if(live.length)roll.push([now,avg(list.filter(x=>x.w>now-7*DAY))]);
  const within=d=>avg(list.filter(e=>e.w>now-d*DAY)),n7=list.filter(e=>e.w>now-7*DAY).length;
  return {num:fmt(within(7)),cap:'average, last 7 days',svg:plot({pts:roll,bars:live.map(e=>[e.w,e.v]),lo:0,hi:10,t0,t1:now,ticks:[10,5]}),span:30,stats:[['1d',fmt(within(1))],['7d',fmt(within(7))],['30d',fmt(within(30))],['meals',n7+' / 7d']]};
 }
 const pts=live.map(e=>[e.w,e.v]);
 return {num:list.length?String(list[list.length-1].v):'–',cap:'latest',svg:plot({pts,lo:0,hi:10,t0,t1:now,ticks:[10,5]}),span:30};
}
const pad2=n=>String(n).padStart(2,'0');
function clockText(ms){const s=Math.max(0,Math.floor(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),mi=Math.floor(s%3600/60);
 return {big:d?d+'d':h?h+'h':mi+'m',sub:pad2(h)+':'+pad2(mi)+':'+pad2(s%60)}}
let openId=null,flash=null;
const RING=n=>2*Math.PI*n,PERIOD=[1,7,30,365],RAD=[47,41,35,29];
const rings=cur=>RAD.map((r,k)=>`<circle class="rt" cx="50" cy="50" r="${r}"/><circle class="rf r${k}" cx="50" cy="50" r="${r}" stroke-dasharray="${RING(r).toFixed(1)}" stroke-dashoffset="${(RING(r)*(1-Math.min(1,cur/(PERIOD[k]*DAY)))).toFixed(1)}"/>`).join('');
const lastOf=(a,list)=>list.length?list[list.length-1].w:a.at;
function tile(a,list,now){
 const from=lastOf(a,list),cur=now-from,t=clockText(cur),label=esc(a.n||partsOf(a.i).join(' ')),isOpen=openId===a.id,v=isOpen?view(a,list,now):null;
 return `<section class="clock${isOpen?' open':''}${flash===a.id?' flash':''}" data-a="${a.id}" data-from="${from}"><button type="button" class="face" data-face aria-label="${label}"><svg viewBox="0 0 100 100" class="ring">${rings(cur)}</svg><span class="ic">${iconHtml(a.i)}</span></button>
<div class="adj"><button type="button" class="step" data-step="-1" aria-label="Less time">${GLYPH.minus}</button><div class="tk"><b>${t.big}</b><span>${t.sub}</span></div><button type="button" class="step" data-step="1" aria-label="More time">${GLYPH.plus}</button></div>
${a.n?`<span class="nm" dir="auto">${esc(a.n)}</span>`:''}
${isOpen?`<div class="more"><div class="gl">${v.svg}</div><div class="ax"><span>${v.span}d</span><span>now</span></div><div class="acts"><button type="button" class="edit" data-edit aria-label="Edit ${label}">${GLYPH.edit}</button><button type="button" class="reset" data-hold aria-label="Hold to restart the clock"><svg viewBox="0 0 100 100" class="hring"><circle cx="50" cy="50" r="46" stroke-dasharray="${RING(46).toFixed(1)}" stroke-dashoffset="${RING(46).toFixed(1)}"/></svg>${GLYPH.restart}</button></div></div>`:''}</section>`;
}
function render(){
 const m=model(),now=Date.now(),box=$('#meters');
 const keeps=m.lib.filter(a=>a.m==='keep'),others=m.lib.filter(a=>a.m!=='keep');
 const clocks=keeps.length?`<div class="clocks">${keeps.map(a=>tile(a,m.ent.get(a.id)||[],now)).join('')}</div>`:'';
 box.innerHTML=clocks+others.map(a=>{
  const list=m.ent.get(a.id)||[],v=view(a,list,now),label=esc(a.n||partsOf(a.i).join(' '));
  const act=`<div class="rate"><div class="dots" role="group" aria-label="Tap a number to log it">${Array.from({length:10},(_,i)=>`<button type="button" data-v="${i+1}">${i+1}</button>`).join('')}</div><div class="hint"><span>${a.m==='food'?'processed':'low'}</span><button type="button" class="undo sm" data-undo aria-label="Undo last" ${list.length?'':'disabled'}>${GLYPH.undo}</button><span>${a.m==='food'?'whole food':'high'}</span></div></div>`;
  return `<section class="meter" data-a="${a.id}"><header><span class="ic">${iconHtml(a.i)}</span><span class="nm" dir="auto">${esc(a.n||'')}</span><button type="button" class="edit" data-edit aria-label="Edit ${label}">${GLYPH.edit}</button></header><div class="num"><b>${v.num}</b><small>${v.cap}</small></div><div class="gl">${v.svg}</div><div class="ax"><span>${v.span} days ago</span><span>now</span></div>${v.stats?`<div class="stats">${v.stats.map(([k,x])=>`<span><b>${x}</b>${k}</span>`).join('')}</div>`:''}${act}</section>`;
 }).join('');
 flash=null;shape();
}
setInterval(()=>{if(document.hidden)return;const now=Date.now(),set=(el,cur)=>{const t=clockText(cur),b=el.querySelector('.tk b'),s=el.querySelector('.tk span');if(b)b.textContent=t.big;if(s)s.textContent=t.sub;el.querySelectorAll('.rf').forEach((c,k)=>{c.style.strokeDashoffset=(RING(RAD[k])*(1-Math.min(1,cur/(PERIOD[k]*DAY)))).toFixed(1)})};for(const el of document.querySelectorAll('.clock'))set(el,now-(+el.dataset.from));},1000);
const shape=()=>{$('#editor').hidden=!draft;$('#add').hidden=!!draft};
function log(a,v){change(()=>items.push({id:crypto.randomUUID(),text:JSON.stringify({k:'e',a,v,w:Date.now()}),at:Date.now(),t:Date.now(),gone:0,dirty:true}))}
function commit(before){if(!keep()){items=JSON.parse(before);return false}render();sync();return true}
function change(work){const before=JSON.stringify(items);work();return commit(before)}
const find=id=>model().lib.find(a=>a.id===id);
// ---- taps
$('#meters').addEventListener('click',e=>{
 const sec=e.target.closest('.meter,.clock');if(!sec)return;const id=sec.dataset.a;
 if(e.target.closest('[data-edit]')){const x=find(id);if(x)openEditor(x);return}
 if(e.target.closest('[data-undo]')){const l=(model().ent.get(id)||[]).slice(-1)[0];if(l)change(()=>{const r=items.find(x=>x.id===l.id);r.gone=1;r.t=Math.max(Date.now(),r.t+1);r.dirty=true});return}
 const dot=e.target.closest('[data-v]');if(dot)log(id,+dot.dataset.v);
});
// long press a clock: it grows taller, in place
let lp=null;
$('#meters').addEventListener('pointerdown',e=>{
 const f=e.target.closest('[data-face]');if(!f)return;const id=f.closest('.clock').dataset.a,x=e.clientX,y=e.clientY;clearTimeout(lp);
 lp=setTimeout(()=>{navigator.vibrate?.(10);openId=openId===id?null:id;render()},450);
 const stop=ev=>{if(ev.type==='pointermove'&&Math.hypot(ev.clientX-x,ev.clientY-y)<8)return;clearTimeout(lp);removeEventListener('pointermove',stop);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop)};
 addEventListener('pointermove',stop);addEventListener('pointerup',stop);addEventListener('pointercancel',stop);
});
// press and hold the red button to restart
let holdT=null;
$('#meters').addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-hold]');if(!b)return;const id=b.closest('.clock').dataset.a,ring=b.querySelector('circle');
 ring.style.transition='stroke-dashoffset 900ms linear';ring.style.strokeDashoffset='0';
 const stop=()=>{clearTimeout(holdT);ring.style.transition='stroke-dashoffset .2s';ring.style.strokeDashoffset=RING(46).toFixed(1);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop)};
 holdT=setTimeout(()=>{removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop);navigator.vibrate?.(30);flash=id;log(id,0)},900);
 addEventListener('pointerup',stop);addEventListener('pointercancel',stop);
});
// correct the time: one hour per tap, hold to move faster
function nudge(id,hours){
 const m=model(),a=m.lib.find(x=>x.id===id);if(!a)return;const list=m.ent.get(a.id)||[],now=Date.now();
 const last=list[list.length-1],prev=list.length>1?list[list.length-2].w:null;
 const from=last?last.w:a.at;let w=from-hours*3600000;w=Math.min(w,now);if(prev!=null)w=Math.max(w,prev);if(w<0)w=0;if(w===from)return;
 const row=items.find(r=>r.id===(last?last.id:a.id));if(!row)return;
 row.text=JSON.stringify(last?{...info(row),w}:{...info(row),s:w});row.t=Math.max(Date.now(),row.t+1);row.dirty=true;
 keep();render();
}
let rep=null;
$('#meters').addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-step]');if(!b)return;e.preventDefault();const id=b.closest('.clock').dataset.a,d=+b.dataset.step;let n=0;clearTimeout(rep);
 nudge(id,d);
 const go=()=>{n++;nudge(id,d*(n>12?6:1));rep=setTimeout(go,n>12?90:160)};rep=setTimeout(go,450);
 const stop=()=>{clearTimeout(rep);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop);sync()};
 addEventListener('pointerup',stop);addEventListener('pointercancel',stop);
});
// a tap outside shrinks it back
document.addEventListener('pointerdown',e=>{if(openId&&!e.target.closest('.clock.open')){openId=null;render()}},true);
document.addEventListener('contextmenu',e=>{if(!e.target.closest('textarea'))e.preventDefault()});
document.addEventListener('selectstart',e=>{if(!e.target.closest?.('textarea'))e.preventDefault()});
// a tap outside the editor closes it
document.addEventListener('pointerdown',e=>{if(draft&&!e.target.closest('#editor')&&!e.target.closest('[data-edit]')&&!e.target.closest('#add')){draft=null;shape()}},true);
// ---- editor
let armed=0;
$('#add').innerHTML=GLYPH.plus;$('#add').onclick=()=>openEditor({m:'keep'});
$('#kind').innerHTML=['keep','rate','food'].map(k=>`<button type="button" data-k="${k}" aria-label="${k}">${GLYPH[k]}</button>`).join('');
$('#back').innerHTML=GLYPH.back;$('#del').innerHTML=GLYPH.trash;$('#save').innerHTML=GLYPH.check;
const iconOf=()=>draft.icons.length>1?combine(draft.icons):draft.icons[0];
function paint(){
 $('#preview').innerHTML=draft.icons.length?iconHtml(iconOf()):'<span class="blank"></span>';
 $('#back').disabled=!draft.icons.length;$('#save').disabled=!draft.icons.length;
 for(const b of $('#kind').children)b.setAttribute('aria-pressed',String(b.dataset.k===draft.m));
 $('#del').hidden=!draft.id;$('#del').classList.remove('arm');armed=0;
}
function grow(){const n=$('#name');n.style.height='auto';n.style.height=Math.min(n.scrollHeight,110)+'px'}
function openEditor(a){draft={id:a.id||null,icons:a.i?partsOf(a.i):[],m:a.m||'keep'};$('#name').value=a.n||'';paint();shape();grow();$('#editor').scrollIntoView({block:'nearest',behavior:'smooth'})}
$('#name').addEventListener('input',grow);
startPicker($('#strip'),$('#pgroups'),emoji=>{if(!draft)return;draft.icons=[...draft.icons.slice(-2),emoji];paint()});
$('#back').onclick=()=>{draft.icons.pop();paint()};
$('#kind').onclick=e=>{const b=e.target.closest('button');if(b){draft.m=b.dataset.k;paint()}};
$('#save').onclick=()=>{
 const icon=iconOf();if(!icon)return;const n=$('#name').value.trim().slice(0,120),now=Date.now();
 change(()=>{
  const row=draft.id&&items.find(r=>r.id===draft.id);
  if(row){row.text=JSON.stringify({...info(row),i:icon,n,m:draft.m});row.t=Math.max(now,row.t+1);row.dirty=true}
  else items.push({id:crypto.randomUUID(),text:JSON.stringify({k:'m',i:icon,n,m:draft.m,o:now}),at:now,t:now,gone:0,dirty:true});
 });draft=null;shape();
};
$('#name').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#save').click()}};
$('#del').onclick=()=>{
 if(!armed){armed=1;$('#del').classList.add('arm');setTimeout(()=>{armed=0;$('#del').classList.remove('arm')},3000);return}
 change(()=>{const row=items.find(r=>r.id===draft.id);if(row){row.gone=1;row.t=Math.max(Date.now(),row.t+1);row.dirty=true}});draft=null;shape();
};
// ---- sync, the same list the Appreciation section uses
async function sync(){
 if(!account||busy)return;busy=true;const user=account,current=owner;
 try{
  let more=true;
  while(more){
   const sent=items.filter(i=>i.dirty).slice(0,40).map(({dirty,...i})=>i);
   const r=await fetch('/api/appreciation'+(section?'?input='+encodeURIComponent(section):''),{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({items:sent}),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error();const data=await r.json();if(owner!==current)break;
   const map=new Map(data.items.map(i=>[i.id,i]));
   for(const i of items)if(i.dirty){const s=map.get(i.id);if(!s||s.t<i.t)map.set(i.id,i)}
   const next=[...map.values()],changed=JSON.stringify(next)!==JSON.stringify(items);
   items=next;keep();if(changed&&!draft)render();$('#status').textContent='';
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===current)$('#status').textContent='Saved on this device. Not synced yet.'}
 busy=false;if(owner!==current)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 $('#status').textContent='';render();sync();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!draft)render()});
render();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
