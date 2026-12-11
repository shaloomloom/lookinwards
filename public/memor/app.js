import {watchAccount} from '/shared.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
let owner=null,account=null,items=[],busy=false,editing=null,draft=null,armT=0,colorSel=0,filterC=0,tab='tl',all=[];
const COLORS=['#d9534f','#e8963a','#dcb83c','#5f9f6e','#4f8fd0','#9b6fc4'];
const scroller=$('#scroll'),canvas=$('#canvas'),layer=$('#layer'),spine=$('#spine'),CH=400,SIDE=360,D=864e5;
const key=()=>'lookinwards-memor:'+owner+':'+section;
const note=t=>{$('#status').textContent=t||''};
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));return true}catch{note('Device storage is full.');return false}};

// ---- follow the Look Inwards shell, light or dark (same palette as the shell)
function theme(){
 let m;try{m=parent.document.documentElement.dataset.theme}catch{}
 if(m!=='dark'&&m!=='light')m=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';
 if(document.documentElement.dataset.theme!==m)document.documentElement.dataset.theme=m;
}
theme();setInterval(theme,500);
try{new MutationObserver(theme).observe(parent.document.documentElement,{attributes:true})}catch{}

// ---- ids, same scheme the Check-in section uses
function c53(s,seed){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')}
const hid=s=>{const h=c53('m|'+s,1)+c53('m|'+s,7);return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20,32)}`};
const SETTINGS=hid('settings');

// ---- rows {id,text,at,t,gone,dirty}
//  n: an entry {t when, x line, pc/pv/ic its photo}   i: a piece of a photo {c owner, v, i, p}   s: settings {b birth}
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
  for(const e of evs){const v=info(e);if(v.x==='photo'&&v.v&&v.ic){put(hid('n|'+e.id),{k:'n',t:v.t,pc:r.id,pv:v.v,ic:v.ic},v.t);made++}put(e.id,{k:'x'},e.at,1)}
  if(!made&&m.ic)put(hid('n|'+r.id),{k:'n',t:m.s,pc:r.id,pv:m.v,ic:m.ic},m.s);
  put(r.id,{k:'x'},r.at,1);
 }
 return true;
}
const imgCache=new Map();
function read(){
 const out=[],chunks=new Map();
 for(const r of items){
  if(r.gone)continue;const v=info(r);if(!v)continue;
  if(v.k==='n')out.push({id:r.id,at:r.at,t:v.t,c:v.c||0,x:v.x||'',pc:v.pc||'',pv:v.pv||0,ic:v.ic||0});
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
const settings=()=>{const r=items.find(r=>r.id===SETTINGS&&!r.gone),v=r&&info(r);return v&&v.k==='s'?v:{k:'s'}};
function birthOf(){return settings().b||0}
const cname=c=>(settings().n||{})[c]||'';
function commit(fn){
 const before=JSON.stringify(items);
 try{fn()}catch{items=JSON.parse(before);return false}
 if(!keep()){items=JSON.parse(before);return false}
 render();sync();return true;
}

// ---- time and space
const LV=[.2,1,8,64];            // pixels per day at each zoom step; the view always rests on one of them
let lv=1,list=[],minT=0,maxT=0,H=0,lastPaint=-1e9,zooming=false;
const PADT=70,PADB=190,GROUP=54;
const ppd=()=>LV[lv];
const yOf=t=>PADT+(maxT-t)/D*ppd();
const tOf=y=>maxT-(y-PADT)/ppd()*D;
const pad=n=>String(n).padStart(2,'0');
const dayValue=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const fullDate=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};

function bounds(){
 const now=Date.now(),ny=new Date(now).getFullYear(),b=birthOf();
 let a=b?new Date(b).getFullYear():ny-1,z=ny;
 for(const e of all){const y=new Date(e.t).getFullYear();if(y<a)a=y;if(y>z)z=y}
 minT=new Date(a,0,1).getTime();maxT=new Date(z+6,0,1).getTime();
}
function build(){
 bounds();
 H=Math.round(PADT+(maxT-minT)/D*ppd()+PADB);
 canvas.style.height=H+'px';
 const yn=yOf(Date.now());
 spine.replaceChildren();const f=el('i');f.style.top='0';f.style.height=Math.max(0,yn)+'px';spine.append(f);
 lastPaint=-1e9;
}

// ---- what is on screen right now (only the window around the viewport is drawn)
function paint(){
 const top=scroller.scrollTop,vh=scroller.clientHeight,y0=top-vh,y1=top+2*vh;
 lastPaint=top;
 const tNew=tOf(y0),tOld=tOf(y1),frag=document.createDocumentFragment(),p=ppd();
 const tick=(cls,y,label,labelTop)=>{const t=el('div','tk '+cls);t.style.top=y+'px';if(label){const s=el('span',null,label);s.style.top=labelTop+'px';t.append(s)}frag.append(t)};
 // years: the line above a year, its number just below it
 for(let Y=new Date(tOld).getFullYear()-1;Y<=new Date(tNew).getFullYear()+1;Y++)tick('y',yOf(new Date(Y+1,0,1).getTime()),String(Y),4);
 if(p>=1){
  const o=new Date(tOld);
  for(let k=0;k<400;k++){
   const d=new Date(o.getFullYear(),o.getMonth()-1+k,1);
   if(d.getMonth()===11&&p<3)tick('m',yOf(d.getTime()),'',0);
   else tick('m',yOf(d.getTime()),d.toLocaleDateString(undefined,{month:p>=3?'long':'short'}),-17);
   if(d.getTime()>tNew)break;
  }
 }
 if(p>=24){
  const o=new Date(tOld);let i=0;const base=new Date(o.getFullYear(),o.getMonth(),o.getDate()-1);
  for(;i<200;i++){
   const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+i),s=d.getTime();
   tick('d',yOf(s),d.toLocaleDateString(undefined,{weekday:'short',day:'numeric'}),-p/2-7);
   if(s>tNew)break;
  }
 }
 // now, and the day of birth
 const yn=yOf(Date.now()),nl=el('div','nowline');nl.style.top=yn+'px';nl.append(el('b',null,'Now'));frag.append(nl);
 const b=birthOf(),bw=el('div','born');
 if(b){bw.style.top=yOf(b)+'px';const bb=el('button',null,'Born '+fullDate(b));bb.type='button';bb.onclick=()=>openBirth();bw.append(bb)}
 else{bw.style.top=(H-PADB+20)+'px';const bb=el('button',null,'When were you born?');bb.type='button';bb.onclick=()=>openBirth();bw.append(bb)}
 frag.append(bw);
 // entries, close ones gathered into one marker
 const groups=[],last=[null,null];let side=1;
 for(const e of list){
  const y=yOf(e.t);let pick=-1;
  for(const k of [side,1-side])if(!last[k]||y-last[k].y>=GROUP){pick=k;break}
  if(pick<0){const k=side;last[k].items.push(e);side=1-side;continue}
  const g={y,t:e.t,items:[e],side:pick};groups.push(g);last[pick]=g;side=1-pick;
 }
 for(const g of groups){
  if(g.y<y0-80||g.y>y1+80)continue;
  const first=g.items[0],a=el('button','mk '+(g.side?'r':'l')),many=g.items.length>1;a.type='button';a.style.top=g.y+'px';if(first.c)a.style.setProperty('--c',COLORS[first.c-1]);
  const withImg=g.items.find(e=>e.img);
  if(withImg){const w=el('div','im'),i=document.createElement('img');i.alt='';i.draggable=false;i.src=withImg.img;w.append(i);if(many)w.append(el('span','n',String(g.items.length)));a.append(w)}
  const t=el('div','tx');t.append(el('b',null,fullDate(first.t)));
  const line=g.items.find(e=>e.x);if(line)t.append(el('p',null,line.x));
  if(many&&!withImg)t.append(el('span','n solo','+'+(g.items.length-1)));
  a.append(t);a.onclick=()=>tapGroup(g);frag.append(a);
 }
 layer.replaceChildren(frag);
}
function render(){
 const keepT=canvas.clientHeight?tOf(scroller.scrollTop+scroller.clientHeight/2):0;
 all=read();list=filterC?all.filter(e=>e.c===filterC):all;build();
 if(keepT)scroller.scrollTop=yOf(keepT)-scroller.clientHeight/2;
 paint();drawChip();if(tab==='sn'&&!document.activeElement?.classList?.contains('nm'))drawSince();
}
let ticking=false;
scroller.addEventListener('scroll',()=>{if(ticking||zooming)return;ticking=true;requestAnimationFrame(()=>{ticking=false;if(Math.abs(scroller.scrollTop-lastPaint)>scroller.clientHeight*.35)paint()})},{passive:true});
addEventListener('resize',()=>{paint()});
function toNow(smooth){scroller.scrollTo({top:Math.max(0,yOf(Date.now())-scroller.clientHeight*.3),behavior:smooth?'smooth':'auto'});setTimeout(paint,smooth?450:0)}
$('#now').onclick=()=>toNow(true);

// ---- zoom: pinch or the two buttons; it always settles on one of the steps
function settle(L,yA,tA,midY,from){
 zooming=true;
 canvas.style.transformOrigin='0 '+yA+'px';
 canvas.classList.add('pinch');
 canvas.style.transition='transform .2s ease';
 canvas.style.transform='scaleY('+(LV[L]/ppd())+')';
 setTimeout(()=>{
  canvas.style.transition='';canvas.style.transform='';canvas.style.transformOrigin='';canvas.classList.remove('pinch');
  lv=L;build();scroller.scrollTop=yOf(tA)-midY;paint();zooming=false;
 },210);
}
function zoomBy(d,midY){
 const L=Math.max(0,Math.min(LV.length-1,lv+d));if(L===lv||zooming)return;
 midY=midY??scroller.clientHeight/2;const yA=scroller.scrollTop+midY;
 settle(L,yA,tOf(yA),midY);
}
$('#zin').onclick=()=>zoomBy(1);$('#zout').onclick=()=>zoomBy(-1);
let pin=null;
const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
scroller.addEventListener('touchstart',e=>{
 if(e.touches.length===2&&!zooming){
  const midY=(e.touches[0].clientY+e.touches[1].clientY)/2,yA=scroller.scrollTop+midY;
  pin={d0:dist(e.touches),s:1,yA,tA:tOf(yA),midY};
  scroller.style.overflowY='hidden';
  canvas.style.transformOrigin='0 '+yA+'px';canvas.classList.add('pinch');
 }
},{passive:true});
scroller.addEventListener('touchmove',e=>{
 if(!pin)return;
 if(e.touches.length<2)return;
 e.preventDefault();
 const lo=LV[0]/ppd()*.8,hi=LV[LV.length-1]/ppd()*1.25;
 pin.s=Math.max(lo,Math.min(hi,dist(e.touches)/pin.d0));
 canvas.style.transform='scaleY('+pin.s+')';
},{passive:false});
function endPin(e){
 if(!pin||e.touches.length>=2)return;
 scroller.style.overflowY='';
 const P=pin;pin=null;let L=lv,best=1e9;
 LV.forEach((v,i)=>{const d=Math.abs(Math.log(v/(ppd()*P.s)));if(d<best){best=d;L=i}});
 canvas.classList.remove('pinch');
 if(L===lv){
  canvas.style.transition='transform .18s ease';canvas.style.transform='scaleY(1)';zooming=true;
  setTimeout(()=>{canvas.style.transition='';canvas.style.transform='';canvas.style.transformOrigin='';zooming=false},190);
  return;
 }
 settle(L,P.yA,P.tA,P.midY);
}
scroller.addEventListener('touchend',endPin,{passive:true});scroller.addEventListener('touchcancel',endPin,{passive:true});
let wheelT=0;
scroller.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const n=Date.now();if(n-wheelT<350)return;wheelT=n;zoomBy(e.deltaY<0?1:-1,e.clientY)},{passive:false});

function tapGroup(g){
 if(g.items.length===1){openPop(g.items[0].id);return}
 if(lv<LV.length-1){const midY=g.y-scroller.scrollTop;zoomBy(1,Math.max(60,Math.min(scroller.clientHeight-120,midY)));return}
 const pk=$('#pick');pk.replaceChildren(...g.items.map(e=>{const b=el('button');b.type='button';b.append(el('small',null,new Date(e.t).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})),document.createTextNode(e.x||'Photo'));b.onclick=()=>{closeAll();openPop(e.id)};return b}));
 pk.style.top=Math.max(10,Math.min(scroller.clientHeight-40-g.items.length*38,g.y-scroller.scrollTop-10))+'px';
 pk.hidden=false;$('#veil').hidden=false;
}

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

// ---- the small card by the plus button: add or change one entry
function closeAll(){
 $('#pop').hidden=true;$('#birth').hidden=true;$('#pick').hidden=true;$('#veil').hidden=true;
 editing=null;draft=null;clearTimeout(armT);
}
function openPop(id){
 closeAll();
 editing=id?read().find(e=>e.id===id):null;if(id&&!editing)return;
 draft={img:undefined};const e=editing;
 $('#x').value=e?.x||'';$('#d').value=dayValue(e?e.t:Date.now());
 setPic(e?.img||'');$('#err').textContent='';
 $('#del').hidden=!e;$('#del').classList.remove('armed');
 colorSel=e?.c||0;drawCols();
 $('#pop').hidden=false;$('#veil').hidden=false;
 if(!e)setTimeout(()=>{try{$('#x').focus({preventScroll:true})}catch{}},30);
}
function drawCols(){
 const b=[0,1,2,3,4,5,6].map(i=>{const n=el('button',i?'':'none');n.type='button';n.setAttribute('aria-label',i?'Color '+i:'No color');n.classList.toggle('on',colorSel===i);const d=el('i');if(i)n.style.setProperty('--c',COLORS[i-1]);n.append(d);n.onclick=()=>{colorSel=i;drawCols()};return n});
 $('#cols').replaceChildren(...b);
}
function setPic(src){
 const i=$('#pic-img');i.hidden=!src;if(src)i.src=src;else i.removeAttribute('src');
 $('#rm').hidden=!src;$('#pic svg').style.display=src?'none':'';
}
$('#pic').onclick=()=>{$('#file').value='';$('#file').click()};
$('#file').onchange=async()=>{
 const f=$('#file').files[0];if(!f)return;
 try{const s=await squareJpeg(f);draft.img=s;setPic(s);$('#err').textContent=''}catch{$('#err').textContent='Could not read that photo.'}
};
$('#rm').onclick=()=>{draft.img='';setPic('')};
$('#cancel').onclick=closeAll;$('#veil').onclick=closeAll;
$('#add').onclick=()=>openPop();
$('#del').onclick=()=>{
 const b=$('#del');
 if(!b.classList.contains('armed')){b.classList.add('armed');armT=setTimeout(()=>b.classList.remove('armed'),2500);return}
 const e=editing;
 commit(()=>{for(const r of items){if(r.gone)continue;const v=info(r);if(r.id===e.id||(v&&v.k==='i'&&v.c===e.id))put(r.id,{k:'x'},r.at,1)}});
 closeAll();
};
$('#pop').onsubmit=ev=>{
 ev.preventDefault();
 const e=editing,x=$('#x').value.trim().slice(0,140),has=draft.img!==undefined?!!draft.img:!!e?.img;
 if(!x&&!has){$('#err').textContent='Add a photo or a line.';return}
 const dv=$('#d').value,now=Date.now();let t=e?e.t:now;
 if(dv&&(!e||dv!==dayValue(e.t))){const [Y,M,Dd]=dv.split('-').map(Number);t=dv===dayValue(now)?now:new Date(Y,M-1,Dd,12,0).getTime()}
 const id=e?.id||crypto.randomUUID();
 const ok=commit(()=>{
  let pc=e?.pc||'',pv=e?.pv||0,ic=e?.ic||0;
  if(draft.img!==undefined){
   if(e&&e.pc===id)for(const r of items){const v=info(r);if(v&&v.k==='i'&&v.c===id&&!r.gone)put(r.id,{k:'x'},r.at,1)}
   if(draft.img){const p=draft.img.split(',')[1],n=Math.ceil(p.length/CH);pc=id;pv=(e&&e.pc===id?e.pv:0)+1;ic=n;for(let i=0;i<n;i++)put(hid(id+'|'+pv+'|'+i),{k:'i',c:id,v:pv,i,p:p.slice(i*CH,(i+1)*CH)},now)}
   else{pc='';pv=0;ic=0}
  }
  put(id,{k:'n',t,x,pc,pv,ic,c:colorSel},e?.at);
 });
 if(ok){const tt=t;closeAll();const y=yOf(tt),top=scroller.scrollTop;if(y<top+40||y>top+scroller.clientHeight-120)scroller.scrollTo({top:Math.max(0,y-scroller.clientHeight*.4),behavior:'smooth'})}else $('#err').textContent='Could not save on this device.';
};

// ---- since: how long ago each color last happened
function gapText(ms){
 const d=ms/D;
 if(d<1){const h=Math.floor(ms/36e5);return h<1?'Just now':h+(h===1?' hour':' hours')}
 if(d<14){const n=Math.floor(d);return n+(n===1?' day':' days')}
 if(d<60){return Math.floor(d/7)+' weeks'}
 if(d<730){const n=Math.floor(d/30.44);return n+(n===1?' month':' months')}
 return Math.floor(d/365.25)+' years';
}
function drawSince(){
 const now=Date.now(),box=$('#since'),rows=[];
 for(let c=1;c<=COLORS.length;c++){
  const mine=all.filter(e=>e.c===c);if(!mine.length)continue;
  const past=mine.filter(e=>e.t<=now),last=past.length?past[0].t:0;
  rows.push({c,last,n:mine.length});
 }
 rows.sort((a,b)=>b.last-a.last);
 if(!rows.length){box.replaceChildren(el('p','none','Color an entry to see how long since.'));return}
 box.replaceChildren(...rows.map(r=>{
  const w=el('div','rw'),sw=el('span','sw');sw.style.setProperty('--c',COLORS[r.c-1]);
  const nm=document.createElement('input');nm.className='nm';nm.maxLength=30;nm.placeholder='Name';nm.value=cname(r.c);nm.setAttribute('dir','auto');
  nm.onchange=()=>{const v=nm.value.trim().slice(0,30),n={...(settings().n||{})};if(v)n[r.c]=v;else delete n[r.c];commit(()=>put(SETTINGS,{...settings(),k:'s',n},undefined))};
  const ag=el('div','ag');ag.append(el('b',null,r.last?gapText(now-r.last):'—'),el('small',null,r.n+(r.n===1?' time':' times')));
  ag.onclick=()=>{filterC=r.c;setTab('tl');render()};sw.onclick=ag.onclick;
  w.append(sw,nm,ag);return w;
 }));
}
function setTab(t){
 tab=t;$('#tl').classList.toggle('on',t==='tl');$('#sn').classList.toggle('on',t==='sn');
 $('#since').hidden=t!=='sn';$('#scroll').style.visibility=t==='sn'?'hidden':'';
 if(t==='sn'){closeAll();drawSince()}
 drawChip();
}
function drawChip(){
 const b=$('#chipf');b.hidden=!(filterC&&tab==='tl');if(b.hidden)return;
 b.style.setProperty('--c',COLORS[filterC-1]);b.replaceChildren(el('i'),document.createTextNode(cname(filterC)||'Only this color'),document.createTextNode(' ×'));
}
$('#chipf').onclick=()=>{filterC=0;render();drawChip()};
$('#tl').onclick=()=>setTab('tl');$('#sn').onclick=()=>setTab('sn');
setInterval(()=>{if(tab==='sn'&&!document.activeElement?.classList?.contains('nm'))drawSince()},60000);

// ---- birth date
function openBirth(){
 closeAll();const b=birthOf();
 $('#bd').value=b?dayValue(b):'';$('#bd').max=dayValue(Date.now());
 $('#birth').hidden=false;$('#veil').hidden=false;
}
$('#bcancel').onclick=()=>{try{localStorage.setItem(key()+':asked','1')}catch{}closeAll()};
$('#birth').onsubmit=ev=>{
 ev.preventDefault();const v=$('#bd').value;if(!v)return;
 const [Y,M,Dd]=v.split('-').map(Number),b=new Date(Y,M-1,Dd,12,0).getTime();
 if(commit(()=>put(SETTINGS,{...settings(),k:'s',b},undefined))){closeAll();setTimeout(()=>scroller.scrollTo({top:Math.max(0,yOf(b)-scroller.clientHeight*.5),behavior:'smooth'}),30)}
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
   items=nx;const moved=migrate();keep();if((changed||moved)&&$('#pop').hidden&&$('#birth').hidden&&!zooming)render();note('');
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===cur)note('Saved on this device. Not synced yet.')}
 busy=false;if(owner!==cur)sync();
}
let first=true;
function session(user){
 account=user;owner=user?.uid||'device';closeAll();
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 if(migrate())keep();
 note('');lv=1;filterC=0;all=read();list=all;build();toNow(false);paint();drawChip();
 if(first||user){first=false;let asked=false;try{asked=!!localStorage.getItem(key()+':asked')}catch{}if(!birthOf()&&!asked&&!list.length)setTimeout(()=>{if(!birthOf())openBirth()},500)}
 sync();
}
list=[];build();toNow(false);paint();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
