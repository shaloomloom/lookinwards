import {watchAccount} from '/shared.js';
import {plan,ALL,TRENDS,HELP,HARD} from './questions.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const svg=b=>`<svg viewBox="0 0 24 24" aria-hidden="true">${b}</svg>`;
const G={back:svg('<path d="M15 5l-7 7 7 7"/>'),x:svg('<path d="M7 7l10 10M17 7 7 17"/>'),check:svg('<path d="m5.500 12.500 4.200 4.200L19 7.500"/>'),next:svg('<path d="M5 12h14m-6-6 6 6-6 6"/>')};
let owner=null,account=null,items=[],busy=false,wiz=null,openMetric=null;
const key=()=>'lookinwards-checkin:'+owner+':'+section;
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{$('#status').textContent='Device storage is full.';return false}};
const pad=n=>String(n).padStart(2,'0');
const dayKey=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fromKey=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const dayNum=k=>{const [y,m,d]=k.split('-').map(Number);return Math.floor(Date.UTC(y,m-1,d)/864e5)};
const today=()=>dayKey(new Date());
const addDays=(k,n)=>{const d=fromKey(k);d.setDate(d.getDate()+n);return dayKey(d)};
function c53(s,seed){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')}
const hid=day=>{const h=c53('c|'+day,1)+c53('c|'+day,7);return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`};
// ---- data: one row per day
const cache=new Map();
const info=r=>{const k=r.id+':'+r.t;if(!cache.has(k)){let v=null;try{v=JSON.parse(r.text)}catch{}cache.set(k,v)}return cache.get(k)};
function days(){const m=new Map();for(const r of items){if(r.gone)continue;const v=info(r);if(v&&v.k==='c'&&v.d&&v.a)m.set(v.d,v.a)}return m}
function save(day,a){
 const before=JSON.stringify(items),now=Date.now(),id=hid(day),row=items.find(r=>r.id===id),text=JSON.stringify({k:'c',d:day,a});
 if(text.length>490)return false;
 if(row){row.text=text;row.gone=0;row.t=Math.max(now,row.t+1);row.dirty=true}else items.push({id,text,at:fromKey(day).getTime(),t:now,gone:0,dirty:true});
 if(!keep()){items=JSON.parse(before);return false}sync();return true;
}
const label={};for(const q of ALL){label[q.id]=q;}
const optText=(id,k)=>{const q=label[id];const o=q?.o?.find(x=>x[0]===k);return o?o[1]:k};
const avg=l=>l.length?l.reduce((s,x)=>s+x,0)/l.length:null;
const f1=v=>v==null?'–':(Math.round(v*10)/10).toString();
// ---- home
function spark(vals){
 const W=100,H=28,n=vals.length,X=i=>n>1?2+(W-4)*i/(n-1):W/2,Y=v=>H-3-(H-6)*(v-1)/4;let d='',pen=false,last=null;
 vals.forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);pen=true;last=[X(i),Y(v)]});
 return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path class="l" d="${d}"/>${last?`<circle class="d" cx="${last[0]}" cy="${last[1]}" r="2.4"/>`:''}</svg>`;
}
function chart(vals,keys){
 const W=300,H=120,L=14,R=6,T=8,B=8,n=vals.length,X=i=>L+(W-L-R)*i/(n-1),Y=v=>H-B-(H-T-B)*(v-1)/4;
 let grid='';for(let v=1;v<=5;v++)grid+=`<path class="g" d="M${L} ${Y(v)}H${W-R}"/><text class="t" x="0" y="${Y(v)+3}">${v}</text>`;
 let pts='';vals.forEach((v,i)=>{if(v!=null)pts+=`<circle class="p" cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.6"/>`});
 let d='',pen=false;
 for(let i=0;i<n;i++){const win=vals.slice(Math.max(0,i-6),i+1).filter(x=>x!=null);if(win.length<3){pen=false;continue}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(avg(win)).toFixed(1);pen=true}
 return `<svg viewBox="0 0 ${W} ${H}">${grid}${pts}<path class="m" d="${d}"/></svg>`;
}
function summary(d){
 const t=today(),keys=Array.from({length:14},(_,i)=>addDays(t,i-13)),out=['Self-reported check-ins, last 14 days (1 = worst, 5 = best). Not a diagnosis.',''];
 for(const k of keys){const a=d.get(k);if(!a)continue;const parts=TRENDS.map(([id,n])=>a[id]!=null?`${n} ${a[id]}`:null).filter(Boolean);
  const extra=[];if(a.safe&&a.safe!=='no')extra.push('thoughts of self-harm: '+optText('safe',a.safe).toLowerCase());
  if(a.help?.length&&a.help[0]!=='_')extra.push('helped: '+a.help.map(x=>optText('help',x)).join(', '));
  if(a.hard?.length&&a.hard[0]!=='_')extra.push('harder: '+a.hard.map(x=>optText('hard',x)).join(', '));
  out.push(`${k}: ${parts.join(', ')}${extra.length?' | '+extra.join(' | '):''}`)}
 return out.join('\n');
}
function patterns(d){
 const rows=[...d.entries()].filter(([,a])=>a.mood!=null);if(rows.length<14)return '';
 const res=[];
 for(const [grp,Q] of [['help',HELP],['hard',HARD]]){
  for(const [k,name] of Q.o){
   const w=rows.filter(([,a])=>a[grp]?.includes(k)).map(([,a])=>a.mood),wo=rows.filter(([,a])=>!a[grp]?.includes(k)).map(([,a])=>a.mood);
   if(w.length<4||wo.length<4)continue;res.push({name,grp,w:avg(w),wo:avg(wo),diff:avg(w)-avg(wo)});
  }
 }
 res.sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));const top=res.filter(r=>Math.abs(r.diff)>=.6).slice(0,3);
 if(!top.length)return '';
 return `<h2>Patterns so far</h2><div class="rows">${top.map(r=>`<div class="pat">${r.grp==='help'?'On days that helped':'On days that were harder'}: <b>${esc(r.name)}</b> — mood <b>${f1(r.w)}</b> vs <b>${f1(r.wo)}</b> on other days</div>`).join('')}</div><p class="note">These are patterns in your own answers, not causes.</p>`;
}
function home(){
 const d=days(),t=today(),a=d.get(t),done=!!a&&Object.keys(a).length>=3;
 const days14=Array.from({length:14},(_,i)=>addDays(t,i-13));
 const rows=TRENDS.map(([id,name])=>{
  const vals=days14.map(k=>d.get(k)?.[id]??null),last=[...vals].reverse().find(v=>v!=null);
  const isOpen=openMetric===id;
  let big='';
  if(isOpen){
   const v60=Array.from({length:60},(_,i)=>d.get(addDays(t,i-59))?.[id]??null),w7=v60.slice(-7).filter(x=>x!=null),p7=v60.slice(-14,-7).filter(x=>x!=null);
   big=`<div class="big">${chart(v60)}<small><span>60 days</span><span>this week ${f1(avg(w7))} · week before ${f1(avg(p7))}</span></small></div>`;
  }
  return `<div class="row${isOpen?' open':''}" data-m="${id}"><button type="button" aria-expanded="${isOpen}"><span class="nm">${name}</span><span class="sp">${spark(vals)}</span><span class="v${last==null?' none':''}">${last??'–'}</span></button>${big}</div>`;
 }).join('');
 $('#home').innerHTML=`<section class="card today"><h1>${done?'Today is saved':'How are you today?'}</h1><p>${done?'You can change your answers any time today.':'About a minute. Skip anything you like.'}</p><button type="button" class="go${done?' soft':''}" data-start>${done?'Change answers':'Start'}</button></section>
 <h2>Last 14 days</h2><div class="rows">${rows}</div><p class="note">5 is the better end on everything.</p>${patterns(d)}
 <button type="button" class="copy" data-copy>Copy a summary for my therapist or doctor</button>
 <p class="foot">A place to notice your days. It isn't a diagnosis or treatment.</p>`;
}
$('#home').addEventListener('click',async e=>{
 if(e.target.closest('[data-start]'))return start();
 const r=e.target.closest('.row>button');if(r){const id=r.parentElement.dataset.m;openMetric=openMetric===id?null:id;home();return}
 if(e.target.closest('[data-copy]')){
  const text=summary(days());
  try{await navigator.clipboard.writeText(text)}catch{const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.append(ta);ta.select();try{document.execCommand('copy')}catch{}ta.remove()}
  const b=e.target.closest('[data-copy]');b.textContent='Copied';setTimeout(()=>{b.textContent='Copy a summary for my therapist or doctor'},1800);
 }
});
// ---- the questions
function start(){const t=today(),a=days().get(t)||{};wiz={day:t,qs:plan(dayNum(t)),i:0,a:{...a},crisis:false};showWiz()}
const isSet=(q,v)=>v!=null&&!(Array.isArray(v)&&!v.length);
function showWiz(){
 const w=$('#wiz'),n=wiz.qs.length;w.hidden=false;
 if(wiz.crisis){w.innerHTML=`<div class="top"><span class="bar"><i style="width:100%"></i></span></div><div class="crisis"><h1>Thank you for telling the truth here.</h1><p>You don't have to carry this alone tonight. If you can, tell someone near you where you are, or call now.</p><a class="call" href="tel:1201" target="_top">ERAN, emotional first aid<small>1201, free, any hour</small></a><a class="call alt" href="tel:101" target="_top">Emergency, ambulance<small>101</small></a><a class="call alt" href="tel:100" target="_top">Police<small>100</small></a><button type="button" class="go soft" data-crisis-ok>I'm okay for now, continue</button></div>`;return}
 if(wiz.i>=n){w.innerHTML=`<div class="top"><span class="bar"><i style="width:100%"></i></span></div><div class="done"><span class="tick">${G.check}</span><h1>Saved.</h1><p>Thank you for checking in. Whatever today was, it's now on record, and tomorrow's check-in is a fresh page.</p><button type="button" class="go" data-close>Done</button></div>`;return}
 const q=wiz.qs[wiz.i],v=wiz.a[q.id];let body='';
 if(q.k==='scale')body=`<div class="scale">${[1,2,3,4,5].map(x=>`<button type="button" data-v="${x}" style="--n:${x}" aria-pressed="${v===x}">${x}</button>`).join('')}</div><div class="ends"><span>${esc(q.lo)}</span><span>${esc(q.hi)}</span></div>`;
 else if(q.k==='one')body=`<div class="opts">${q.o.map(([k,t])=>`<button type="button" data-v="${k}" aria-pressed="${v===k}">${esc(t)}</button>`).join('')}</div>`;
 else body=`<div class="opts wrap">${q.o.map(([k,t])=>`<button type="button" data-m="${k}" aria-pressed="${Array.isArray(v)&&v.includes(k)}">${esc(t)}</button>`).join('')}<button type="button" data-m="_" aria-pressed="${Array.isArray(v)&&v[0]==='_'}">${esc(q.none)}</button></div>`;
 w.innerHTML=`<div class="top"><button type="button" data-back aria-label="Back" ${wiz.i?'':'disabled'}>${G.back}</button><span class="bar"><i style="width:${Math.round(100*wiz.i/n)}%"></i></span><button type="button" data-close aria-label="Close">${G.x}</button></div>
 <div class="q"><h1>${esc(q.t)}</h1>${q.h?`<p>${esc(q.h)}</p>`:''}${body}</div>
 <div class="bot"><button type="button" class="skip" data-skip>Skip</button>${q.k==='multi'?`<button type="button" class="next" data-next aria-label="Next">${G.next}</button>`:''}</div>`;
}
function advance(){
 save(wiz.day,wiz.a);wiz.i++;showWiz();
}
$('#wiz').addEventListener('click',e=>{
 if(!wiz)return;const q=wiz.qs[wiz.i];
 if(e.target.closest('[data-close]')){const w=wiz;wiz=null;$('#wiz').hidden=true;home();return}
 if(e.target.closest('[data-back]')){wiz.i=Math.max(0,wiz.i-1);showWiz();return}
 if(e.target.closest('[data-crisis-ok]')){wiz.crisis=false;wiz.i++;showWiz();return}
 if(e.target.closest('[data-skip]')||e.target.closest('[data-next]')){advance();return}
 const one=e.target.closest('[data-v]');
 if(one&&q){
  const raw=one.dataset.v,val=q.k==='scale'?+raw:raw;wiz.a[q.id]=val;
  if(q.id==='safe'&&(val==='strong'||val==='now')){save(wiz.day,wiz.a);wiz.crisis=true;showWiz();return}
  showWiz();setTimeout(()=>{if(wiz&&wiz.qs[wiz.i]===q)advance()},200);return;
 }
 const m=e.target.closest('[data-m]');
 if(m&&q){
  const k=m.dataset.m;let cur=Array.isArray(wiz.a[q.id])?[...wiz.a[q.id]]:[];
  if(k==='_')cur=cur[0]==='_'?[]:['_'];else{cur=cur.filter(x=>x!=='_');cur=cur.includes(k)?cur.filter(x=>x!==k):[...cur,k]}
  if(cur.length)wiz.a[q.id]=cur;else delete wiz.a[q.id];showWiz();
 }
});
// ---- sync, the same list the Appreciation section uses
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
   items=nx;keep();if(changed&&!wiz)home();$('#status').textContent='';
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===cur)$('#status').textContent='Saved on this device. Not synced yet.'}
 busy=false;if(owner!==cur)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';wiz=null;$('#wiz').hidden=true;
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 $('#status').textContent='';home();sync();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!wiz)home()});
home();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
