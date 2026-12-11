import {watchAccount} from '/shared.js';
import {combine,partsOf} from '/calendar/assets/combinations.js';
import {isEmoji,startPicker} from './emoji.js';
const $=s=>document.querySelector(s);
const params=new URLSearchParams(location.search),section=params.get('input'),first=!section||params.get('main')==='1';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const svg=b=>`<svg viewBox="0 0 24 24" aria-hidden="true">${b}</svg>`;
const GLYPH={plus:svg('<path d="M12 5v14M5 12h14"/>'),check:svg('<path d="m5.500 12.500 4.200 4.200L19 7.500"/>'),back:svg('<path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-6-6z"/><path d="m12.500 10 4 4m0-4-4 4"/>'),x:svg('<path d="M7 7l10 10M17 7 7 17"/>')};
let owner=null,account=null,items=[],busy=false,current=null,order=[],draft=null;
const key=()=>'lookinwards-appreciation:'+owner+(first?'':':'+section);
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{$('#status').textContent='Device storage is full.';return false}};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---- what I chose: every different emoji in the list
const chosen=()=>{const seen=new Set(),out=[];for(const i of items){if(i.gone||!isEmoji(i.text)||seen.has(i.text))continue;seen.add(i.text);out.push(i.text)}return out};
const iconHtml=t=>{const p=partsOf(t);return p.length>1?`<span class="mix" data-n="${p.length}">${p.map(x=>`<i>${esc(x)}</i>`).join('')}</span>`:esc(t)};
// ---- the sky: everything chosen drifts slowly upward, always a little different
let skySig='';
function seeded(n){let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function sky(list){
 const sig=list.join('|');if(sig===skySig)return;skySig=sig;const box=$('#sky');box.replaceChildren();
 if(!list.length)return;const n=Math.max(14,Math.min(34,list.length*3));
 for(let k=0;k<n;k++){
  const t=list[k%list.length],r=a=>seeded(k*7+a),el=document.createElement('span');
  el.className='fl';el.innerHTML=iconHtml(t);
  const size=18+r(1)*40,depth=r(2);
  el.style.cssText=`left:${(r(3)*94).toFixed(1)}%;font-size:${size.toFixed(0)}px;opacity:${(.14+depth*.3).toFixed(2)};filter:blur(${((1-depth)*2.2).toFixed(1)}px);animation-duration:${(46+r(4)*60).toFixed(0)}s,${(7+r(5)*7).toFixed(1)}s;animation-delay:-${(r(6)*90).toFixed(0)}s,-${(r(7)*10).toFixed(1)}s`;
  box.append(el);
 }
}
// ---- the one in the middle: tap anywhere for another
function next(){
 const list=chosen();if(!list.length)return null;
 order=order.filter(t=>list.includes(t));
 if(!order.length){order=list.slice().sort(()=>Math.random()-.5);if(order.length>1&&order[0]===current)order.push(order.shift())}
 return order.shift();
}
function show(t,quiet){
 const c=$('#center');
 for(const o of c.querySelectorAll('.hero'))if(!o.classList.contains('out')){o.classList.add('out');setTimeout(()=>o.remove(),600)}
 hideDrop();current=t;if(!t)return;
 const h=document.createElement('div');h.className='hero'+(quiet?' still':'');h.innerHTML=`<span class="glow"></span><span class="em">${iconHtml(t)}</span>`;c.append(h);
 if(!quiet&&!reduce){const r=document.createElement('i');r.className='ripple';c.append(r);setTimeout(()=>r.remove(),1600)}
}
function render(){
 const list=chosen();sky(list);
 document.body.classList.toggle('empty',!list.length);
 if(!list.length){show(null);return}
 if(!current||!list.includes(current))show(next(),!current);
}
$('#stage').addEventListener('click',e=>{
 if(e.target.closest('#drop')||lpDone){lpDone=false;return}
 if(draft){closeEditor();return}
 if(dropShown){hideDrop();return}
 const t=next();if(t){navigator.vibrate?.(6);show(t)}
});
// hold the one in the middle to let it go
let lp=null,lpDone=false,dropShown=false;
$('#center').addEventListener('pointerdown',e=>{
 if(!e.target.closest('.hero'))return;const x=e.clientX,y=e.clientY;clearTimeout(lp);
 lp=setTimeout(()=>{lpDone=true;navigator.vibrate?.(12);$('#drop').hidden=false;dropShown=true},550);
 const stop=ev=>{if(ev.type==='pointermove'&&Math.hypot(ev.clientX-x,ev.clientY-y)<8)return;clearTimeout(lp);removeEventListener('pointermove',stop);removeEventListener('pointerup',stop);removeEventListener('pointercancel',stop);setTimeout(()=>{lpDone=false},300)};
 addEventListener('pointermove',stop);addEventListener('pointerup',stop);addEventListener('pointercancel',stop);
});
function hideDrop(){$('#drop').hidden=true;dropShown=false}
$('#drop').innerHTML=GLYPH.x;
$('#drop').onclick=e=>{
 e.stopPropagation();const t=current;if(!t)return;hideDrop();const before=JSON.stringify(items),now=Date.now();
 for(const i of items)if(!i.gone&&i.text===t){i.gone=1;i.t=Math.max(now,i.t+1);i.dirty=true}
 current=null;if(!keep()){items=JSON.parse(before);return}render();sync();
};
// ---- adding: a small panel at the bottom
const iconOf=()=>draft.length>1?combine(draft):draft[0];
function paint(){
 $('#preview').innerHTML=draft.length?iconHtml(iconOf()):'<span class="blank"></span>';
 $('#back').disabled=!draft.length;$('#save').disabled=!draft.length;
}
function openEditor(){draft=[];$('#panel').hidden=false;$('#add').hidden=true;paint()}
function closeEditor(){draft=null;$('#panel').hidden=true;$('#add').hidden=false}
$('#add').innerHTML=GLYPH.plus;$('#add').onclick=e=>{e.stopPropagation();openEditor()};
$('#back').innerHTML=GLYPH.back;$('#save').innerHTML=GLYPH.check;
$('#back').onclick=()=>{draft.pop();paint()};
startPicker($('#strip'),$('#pgroups'),emoji=>{if(!draft)return;draft=[...draft.slice(-2),emoji];paint()});
$('#save').onclick=()=>{
 const icon=iconOf();if(!icon)return;const before=JSON.stringify(items),now=Date.now();
 const had=items.some(i=>!i.gone&&i.text===icon);
 if(!had)items.push({id:crypto.randomUUID(),text:icon,at:now,t:now,gone:0,dirty:true});
 closeEditor();if(!keep()){items=JSON.parse(before);return}
 current=icon;skySig='';render();show(icon);sync();
};
document.addEventListener('pointerdown',e=>{if(draft&&!e.target.closest('#panel')&&!e.target.closest('#add')){closeEditor()}else if(dropShown&&!e.target.closest('#drop')&&!e.target.closest('.hero')){hideDrop()}},true);
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('selectstart',e=>e.preventDefault());
// ---- sync: the same list the Appreciation section always used
async function sync(){
 if(!account||busy)return;busy=true;const user=account,cur=owner;
 try{
  let more=true;
  while(more){
   const sent=items.filter(i=>i.dirty).slice(0,40).map(({dirty,...i})=>i);
   const r=await fetch('/api/appreciation'+(section?'?input='+encodeURIComponent(section):''),{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({items:sent}),signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error();const data=await r.json();if(owner!==cur)break;
   const map=new Map(data.items.map(i=>[i.id,i]));
   for(const i of items)if(i.dirty){const s=map.get(i.id);if(!s||s.t<i.t)map.set(i.id,i)}
   const nx=[...map.values()],changed=JSON.stringify(nx)!==JSON.stringify(items);
   items=nx;keep();if(changed&&!draft)render();$('#status').textContent='';
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===cur)$('#status').textContent='Saved on this device. Not synced yet.'}
 busy=false;if(owner!==cur)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';current=null;skySig='';
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 $('#status').textContent='';render();sync();
}
render();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
