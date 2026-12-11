import {watchAccount} from '/shared.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
let owner=null,account=null,items=[],busy=false,filter='',editing=null,draft=null,armT=0;
const river=$('#river'),scroller=$('#scroll'),CH=400,SIDE=360,D=864e5;
const key=()=>'lookinwards-memor:'+owner+':'+section;
const note=t=>{$('#status').textContent=t||''};
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{note('Device storage is full.');return false}};

// ---- follow the Look Inwards shell, light or dark
const NUM=s=>(s.match(/[\d.]+/g)||[]).map(Number),LUM=c=>(.299*c[0]+.587*c[1]+.114*c[2])/255;
function shell(){
 const r={dark:matchMedia('(prefers-color-scheme:dark)').matches,bg:'',ink:''};
 try{
  if(parent!==window){
   const d=parent.document,cs=e=>parent.getComputedStyle(e);
   for(const el of [d.getElementById('inwards-header'),d.body,d.documentElement]){
    if(!el)continue;const col=cs(el).backgroundColor,c=NUM(col);
    if(c.length>=3&&(c.length<4||c[3]>.5)){r.bg=col;r.dark=LUM(c)<.5;break}
   }
   const t=cs(d.body).color,tc=NUM(t);if(tc.length>=3){r.ink=t;if(!r.bg)r.dark=LUM(tc)>.5}
  }
 }catch{}
 return r;
}
function theme(){
 const s=shell(),root=document.documentElement,m=s.dark?'dark':'light';
 if(root.dataset.theme!==m)root.dataset.theme=m;
 if(s.bg)root.style.setProperty('--bg',s.bg);else root.style.removeProperty('--bg');
 if(s.ink)root.style.setProperty('--ink',s.ink);else root.style.removeProperty('--ink');
}
theme();setInterval(theme,600);
try{const mo=new MutationObserver(theme);for(const el of [parent.document.documentElement,parent.document.body])mo.observe(el,{attributes:true})}catch{}

