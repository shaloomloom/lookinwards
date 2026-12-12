import {watchAccount} from '/shared.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
let owner=null,account=null,items=[],busy=false,editing=null,draft=null,armT=0,colorSel=0,tab='tl',all=[];
const sel=new Set();
const COLORS=['#d9534f','#e8963a','#dcb83c','#5f9f6e','#4f8fd0','#9b6fc4'];
const scroller=$('#scroll'),canvas=$('#canvas'),layer=$('#layer'),CH=400,SIDE=240,D=864e5;
const key=()=>'lookinwards-memor:'+owner+':'+section;
const note=t=>{$('#status').textContent=t||''};
let storeFull=false;
const keep=()=>{try{localStorage.setItem(key(),JSON.stringify(items));storeFull=false;return true}catch{storeFull=true;note('Device storage is full.');return false}};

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
//  n: an entry {t when, x line, pc/pv/ic its photo}   i: a piece of a photo {c owner, v, i, p}   s: settings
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
const cname=c=>(settings().n||{})[c]||'';
function commit(fn){
 const before=JSON.stringify(items);
 try{fn()}catch{items=JSON.parse(before);return false}
 if(!keep()){items=JSON.parse(before);return false}
 render();sync();return true;
}

// ---- time and space: one line that snakes up the page, right, up, left, up, right...
// each row is one stretch of time (a decade, a year, a month or a week); zooming picks the stretch
let lv=1,list=[],minT=0,maxT=0,H=0,lastPaint=-1e9,zooming=false,r0=new Date(),nRows=1,buckets=new Map(),X0=34,X1=356,W=322;
const ROW=134,PADT=64,PADB=170,MX=34,MS=30,LEVELS=4;
const pad=n=>String(n).padStart(2,'0');
const dayValue=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const fullDate=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const AVG=[3652.5*D,365.25*D,30.44*D,7*D];
function floorUnit(t){const d=new Date(t);
 if(lv===0)return new Date(Math.floor(d.getFullYear()/10)*10,0,1);
 if(lv===1)return new Date(d.getFullYear(),0,1);
 if(lv===2)return new Date(d.getFullYear(),d.getMonth(),1);
 return new Date(d.getFullYear(),d.getMonth(),d.getDate()-d.getDay());
}
function stepUnit(d,k){
 if(lv===0)return new Date(d.getFullYear()+10*k,0,1);
 if(lv===1)return new Date(d.getFullYear()+k,0,1);
 if(lv===2)return new Date(d.getFullYear(),d.getMonth()+k,1);
 return new Date(d.getFullYear(),d.getMonth(),d.getDate()+7*k);
}
const rs=r=>stepUnit(r0,r).getTime();
function rowOf(t){let g=Math.max(0,Math.floor((t-r0.getTime())/AVG[lv]));while(g>0&&t<rs(g))g--;while(t>=rs(g+1))g++;return g}
const rowTop=r=>PADT+(nRows-1-r)*ROW;
const lineY=r=>rowTop(r)+ROW-42;
const xOf=(r,t)=>{const a=rs(r),f=Math.max(0,Math.min(1,(t-a)/(rs(r+1)-a)));return r%2===0?X0+f*W:X1-f*W};
const yOf=t=>rowTop(rowOf(t))+ROW/2;
function tOfXY(x,y){
 const r=Math.max(0,Math.min(nRows-1,nRows-1-Math.floor((y-PADT)/ROW))),f=Math.max(0,Math.min(1,(r%2===0?x-X0:X1-x)/W)),a=rs(r);
 return a+f*(rs(r+1)-a);
}
function bounds(){
 let lo=new Date(1800,0,1).getTime(),hi=new Date(2301,0,1).getTime();
 for(const e of all){if(e.t<lo)lo=new Date(new Date(e.t).getFullYear()-5,0,1).getTime();if(e.t>=hi)hi=new Date(new Date(e.t).getFullYear()+6,0,1).getTime()}
 minT=lo;maxT=hi;
}
function build(){
 const cw=scroller.clientWidth||390;X0=MX;X1=cw-MX;W=X1-X0;
 bounds();r0=floorUnit(minT);nRows=rowOf(maxT-1)+1;
 H=Math.round(PADT+nRows*ROW+PADB);canvas.style.height=H+'px';
 buckets=new Map();
 for(const e of list){const r=rowOf(e.t);if(!buckets.has(r))buckets.set(r,[]);buckets.get(r).push(e)}
 lastPaint=-1e9;
}
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function rowTitle(r){
 const d=new Date(rs(r)),e=new Date(rs(r+1)-1);
 if(lv===0)return d.getFullYear()+'s';
 if(lv===1)return String(d.getFullYear());
 if(lv===2)return d.toLocaleDateString(undefined,{month:'long',year:'numeric'});
 return d.getDate()+(d.getMonth()!==e.getMonth()?' '+MON[d.getMonth()]:'')+' – '+e.getDate()+' '+MON[e.getMonth()]+(d.getFullYear()!==e.getFullYear()?' '+e.getFullYear():'');
}
function ticksOf(r){
 const s=rs(r),out=[],d=new Date(s);
 if(lv===0)for(let k=0;k<10;k++){const t=new Date(d.getFullYear()+k,0,1);out.push([t.getTime(),'’'+pad(t.getFullYear()%100),k===0])}
 else if(lv===1)for(let k=0;k<12;k++)out.push([new Date(d.getFullYear(),k,1).getTime(),MON[k],k===0]);
 else if(lv===2){const n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();for(let k=1;k<=n;k++)out.push([new Date(d.getFullYear(),d.getMonth(),k).getTime(),(k===1||k%7===1)&&k<=29?String(k):'',k===1])}
 else for(let k=0;k<7;k++){const t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+k);out.push([t.getTime(),t.toLocaleDateString(undefined,{weekday:'short',day:'numeric'}),k===0])}
 return out;
}
function paint(){
 const top=scroller.scrollTop,vh=scroller.clientHeight;lastPaint=top;
 const kA=Math.floor((top-1.6*vh-PADT)/ROW),kB=Math.floor((top+2.6*vh-PADT)/ROW);
 const rLo=Math.max(0,nRows-1-kB),rHi=Math.min(nRows-1,nRows-1-kA);
 const frag=document.createDocumentFragment(),now=Date.now(),bt=-Infinity;
 const abs=(cls,l,t,w,h,txt)=>{const n=el('div',cls,txt);n.style.left=l+'px';n.style.top=t+'px';if(w!=null)n.style.width=w+'px';if(h!=null)n.style.height=h+'px';frag.append(n);return n};
 for(let r=rLo;r<=rHi;r++){
  const s=rs(r),e=rs(r+1),ly=lineY(r),from=Math.max(s,bt);
  if(from>=e)continue;
  // the line itself: solid for the past, dashed for what hasn't happened yet
  const seg=(ta,tb,cls)=>{if(tb<=ta)return;const xa=xOf(r,ta),xb=xOf(r,tb),n=abs('ln '+cls,Math.min(xa,xb),ly-1,Math.abs(xb-xa),2);n.onclick=ev=>addAt(r,ev.clientX,ev.clientY)};
  seg(from,Math.min(e,Math.max(now,from)),'');
  if(now<e)seg(Math.max(now,from),e,'fu');
  if(r+1<nRows){const right=r%2===0,c=abs('cn '+(right?'r':'l')+(e>now?' fu':''),right?X1:X0-16,lineY(r+1)-1,16,ROW+2)}
  // the title of the stretch, and its ticks
  const tt=abs('rt'+(r%2?' rr':''),r%2?X1-200:X0,ly+25,200,16,rowTitle(r));
  for(const [t,label,major] of ticksOf(r)){
   if(t<from)continue;const x=xOf(r,t);
   abs('tick'+(major?' mj':''),x-.5,ly+2,1,major?8:5);
   if(label){const l=abs('tl',x-30,ly+9,60,14,label)}
  }
  if(now>=s&&now<e){abs('nowdot',xOf(r,now)-7,ly-7,14,14);abs('nowtag',xOf(r,now)-20,ly+25,40,14,'Now')}
 }
 // entries on top of the line; close ones go to a second level, then gather into one marker
 for(let r=rLo;r<=rHi;r++){
  const es=buckets.get(r);if(!es)continue;
  const ly=lineY(r),last=[-1e9,-1e9,-1e9],lastG=[null,null,null],gs=[];
  const mine=es.map(e=>({e,x:xOf(r,e.t)})).sort((p,q)=>p.x-q.x);
  for(const {e,x} of mine){
   let lane=last[0]<=x-MS?0:last[1]<=x-MS?1:last[2]<=x-MS?2:-1,px=x;
   if(lane<0){ // crowded: slide along the line to the nearest free spot
    lane=0;if(last[1]<last[lane])lane=1;if(last[2]<last[lane])lane=2;
    px=last[lane]+MS;
    if(px>Math.min(X1,x+MS*4)){let b=0;if(last[1]>last[b])b=1;if(last[2]>last[b])b=2;lastG[b].items.push(e);continue}
   }
   const g={x:px,r,lane,t:e.t,items:[e]};gs.push(g);last[lane]=px;lastG[lane]=g;
  }
  for(const g of gs){
   const first=g.items[0],many=g.items.length>1,withImg=g.items.find(i=>i.img),col=g.items.find(i=>i.c);
   const top=ly-5-28-g.lane*29;
   const st=el('div','st');st.style.left=g.x+'px';st.style.top=(top+28)+'px';st.style.height=(ly-top-28)+'px';frag.append(st);
   const a=el('button','mk'+(withImg?' ph':' dot'));a.type='button';a.style.left=(g.x-14)+'px';a.style.top=top+'px';
   if(col)a.style.setProperty('--c',COLORS[col.c-1]);
   if(withImg){const i=document.createElement('img');i.alt='';i.draggable=false;i.src=withImg.img;a.append(i)}else a.append(el('i'));
   if(many)a.append(el('span','n',String(g.items.length)));
   a.onclick=()=>tapGroup(g,top);frag.append(a);
  }
 }
 layer.replaceChildren(frag);
}
function render(){
 const cw=scroller.clientWidth,keepT=canvas.clientHeight?tOfXY(cw/2,scroller.scrollTop+scroller.clientHeight/2):0;
 all=read();for(const c of [...sel])if(!all.some(e=>e.c===c))sel.delete(c);list=sel.size?all.filter(e=>sel.has(e.c)):all;build();
 if(keepT)scroller.scrollTop=yOf(keepT)-scroller.clientHeight/2;
 paint();drawChip();if(tab==='sn')drawSince();$('#hint').hidden=!!all.length;
}
let ticking=false;
const maybePaint=()=>{if(Math.abs(scroller.scrollTop-lastPaint)>scroller.clientHeight*.4)paint()};
scroller.addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;maybePaint()})},{passive:true});
setInterval(maybePaint,250);
scroller.addEventListener('touchend',()=>setTimeout(maybePaint,50),{passive:true});
addEventListener('resize',()=>{const cw=scroller.clientWidth;if(cw&&Math.abs(cw-(X1+MX))>1){render()}else paint()});
function toNow(smooth){scroller.scrollTo({top:Math.max(0,yOf(Date.now())-scroller.clientHeight*.4),behavior:smooth?'smooth':'auto'});setTimeout(paint,smooth?450:0)}
$('#now').onclick=()=>toNow(true);

// ---- zoom: pinch or the two buttons; it always settles on one of the four steps
function settle(L,tA,midY){
 if(zooming)return;zooming=true;
 layer.style.transition='opacity .12s ease';layer.style.opacity='0';
 setTimeout(()=>{
  try{layer.style.transition='';layer.style.transform='';layer.style.transformOrigin='';
  lv=L;build();scroller.scrollTop=yOf(tA)-midY;paint()}catch(e){}
  layer.style.transition='opacity .16s ease';layer.style.opacity='1';
  setTimeout(()=>{layer.style.transition='';zooming=false;maybePaint()},180);
 },130);
}
function zoomBy(d,midY,midX){
 const L=Math.max(0,Math.min(LEVELS-1,lv+d));if(L===lv||zooming)return;
 midY=midY??scroller.clientHeight/2;midX=midX??scroller.clientWidth/2;
 settle(L,tOfXY(midX,scroller.scrollTop+midY),midY);
}
$('#zin').onclick=()=>zoomBy(1);$('#zout').onclick=()=>zoomBy(-1);
let pin=null;
const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
scroller.addEventListener('touchstart',e=>{
 if(e.touches.length===2&&!zooming){
  const midY=(e.touches[0].clientY+e.touches[1].clientY)/2,midX=(e.touches[0].clientX+e.touches[1].clientX)/2,yA=scroller.scrollTop+midY;
  pin={d0:dist(e.touches),s:1,yA,midY,midX,tA:tOfXY(midX,yA)};
  scroller.style.overflowY='hidden';layer.style.transformOrigin=midX+'px '+yA+'px';
 }
},{passive:true});
scroller.addEventListener('touchmove',e=>{
 if(!pin||e.touches.length<2)return;
 e.preventDefault();
 pin.s=Math.max(.55,Math.min(1.8,dist(e.touches)/pin.d0));
 layer.style.transform='scale('+pin.s+')';layer.style.opacity=String(1-Math.min(.6,Math.abs(Math.log(pin.s))));
},{passive:false});
function endPin(e){
 if(!pin||e.touches.length>=2)return;
 scroller.style.overflowY='';
 const P=pin;pin=null;let L=lv;if(P.s>1.25)L=lv+1;else if(P.s<.8)L=lv-1;L=Math.max(0,Math.min(LEVELS-1,L));
 if(L===lv){layer.style.transition='transform .15s ease,opacity .15s ease';layer.style.transform='';layer.style.opacity='1';setTimeout(()=>{layer.style.transition='';layer.style.transformOrigin=''},160);return}
 settle(L,P.tA,P.midY);
}
scroller.addEventListener('touchend',endPin,{passive:true});scroller.addEventListener('touchcancel',endPin,{passive:true});
let wheelT=0;
scroller.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const n=Date.now();if(n-wheelT<350)return;wheelT=n;zoomBy(e.deltaY<0?1:-1,e.clientY,e.clientX)},{passive:false});