// ---- ids, same scheme the Check-in section uses
function c53(s,seed){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')}
const hid=s=>{const h=c53('m|'+s,1)+c53('m|'+s,7);return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`};

// ---- rows {id,text,at,t,gone,dirty}
//  n: an entry {t when, g thread, x line, pc/pv/ic its photo}   i: a piece of a photo {c owner, v, i, p}
//  m, e: what the earlier Memor tiles stored; they are turned into entries once
const cache=new Map();
const info=r=>{const k=r.id+':'+r.t;if(!cache.has(k)){let v=null;try{v=JSON.parse(r.text)}catch{}cache.set(k,v)}return cache.get(k)};
function put(id,obj,at,gone=0){
 const text=JSON.stringify(obj);if(text.length>500)throw Error('row too long');
 const now=Date.now(),row=items.find(r=>r.id===id);
 if(row){row.text=text;row.gone=gone;row.t=Math.max(now,row.t+1);row.dirty=true}
 else items.push({id,text,at:at??now,t:now,gone,dirty:true});
}
function migrate(){
 const live=items.filter(r=>!r.gone),tiles=live.filter(r=>info(r)?.k==='m');if(!tiles.length)return false;
 for(const r of tiles){
  const m=info(r),evs=live.filter(e=>{const v=info(e);return v&&v.k==='e'&&v.c===r.id});
  let made=0;
  for(const e of evs){const v=info(e);if(v.x==='photo'&&v.v&&v.ic){put(hid('n|'+e.id),{k:'n',t:v.t,g:m.n||'',pc:r.id,pv:v.v,ic:v.ic},v.t);made++}put(e.id,{k:'x'},e.at,1)}
  if(!made&&m.ic)put(hid('n|'+r.id),{k:'n',t:m.s,g:m.n||'',pc:r.id,pv:m.v,ic:m.ic},m.s);
  put(r.id,{k:'x'},r.at,1);
 }
 return true;
}
const imgCache=new Map();
function read(){
 const out=[],chunks=new Map();
 for(const r of items){
  if(r.gone)continue;const v=info(r);if(!v)continue;
  if(v.k==='n')out.push({id:r.id,at:r.at,t:v.t,g:v.g||'',x:v.x||'',pc:v.pc||'',pv:v.pv||0,ic:v.ic||0});
  else if(v.k==='i'){const k=v.c+':'+v.v;if(!chunks.has(k))chunks.set(k,[]);chunks.get(k)[v.i]=v.p}
 }
 for(const e of out){
  e.img='';
  if(e.ic&&e.pc){
   const k=e.pc+':'+e.pv+':'+e.ic,p=chunks.get(e.pc+':'+e.pv);
   if(imgCache.has(k))e.img=imgCache.get(k);
   else if(p){const a=Array.from({length:e.ic},(_,i)=>p[i]);if(a.every(s=>typeof s==='string')){e.img='data:image/jpeg;base64,'+a.join('');imgCache.set(k,e.img)}}
  }
 }
 return out.sort((a,b)=>b.t-a.t||b.at-a.at);
}
function commit(fn){
 const before=JSON.stringify(items);
 try{fn()}catch{items=JSON.parse(before);return false}
 if(!keep()){items=JSON.parse(before);return false}
 render();sync();return true;
}

// ---- time words
function gapText(ms){
 const d=ms/D;
 if(d<1){const h=Math.max(1,Math.floor(ms/36e5));return h+(h===1?' hour':' hours')}
 if(d<14){const n=Math.floor(d);return n+(n===1?' day':' days')}
 if(d<60){const n=Math.floor(d/7);return n+' weeks'}
 if(d<730){const n=Math.floor(d/30.44);return n+(n===1?' month':' months')}
 const n=Math.floor(d/365.25);return n+' years';
}
const space=ms=>Math.round(Math.min(220,Math.max(24,26*Math.log2(1+ms/D/3))));
const pad=n=>String(n).padStart(2,'0');
const dayValue=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const dayLabel=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const monthLabel=t=>new Date(t).toLocaleDateString(undefined,{month:'long',year:'numeric'});

// ---- photos: cropped square and small, so they fit the synced rows
async function squareJpeg(file){
 let src;
 try{src=await createImageBitmap(file,{imageOrientation:'from-image'})}
 catch{src=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(file)})}
 const w=src.width||src.naturalWidth,h=src.height||src.naturalHeight,s=Math.min(w,h),side=Math.min(SIDE,s);
 const cv=document.createElement('canvas');cv.width=cv.height=side;
 cv.getContext('2d').drawImage(src,(w-s)/2,(h-s)/2,s,s,0,0,side,side);
 return cv.toDataURL('image/jpeg',.6);
}

// ---- the river
function render(){
 const y0=scroller.scrollTop,all=read(),threads=[...new Set(all.map(e=>e.g).filter(Boolean))];
 if(filter&&!threads.includes(filter))filter='';
 const list=filter?all.filter(e=>e.g===filter):all,now=Date.now();
 const yrs=[...new Set(all.map(e=>new Date(e.t).getFullYear()))];
 $('#years').replaceChildren(...yrs.map(y=>{const b=document.createElement('button');b.type='button';b.className='chip';b.dataset.y=y;b.textContent=y;b.onclick=()=>{const h=river.querySelector(`.mh[data-y="${y}"]`);if(h)h.scrollIntoView({behavior:'smooth',block:'start'})};return b}));
 const tn=$('#threads');tn.hidden=!threads.length;
 tn.replaceChildren(...(threads.length?['',...threads]:[]).map(g=>{const b=document.createElement('button');b.type='button';b.className='chip'+(g===filter?' on':'');b.textContent=g||'All';b.onclick=()=>{filter=g;render();scroller.scrollTop=0};return b}));
 document.documentElement.style.setProperty('--rail',$('#rail').offsetHeight+'px');
 const frag=document.createDocumentFragment(),el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
 if(!list.length){
  const e=el('div','empty'),b=el('button');b.type='button';b.setAttribute('aria-label','Add');b.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 8h3l1.500-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.200"/></svg>';b.onclick=()=>openSheet();e.append(b);frag.append(e);
 }else{
  const first=el('div','now',now-list[0].t>=36e5?gapText(now-list[0].t):'Now');frag.append(first);
  if(now-list[0].t>=2*D){const g=el('div','gap');g.style.height=space(now-list[0].t)+'px';frag.append(g)}
  let prev=null,mk='';
  for(const e of list){
   const d=new Date(e.t),k=d.getFullYear()+'-'+d.getMonth();
   if(prev&&prev.t-e.t>=2*D){const g=el('div','gap',prev.t-e.t>=7*D?gapText(prev.t-e.t):'');g.style.height=space(prev.t-e.t)+'px';frag.append(g)}
   if(k!==mk){mk=k;const h=el('h2','mh',monthLabel(e.t));h.dataset.y=d.getFullYear();frag.append(h)}
   const a=el('article','en'+(e.img?'':' nophoto'));a.dataset.id=e.id;
   if(e.img){const w=el('div','im'),i=document.createElement('img');i.alt='';i.draggable=false;i.src=e.img;w.append(i);a.append(w)}
   const t=el('div','tx');t.append(el('b',null,dayLabel(e.t)));if(e.x)t.append(el('p',null,e.x));if(e.g)t.append(el('em',null,e.g));a.append(t);
   a.onclick=()=>openSheet(e.id);frag.append(a);prev=e;
  }
 }
 river.replaceChildren(frag);scroller.scrollTop=y0;mark();
}
function mark(){
 const hs=[...river.querySelectorAll('.mh')],line=($('#rail').offsetHeight)+6;let y=hs.length?hs[0].dataset.y:'';
 for(const h of hs){if(h.getBoundingClientRect().top<=line+4)y=h.dataset.y;else break}
 if(hs.length&&scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-4)y=hs[hs.length-1].dataset.y;
 for(const c of $('#years').children)c.classList.toggle('on',c.dataset.y===y);
}
let ticking=false;scroller.addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;mark()})},{passive:true});

// ---- the sheet: add or change one entry
function openSheet(id){
 editing=id?read().find(e=>e.id===id):null;if(id&&!editing)return;
 draft={img:undefined};clearTimeout(armT);
 const e=editing;
 $('#x').value=e?.x||'';$('#g').value=e?.g||'';$('#d').value=dayValue(e?e.t:Date.now());$('#d').max=dayValue(Date.now());
 setPic(e?.img||'');$('#err').textContent='';
 $('#del').hidden=!e;$('#del').classList.remove('armed');
 const gs=[...new Set(read().map(x=>x.g).filter(Boolean))].slice(0,12);
 $('#gchips').replaceChildren(...gs.map(g=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=g;b.onclick=()=>{$('#g').value=g};return b}));
 $('#sheet').hidden=false;
}
function setPic(src){
 const i=$('#pic-img');i.hidden=!src;if(src)i.src=src;else i.removeAttribute('src');
 $('#rm').hidden=!src;$('#pic svg').style.display=src?'none':'';
}
const closeSheet=()=>{$('#sheet').hidden=true;editing=null;draft=null;clearTimeout(armT)};
$('#pic').onclick=()=>{$('#file').value='';$('#file').click()};
$('#file').onchange=async()=>{
 const f=$('#file').files[0];if(!f)return;
 try{const s=await squareJpeg(f);draft.img=s;setPic(s);$('#err').textContent=''}catch{$('#err').textContent='Could not read that photo.'}
};
$('#rm').onclick=e=>{e.stopPropagation();draft.img='';setPic('')};
$('#cancel').onclick=closeSheet;
$('#sheet .veil').onclick=closeSheet;
$('#add').onclick=()=>openSheet();
$('#del').onclick=()=>{
 const b=$('#del');
 if(!b.classList.contains('armed')){b.classList.add('armed');armT=setTimeout(()=>b.classList.remove('armed'),2500);return}
 const e=editing;
 commit(()=>{for(const r of items){if(r.gone)continue;const v=info(r);if(r.id===e.id||(v&&v.k==='i'&&v.c===e.id))put(r.id,{k:'x'},r.at,1)}});
 closeSheet();
};
$('#sheet .panel').onsubmit=ev=>{
 ev.preventDefault();
 const e=editing,x=$('#x').value.trim().slice(0,140),g=$('#g').value.trim().slice(0,30),has=draft.img!==undefined?!!draft.img:!!e?.img;
 if(!x&&!has){$('#err').textContent='Add a photo or a line.';return}
 const dv=$('#d').value,now=Date.now();let t=e?e.t:now;
 if(dv&&(!e||dv!==dayValue(e.t))){const [Y,M,Dd]=dv.split('-').map(Number);t=dv===dayValue(now)?now:new Date(Y,M-1,Dd,12,0).getTime()}
 t=Math.min(t,now);
 const id=e?.id||crypto.randomUUID();
 const ok=commit(()=>{
  let pc=e?.pc||'',pv=e?.pv||0,ic=e?.ic||0;
  if(draft.img!==undefined){
   if(e&&e.pc===id)for(const r of items){const v=info(r);if(v&&v.k==='i'&&v.c===id&&!r.gone)put(r.id,{k:'x'},r.at,1)}
   if(draft.img){const p=draft.img.split(',')[1],n=Math.ceil(p.length/CH);pc=id;pv=(e&&e.pc===id?e.pv:0)+1;ic=n;for(let i=0;i<n;i++)put(hid(id+'|'+pv+'|'+i),{k:'i',c:id,v:pv,i,p:p.slice(i*CH,(i+1)*CH)},now)}
   else{pc='';pv=0;ic=0}
  }
  put(id,{k:'n',t,g,x,pc,pv,ic},e?.at);
 });
 if(ok)closeSheet();else $('#err').textContent='Could not save on this device.';
};

// ---- sync, the same list the Appreciation and Check-in sections use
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
   items=nx;const moved=migrate();keep();if((changed||moved)&&$('#sheet').hidden)render();note('');
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===cur)note('Saved on this device. Not synced yet.')}
 busy=false;if(owner!==cur)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';closeSheet();filter='';
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 if(migrate())keep();
 note('');render();sync();
}
render();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
new ResizeObserver(()=>document.documentElement.style.setProperty('--rail',$('#rail').offsetHeight+'px')).observe($('#rail'));