function addAt(r,x,y){
 const f=Math.max(0,Math.min(1,(r%2===0?x-X0:X1-x)/W)),a=rs(r);
 openPop(null,Math.round(a+f*(rs(r+1)-a)),y);
}
function tapGroup(g,top){
 if(g.items.length===1){openPop(g.items[0].id,null,top+14-scroller.scrollTop);return}
 const midY=top+14-scroller.scrollTop;
 if(lv<LEVELS-1){zoomBy(1,Math.max(80,Math.min(scroller.clientHeight-160,midY)),g.x);return}
 const pk=$('#pick');pk.replaceChildren(...g.items.map(e=>{const b=el('button');b.type='button';b.append(el('small',null,new Date(e.t).toLocaleDateString(undefined,{weekday:'short',day:'numeric'})),document.createTextNode(e.x||'Photo'));b.onclick=()=>{closeAll();openPop(e.id)};return b}));
 pk.style.top=Math.max(70,Math.min(scroller.clientHeight-60-g.items.length*38,midY+30))+'px';
 pk.hidden=false;$('#veil').hidden=false;
}

// ---- photos: cropped square and small, so they fit the synced rows
async function decode(file){
 try{return await createImageBitmap(file,{imageOrientation:'from-image'})}catch{}
 try{return await createImageBitmap(file)}catch{}
 const url=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)});
 return await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});
}
async function squareJpeg(file,big){
 const src=await decode(file),lim=big||SIDE;
 const w=src.width||src.naturalWidth,h=src.height||src.naturalHeight,s=Math.min(w,h),side=Math.min(lim,s);
 const cv=document.createElement('canvas');cv.width=cv.height=side;
 cv.getContext('2d').drawImage(src,(w-s)/2,(h-s)/2,s,s,0,0,side,side);
 return cv.toDataURL('image/jpeg',big?.85:.55);
}
// photos saved before are made smaller too, a few at a time, once
let shrinking=false;const tried=new Set();
async function shrink(){
 if(shrinking||!$('#pop').hidden)return;shrinking=true;
 try{
  const todo=read().filter(e=>e.img&&e.ic>20&&!tried.has(e.id)).slice(0,4);
  for(const e of todo){
   tried.add(e.id);
   const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=e.img});
   if((img.naturalWidth||img.width)<=SIDE)continue;
   const cv=document.createElement('canvas');cv.width=cv.height=SIDE;cv.getContext('2d').drawImage(img,0,0,SIDE,SIDE);
   const p=cv.toDataURL('image/jpeg',.55).split(',')[1],n=Math.ceil(p.length/CH);
   if(n>=e.ic)continue;
   const shared=read().some(o=>o.id!==e.id&&o.pc===e.pc&&o.pv===e.pv);
   commit(()=>{
    const pv=(e.pc===e.id?e.pv:0)+1,now=Date.now();
    for(let i=0;i<n;i++)put(hid(e.id+'|'+pv+'|'+i),{k:'i',c:e.id,v:pv,i,p:p.slice(i*CH,(i+1)*CH)},now);
    put(e.id,{k:'n',t:e.t,x:e.x,pc:e.id,pv,ic:n,c:e.c},e.at);
    if(!shared)for(const r of items){if(r.gone)continue;const v=info(r);if(v&&v.k==='i'&&v.c===e.pc&&v.v===e.pv)put(r.id,{k:'x'},r.at,1)}
   });
  }
 }catch{}
 shrinking=false;
}
setInterval(()=>{if(account||owner)shrink()},4000);

// ---- the small card by the plus button: add or change one entry
function closeAll(){
 $('#pop').hidden=true;$('#pick').hidden=true;$('#veil').hidden=true;
 editing=null;draft=null;clearTimeout(armT);
}
function openPop(id,at,ay){
 closeAll();
 editing=id?read().find(e=>e.id===id):null;if(id&&!editing)return;
 draft={img:undefined};const e=editing;
 $('#x').value=e?.x||'';$('#d').value=dayValue(e?e.t:(at||Date.now()));$('#pop').classList.toggle('up',ay!=null&&ay>scroller.clientHeight*.45);
 setPic(e?.img||'');$('#err').textContent='';
 $('#del').hidden=!e;$('#cp').hidden=!e;$('#del').classList.remove('armed');
 colorSel=e?(e.c||0):4;drawCols();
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
 try{const w=await squareJpeg(f,480);$('#err').textContent='';openEd(w,s=>{draft.img=s;draft.big='';setPic(s)})}catch{$('#err').textContent='Could not read that photo.'}
};
$('#rm').onclick=()=>{draft.img='';draft.big='';setPic('')};
$('#cp').onclick=()=>{
 const e=editing;if(!e)return;
 editing=null;draft={img:e.img||''};
 $('#d').value=dayValue(Date.now());$('#del').hidden=true;$('#cp').hidden=true;
 $('#err').textContent='Copy: pick a date, then save.';
 $('#pop').classList.remove('up');
};
// ---- stickers on a photo, like in WhatsApp
const EMO='❤️ 😂 😍 😎 🥰 😭 🥳 😴 🤔 🔥 ✨ 🎉 💯 👍 👏 🙏 💪 🌈 ☀️ 🌙 ⭐ 🌸 🌴 🌊 🏖️ ⛰️ 🍕 🍺 ☕ 🎂 🎁 💍 🎓 ✈️ 🚗 🏠 🐶 🐱 🎶 📸'.split(' ');
let edDone=null,edSrc='',stk=[],selS=null;
function openEd(src,done){
 edDone=done;edSrc=src;stk=[];selS=null;$('#edimg').src=src;$('#ed').hidden=false;$('#pal').hidden=true;
 $('#pal').replaceChildren(...EMO.map(m=>{const b=el('button',null,m);b.type='button';b.onclick=()=>{const o={m,x:.5,y:.5,s:.3};stk.push(o);selS=o;$('#pal').hidden=true;drawStk()};return b}));
 drawStk();
}
function sizeStk(n,o){n.style.left=o.x*100+'%';n.style.top=o.y*100+'%';n.style.fontSize=o.s*$('#stage').clientWidth+'px'}
function drawStk(){
 const st=$('#stage');
 st.querySelectorAll('.stk').forEach(n=>n.remove());
 for(const o of stk){const n=el('span','stk'+(o===selS?' on':''),o.m);n.o=o;sizeStk(n,o);st.append(n)}
 syncTools();
}
function pickS(o){selS=o;$('#stage').querySelectorAll('.stk').forEach(n=>n.classList.toggle('on',n.o===o));syncTools()}
function syncTools(){$('#edx').hidden=!selS}
// drag with one finger, resize with two (touch), or drag with the mouse
{
 const st=$('#stage');let mode=null,d0=0,s0=1,ox=0,oy=0,node=null;
 const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 const grab=(x,y,target)=>{
  $('#pal').hidden=true;
  const n=target&&target.closest?target.closest('.stk'):null;
  if(!n){pickS(null);mode=null;return}
  node=n;pickS(n.o);const r=st.getBoundingClientRect();ox=x-(r.left+n.o.x*r.width);oy=y-(r.top+n.o.y*r.height);mode='drag';
 };
 const move=(x,y)=>{
  if(mode!=='drag'||!node)return;const r=st.getBoundingClientRect(),o=node.o;
  o.x=Math.max(0,Math.min(1,(x-ox-r.left)/r.width));o.y=Math.max(0,Math.min(1,(y-oy-r.top)/r.height));sizeStk(node,o);
 };
 st.addEventListener('touchstart',e=>{
  e.preventDefault();
  if(e.touches.length>=2&&selS){mode='pinch';d0=dist(e.touches);s0=selS.s;return}
  if(e.touches.length===1)grab(e.touches[0].clientX,e.touches[0].clientY,e.target);
 },{passive:false});
 st.addEventListener('touchmove',e=>{
  e.preventDefault();
  if(mode==='pinch'&&e.touches.length>=2&&selS&&node){selS.s=Math.max(.08,Math.min(1.2,s0*dist(e.touches)/d0));sizeStk(node,selS)}
  else if(e.touches.length===1)move(e.touches[0].clientX,e.touches[0].clientY);
 },{passive:false});
 st.addEventListener('touchend',e=>{e.preventDefault();if(!e.touches.length)mode=null;else if(e.touches.length===1&&mode==='pinch'){mode='drag';const r=st.getBoundingClientRect(),o=node.o,t=e.touches[0];ox=t.clientX-(r.left+o.x*r.width);oy=t.clientY-(r.top+o.y*r.height)}},{passive:false});
 st.addEventListener('touchcancel',()=>{mode=null});
 st.addEventListener('mousedown',e=>{e.preventDefault();grab(e.clientX,e.clientY,e.target)});
 addEventListener('mousemove',e=>{if(mode==='drag')move(e.clientX,e.clientY)});
 addEventListener('mouseup',()=>{if(mode==='drag')mode=null});
}
$('#edo').onclick=()=>{$('#pal').hidden=!$('#pal').hidden};
$('#edx').onclick=()=>{if(selS){stk=stk.filter(o=>o!==selS);selS=null;drawStk()}};
$('#edc').onclick=()=>{$('#ed').hidden=true;edDone=null};
$('#edk').onclick=async()=>{
 try{
  const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=edSrc});
  const cv=document.createElement('canvas');cv.width=cv.height=SIDE;const c=cv.getContext('2d');
  c.drawImage(img,0,0,SIDE,SIDE);c.textAlign='center';c.textBaseline='middle';
  for(const o of stk){c.font=Math.round(o.s*SIDE)+'px serif';c.fillText(o.m,o.x*SIDE,o.y*SIDE)}
  const f=edDone;$('#ed').hidden=true;edDone=null;if(f)f(cv.toDataURL('image/jpeg',.6));
 }catch{$('#err').textContent='Could not use that photo.'}
};
$('#cancel').onclick=closeAll;$('#veil').onclick=closeAll;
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
 if(ok){const tt=t;closeAll();const y=yOf(tt),top=scroller.scrollTop;if(y<top+40||y>top+scroller.clientHeight-120)scroller.scrollTo({top:Math.max(0,y-scroller.clientHeight*.4),behavior:'smooth'})}else $('#err').textContent=storeFull?'Not enough space on this device. Remove an old photo and try again.':'Could not save. Try again.';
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
 const now=Date.now(),box=$('#since'),y=box.scrollTop;
 const mine=all.filter(e=>e.c&&e.t<=now&&(!sel.size||sel.has(e.c)));
 if(!mine.length){box.replaceChildren(el('p','none','Color an entry and it shows up here.'));return}
 const g=el('div','sg');
 for(const e of mine){
  const t=el('button','tile'+(e.img?' ph':''));t.type='button';t.style.setProperty('--c',COLORS[e.c-1]);
  if(e.img){const i=document.createElement('img');i.alt='';i.draggable=false;i.src=e.img;t.append(i);t.append(el('span','cd'))}
  else if(e.x)t.append(el('span','tt',e.x));
  t.append(el('span','ag',gapText(now-e.t)));
  t.onclick=()=>openPop(e.id);g.append(t);
 }
 box.replaceChildren(g);box.scrollTop=y;
}
function setTab(t){
 tab=t;$('#tl').classList.toggle('on',t==='tl');$('#sn').classList.toggle('on',t==='sn');
 $('#since').hidden=t!=='sn';$('#sadd').hidden=t!=='sn';$('#now').style.display=$('#zoom').style.display=t==='sn'?'none':'';$('#scroll').style.visibility=t==='sn'?'hidden':'';
 if(t==='sn'){closeAll();drawSince()}
 drawChip();
}
function drawChip(){
 const b=$('#chipf'),used=[...new Set(all.filter(e=>e.c).map(e=>e.c))].sort();
 b.hidden=!used.length;if(b.hidden)return;
 const mk=c=>{const n=el('button','sc'+((c?sel.has(c):!sel.size)?' on':''));n.type='button';
  if(c){n.style.setProperty('--c',COLORS[c-1]);n.append(el('i'))}else n.textContent='All';
  n.onclick=()=>{if(!c)sel.clear();else if(sel.has(c))sel.delete(c);else sel.add(c);render()};return n};
 b.replaceChildren(...[0,...used].map(mk));
}
$('#tl').onclick=()=>setTab('tl');$('#sn').onclick=()=>setTab('sn');
setInterval(()=>{if(tab==='sn'&&$('#pop').hidden)drawSince()},60000);
$('#sadd').onclick=()=>openPop(null,Date.now(),null);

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
   items=nx;const moved=migrate();keep();if((changed||moved)&&$('#pop').hidden&&!zooming)render();note('');
   more=items.some(i=>i.dirty);
  }
 }catch{if(owner===cur)note('Saved on this device. Not synced yet.')}
 busy=false;if(owner!==cur)sync();
}
function session(user){
 account=user;owner=user?.uid||'device';closeAll();
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 if(migrate())keep();
 note('');lv=1;sel.clear();all=read();list=all;build();toNow(false);paint();drawChip();$('#hint').hidden=!!all.length;
 sync();
}
list=[];build();toNow(false);paint();watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
