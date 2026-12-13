import {watchAccount} from '/shared.js';
const $=s=>document.querySelector(s);
const section=new URLSearchParams(location.search).get('input')||'';
let owner=null,account=null,items=[],busy=false,editing=null,draft=null,armT=0,colorSel=0,tab='sn',all=[];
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
let lv=4,list=[],minT=0,maxT=0,H=0,lastPaint=-1e9,zooming=false,r0=new Date(),nRows=1,buckets=new Map(),X0=34,X1=356,W=322;
let ROW=134,SZ=28,MS=32,OFF=0;const PADT=64,PADB=170,MX=34,LEVELS=5,SIZES=[28,34,44,60,76];
const pad=n=>String(n).padStart(2,'0');
const dayValue=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const fullDate=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n};
const AVG=[3652.5*D,365.25*D,30.44*D,7*D,D];
function floorUnit(t){const d=new Date(t);
 if(lv===0)return new Date(Math.floor(d.getFullYear()/10)*10,0,1);
 if(lv===1)return new Date(d.getFullYear(),0,1);
 if(lv===2)return new Date(d.getFullYear(),d.getMonth(),1);
 if(lv===4)return new Date(d.getFullYear(),d.getMonth(),d.getDate());
 return new Date(d.getFullYear(),d.getMonth(),d.getDate()-d.getDay());
}
function stepUnit(d,k){
 if(lv===0)return new Date(d.getFullYear()+10*k,0,1);
 if(lv===1)return new Date(d.getFullYear()+k,0,1);
 if(lv===2)return new Date(d.getFullYear(),d.getMonth()+k,1);
 if(lv===4)return new Date(d.getFullYear(),d.getMonth(),d.getDate()+k);
 return new Date(d.getFullYear(),d.getMonth(),d.getDate()+7*k);
}
const rs=r=>stepUnit(r0,r).getTime();
function rowOf(t){let g=Math.max(0,Math.floor((t-r0.getTime())/AVG[lv]));while(g>0&&t<rs(g))g--;while(t>=rs(g+1))g++;return g}
const rowTop=r=>PADT+(nRows-1-r)*ROW;
const lineY=r=>rowTop(r)+ROW-42-OFF;
const xOf=(r,t)=>{const a=rs(r),f=Math.max(0,Math.min(1,(t-a)/(rs(r+1)-a)));return r%2===0?X0+f*W:X1-f*W};
const yOf=t=>rowTop(rowOf(t))+ROW/2;
function tOfXY(x,y){
 const r=Math.max(0,Math.min(nRows-1,nRows-1-Math.floor((y-PADT)/ROW))),f=Math.max(0,Math.min(1,(r%2===0?x-X0:X1-x)/W)),a=rs(r);
 return a+f*(rs(r+1)-a);
}
function bounds(){
 let lo=new Date(1800,0,1).getTime(),hi=new Date(2301,0,1).getTime();
 for(const e of all){if(e.t<lo)lo=new Date(new Date(e.t).getFullYear()-5,0,1).getTime();if(e.t>=hi)hi=new Date(new Date(e.t).getFullYear()+6,0,1).getTime()}
 if(lv===4){ // days: only around your entries and today, so the page stays a sane height
  const ts=[Date.now(),...all.map(e=>e.t)];lo=new Date(new Date(Math.min(...ts)).getFullYear()-1,0,1).getTime();hi=new Date(new Date(Math.max(...ts)).getFullYear()+3,0,1).getTime();
 }
 minT=lo;maxT=hi;
}
function build(){
 const cw=scroller.clientWidth||390;X0=MX;X1=cw-MX;W=X1-X0;
 SZ=SIZES[lv];MS=SZ+4;OFF=Math.max(0,Math.round(SZ/2-4));ROW=Math.max(134,Math.ceil(2.5*SZ+66))+OFF;layer.style.setProperty('--sz',SZ+'px');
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
 if(lv===4)return d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return d.getDate()+(d.getMonth()!==e.getMonth()?' '+MON[d.getMonth()]:'')+' – '+e.getDate()+' '+MON[e.getMonth()]+(d.getFullYear()!==e.getFullYear()?' '+e.getFullYear():'');
}
function ticksOf(r){
 const s=rs(r),out=[],d=new Date(s);
 if(lv===0)for(let k=0;k<10;k++){const t=new Date(d.getFullYear()+k,0,1);out.push([t.getTime(),'’'+pad(t.getFullYear()%100),k===0])}
 else if(lv===1)for(let k=0;k<12;k++)out.push([new Date(d.getFullYear(),k,1).getTime(),MON[k],k===0]);
 else if(lv===2){const n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();for(let k=1;k<=n;k++)out.push([new Date(d.getFullYear(),d.getMonth(),k).getTime(),(k===1||k%7===1)&&k<=29?String(k):'',k===1])}
 else if(lv===4)for(let k=0;k<24;k+=3){const t=new Date(d.getFullYear(),d.getMonth(),d.getDate(),k);out.push([t.getTime(),k%6===0?pad(k)+':00':'',k===0])}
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
  const tt=abs('rt'+(r%2?' rr':''),r%2?X1-200:X0,ly+25+OFF,200,16,rowTitle(r));
  for(const [t,label,major] of ticksOf(r)){
   if(t<from)continue;const x=xOf(r,t);
   abs('tick'+(major?' mj':''),x-.5,ly+2,1,major?8:5);
   if(label){const l=abs('tl',x-30,ly+9+OFF,60,14,label)}
  }
  if(now>=s&&now<e){abs('nowdot',xOf(r,now)-7,ly-7,14,14);abs('nowtag',xOf(r,now)-20,ly+25+OFF,40,14,'Now')}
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
   px=Math.max(SZ/2+4,Math.min(X0+X1-SZ/2-4,px));const g={x:px,r,lane,t:e.t,items:[e]};gs.push(g);last[lane]=px;lastG[lane]=g;
  }
  for(const g of gs){
   const first=g.items[0],many=g.items.length>1,withImg=g.items.find(i=>i.img),col=g.items.find(i=>i.c);
   const top=Math.round(ly-SZ/2)-g.lane*(SZ+6);
   const st=el('div','st');st.style.left=g.x+'px';st.style.top=(top+SZ)+'px';st.style.height=Math.max(0,ly-top-SZ)+'px';frag.append(st);
   const a=el('button','mk'+(withImg?' ph':' dot'));a.type='button';a.style.left=(g.x-SZ/2)+'px';a.style.top=top+'px';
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
 paint();drawChip();if(tab==='sn')drawSince();drawStatus();$('#hint').hidden=!!all.length;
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
 if(g.items.length===1){openPop(g.items[0].id,null,top+SZ/2-scroller.scrollTop);return}
 const midY=top+SZ/2-scroller.scrollTop;
 if(lv<LEVELS-1){zoomBy(1,Math.max(80,Math.min(scroller.clientHeight-160,midY)),g.x);return}
 const pk=$('#pick');pk.replaceChildren(...g.items.map(e=>{const b=el('button');b.type='button';b.append(el('small',null,lv===4?new Date(e.t).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):new Date(e.t).toLocaleDateString(undefined,{weekday:'short',day:'numeric'})),document.createTextNode(e.x||'Photo'));b.onclick=()=>{closeAll();openPop(e.id)};return b}));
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
let whenT=Date.now(),whenDirty=false;
function openPop(id,at,ay){
 closeAll();
 editing=id?read().find(e=>e.id===id):null;if(id&&!editing)return;
 draft={img:undefined};const e=editing;
 $('#x').value=e?.x||'';whenT=e?e.t:(at||Date.now());whenDirty=!e&&!!at;$('#ago').textContent=e?elapsedText(Date.now()-e.t)+(Date.now()-e.t<6e4?'':' ago'):'';$('#pop').classList.toggle('up',ay!=null&&ay>scroller.clientHeight*.45);
 setPic(e?.img||'');$('#err').textContent='';
 $('#del').hidden=!e;$('#del').classList.remove('armed');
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
$('#file').onchange=async()=>{
 const f=$('#file').files[0];if(!f)return;
 try{const s=await squareJpeg(f);draft.img=s;setPic(s);$('#err').textContent='';$('#file').value='';$('#pop').requestSubmit()}catch{$('#err').textContent='Could not read that photo.'}
};
$('#rm').onclick=()=>{draft.img='';setPic('')};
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
 const now=Date.now();let t=e?e.t:now;if(whenDirty)t=whenT;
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
 if(ok){const tt=t;closeAll();if(!e&&tab==='sn')$('#since').scrollTo({top:0,behavior:'smooth'});const y=yOf(tt),top=scroller.scrollTop;if(y<top+40||y>top+scroller.clientHeight-120)scroller.scrollTo({top:Math.max(0,y-scroller.clientHeight*.4),behavior:'smooth'})}else $('#err').textContent=storeFull?'Not enough space on this device. Remove an old photo and try again.':'Could not save. Try again.';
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
// ---- the boundary: a month arc and a decade arc share one ring; the + and - buttons set how long ago
const NS='http://www.w3.org/2000/svg',DD=86400000,MONTH=30.44*DD,DECADE=3652.5*DD,MAXMS=80*365.25*DD;
function elapsedText(ms){
 if(ms<6e4)return 'Just now';
 const mi=Math.floor(ms/6e4),h=Math.floor(ms/36e5),d=ms/DD;
 const u=(n,w)=>n+' '+w+(n===1?'':'s');
 if(d<1){const mm=mi-h*60;return h?u(h,'hour')+(mm?', '+u(mm,'minute'):''):u(mm,'minute')}
 if(d<MONTH/DD){const dd=Math.floor(d),hh=Math.floor((d-dd)*24);return u(dd,'day')+(hh?', '+u(hh,'hour'):'')}
 if(d<365.25){const mo=Math.floor(d/30.44),dd=Math.floor(d-mo*30.44);return u(mo,'month')+(dd?', '+u(dd,'day'):'')}
 const y=Math.floor(d/365.25),mo=Math.floor((d-y*365.25)/30.44);return u(y,'year')+(mo?', '+u(mo,'month'):'');
}
function ringSVG(ms){
 const sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','0 0 100 100');sv.setAttribute('class','rings');
 const d=3,r=Math.max(2,12-d/2),x1=100-d,y1=100-d,pd='M50,'+d+' H'+(x1-r)+' A'+r+','+r+' 0 0 1 '+x1+','+(d+r)+' V'+(y1-r)+' A'+r+','+r+' 0 0 1 '+(x1-r)+','+y1+' H'+(d+r)+' A'+r+','+r+' 0 0 1 '+d+','+(y1-r)+' V'+(d+r)+' A'+r+','+r+' 0 0 1 '+(d+r)+','+d+' Z';
 const mk=cls=>{const q=document.createElementNS(NS,'path');q.setAttribute('d',pd);q.setAttribute('pathLength','100');q.setAttribute('class',cls);sv.append(q);return q};
 mk('tr');const dec=mk('dec'),mon=mk('mon');
 sv.set=ms=>{dec.setAttribute('stroke-dasharray',(Math.min(1,ms/DECADE)*100).toFixed(2)+' 300');mon.setAttribute('stroke-dasharray',(Math.min(1,ms/MONTH)*100).toFixed(2)+' 300')};
 sv.set(ms);return sv;
}
let ringBusy=false,seq=[],drag=null; // seq: the entries in the grid, oldest first
function deleteEntry(e){commit(()=>{for(const r of items){if(r.gone)continue;const v=info(r);if(r.id===e.id||(v&&v.k==='i'&&v.c===e.id))put(r.id,{k:'x'},r.at,1)}})}
// the tiles sit along a slalom path (their centres, in time order); a dragged tile glides along it and its date follows
function pathCenters(){return [...document.querySelectorAll('#since .tile:not(.ghost)')].map(t=>{const r=t.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})}
function projectOnPath(P,x,y){
 const n=P.length,pts=P.slice();
 if(n>=2){pts.unshift([2*P[0][0]-P[1][0],2*P[0][1]-P[1][1]]);pts.push([2*P[n-1][0]-P[n-2][0],2*P[n-1][1]-P[n-2][1]])}
 else{pts.unshift([P[0][0]-110,P[0][1]]);pts.push([P[0][0]+110,P[0][1]])}
 let best=null;
 for(let k=0;k<pts.length-1;k++){
  const A=pts[k],B=pts[k+1],dx=B[0]-A[0],dy=B[1]-A[1],l2=dx*dx+dy*dy||1;
  const s=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/l2)),px=A[0]+s*dx,py=A[1]+s*dy,d=Math.hypot(x-px,y-py);
  if(!best||d<best.d)best={d,u:k-1+s,x:px,y:py};
 }
 return best;
}
function glideTime(id,u){
 const n=seq.length,i0=seq.findIndex(x=>x.id===id),now=Date.now(),pts=[];
 seq.forEach((x,i)=>{if(i!==i0)pts.push([i,x.t])});
 if(!pts.length)return now;
 if(u<=pts[0][0])return Math.min(now,Math.round(pts[0][1]-(pts[0][0]-u)*7*DD));
 for(let m=0;m<pts.length-1;m++)if(u<=pts[m+1][0]){const [ua,ta]=pts[m],[ub,tb]=pts[m+1];return Math.round(ta+(tb-ta)*(u-ua)/(ub-ua))}
 const [lu,lt]=pts[pts.length-1];
 return Math.min(now,Math.round(lt+(now-lt)*Math.min(1,(u-lu)/Math.max(.5,n-lu))));
}
function startDrag(t,e,ev){
 const box=$('#since'),gh=t.cloneNode(true);gh.classList.add('ghost');
 const r=t.getBoundingClientRect();gh.style.width=r.width+'px';gh.style.height=r.height+'px';document.body.append(gh);
 const lab=el('span','glide');gh.append(lab);
 drag={e,gh,y:ev.clientY,timer:0,t:e.t};t.classList.add('lift');ringBusy=true;
 const move=m=>{
  drag.y=m.clientY;
  const P=pathCenters(),b=projectOnPath(P,m.clientX,m.clientY);
  gh.style.left=b.x+'px';gh.style.top=b.y+'px';
  drag.t=glideTime(e.id,b.u);lab.textContent=elapsedText(Date.now()-drag.t);
 };
 move(ev);
 drag.timer=setInterval(()=>{const h=innerHeight;if(drag.y<110)box.scrollTop-=14;else if(drag.y>h-90)box.scrollTop+=14},30);
 const fin=m=>{
  removeEventListener('pointermove',move);removeEventListener('pointerup',fin);removeEventListener('pointercancel',fin);
  clearInterval(drag.timer);gh.remove();t.classList.remove('lift');ringBusy=false;
  const t2=drag.t;drag=null;
  if(m.type==='pointercancel'||Math.abs(t2-e.t)<6e4){drawSince();return}
  commit(()=>put(e.id,{k:'n',t:t2,x:e.x||'',pc:e.pc||'',pv:e.pv||0,ic:e.ic||0,c:e.c},e.at));
 };
 addEventListener('pointermove',move);addEventListener('pointerup',fin);addEventListener('pointercancel',fin);
}
function attachRing(t,e){
 t.append(ringSVG(Math.max(0,Date.now()-e.t)));
 t.addEventListener('contextmenu',ev=>ev.preventDefault());
 let x0=0,y0=0,moved=false,dragging=false;
 t.addEventListener('pointerdown',ev=>{x0=ev.clientX;y0=ev.clientY;moved=false;dragging=false});
 t.addEventListener('pointermove',ev=>{
  const dx=ev.clientX-x0,dy=ev.clientY-y0;
  if(Math.hypot(dx,dy)>9)moved=true;
  if(!dragging&&!drag&&ev.buttons!==0&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){dragging=true;try{t.setPointerCapture(ev.pointerId)}catch{};startDrag(t,e,ev)}
 });
 t.addEventListener('pointerup',()=>{if(!moved&&!dragging)openPop(e.id)});
}
function drawSince(){
 const now=Date.now(),box=$('#since'),y=box.scrollTop;
 const mine=all.filter(e=>e.c&&e.t<=now&&(!sel.size||sel.has(e.c))).sort((p,q)=>p.t-q.t);
 seq=mine;
 if(!mine.length){box.replaceChildren(el('p','none','Color an entry and it shows up here.'));return}
 const g=el('div','sg'),rows=Math.ceil(mine.length/3);
 const pos=i=>{const r=Math.floor(i/3),k=i%3;return [rows-1-r,r%2===0?k:2-k]}; // newest rows on top, oldest at the bottom
 g.style.gridTemplateRows=Array.from({length:2*rows-1},(_,i)=>i%2?'14px':'auto').join(' ');
 mine.forEach((e,i)=>{
  const [r,c]=pos(i);
  const t=el('button','tile'+(e.img?' ph':''));t.type='button';t.style.setProperty('--c',COLORS[e.c-1]);
  t.style.gridRow=1+2*r;t.style.gridColumn=1+2*c;
  if(e.img){const im=document.createElement('img');im.alt='';im.draggable=false;im.src=e.img;t.append(im);t.append(el('span','cd'))}
  else if(e.x){const tt=el('span','tt',e.x);tt.style.fontSize=(e.x.length<=18?15:e.x.length<=40?13:e.x.length<=80?11.5:10.5)+'px';t.append(tt)}
  attachRing(t,e);g.append(t);
  if(i<mine.length-1){
   const [r2,c2]=pos(i+1),h=r2===r,b=el('span','gl '+(h?'h':'v'));
   if(h){b.style.gridRow=1+2*r;b.style.gridColumn=2+2*Math.min(c,c2)}else{b.style.gridRow=2+2*r2;b.style.gridColumn=1+2*c}
   b.append(el('i'));g.append(b);
  }
 });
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
setInterval(()=>{if(tab==='sn'&&$('#pop').hidden&&!ringBusy)drawSince()},60000);
$('#sadd').onclick=()=>openPop(null,null,null);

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
 try{if(user)localStorage.setItem('lookinwards-memor-last',owner)}catch{}
 try{items=JSON.parse(localStorage.getItem(key()))||[]}catch{items=[]}
 if(migrate())keep();
 note('');lv=LEVELS-1;sel.clear();all=read();list=all;build();toNow(false);paint();drawChip();$('#hint').hidden=!!all.length;
 sync();
}

// ---- status now: photos in a small sideways grid, text notes below
document.body.classList.add('stm');
const SPH=7; // color value that marks a status photo
let shEdit=null,pvId=null,shKey='emotions';
const SECS=[['emotions','Emotions'],['animal','Animal'],['sleep','Sleep'],['food','Food'],['water','Water'],['health','Health']];
const phSec=e=>e.c===SPH?0:e.c-10;
function noteRows(){const o=[];for(const r of items){if(r.gone)continue;const v=info(r);if(v&&v.k==='b'&&(v.s==='note'||SECS.some(s=>s[0]===v.s)))o.push({id:r.id,s:v.s==='note'?'emotions':v.s,t:v.t,x:v.x||'',at:r.at})}return o.sort((a,b)=>b.t-a.t)}
const TILE=20; // color value that marks a day tile
const dnum=(y,m,d)=>Math.round(Date.UTC(y,m-1,d)/D);
const todayDay=()=>{const d=new Date();return dnum(d.getFullYear(),d.getMonth()+1,d.getDate())};
const fmt=n=>n.toLocaleString('en-US');
const ANCHOR=hid('anchor');
function anchor(){const r=items.find(r=>r.id===ANCHOR&&!r.gone),v=r&&info(r);return v&&v.k==='b'&&v.s==='anchor'?v:null}
const dayNow=()=>{const a=anchor();return a?a.d+(todayDay()-a.on):null};
function setAnchor(n){commit(()=>{const row=items.find(r=>r.id===ANCHOR);put(ANCHOR,{k:'b',s:'anchor',d:n,on:todayDay(),t:Date.now()},row?.at)})}
let zoomAnim=false,stSave=null,stEdit=null,stDraft=null,statusDay='',nbUntil=0,nbT=0;
const ICON={cam:'<path d="M4 8h3l1.500-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.200"/>',ok:'<path d="m5.500 12.500 4.200 4.200L19 7.500"/>',bin:'<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M6 12h12"/>'};
const svgI=n=>{const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICON[n];return s};
// press and hold: one step at once, then it repeats and speeds up the longer it is held
function holdBtn(b,step,done){
 let t0=0,tm=0,on=false;
 const tick=()=>{const s=(Date.now()-t0)/1000,m=s<1?1:s<2.5?10:s<4.5?100:1000;step(m);tm=setTimeout(tick,s<1?110:70)};
 const stop=()=>{if(!on)return;on=false;clearTimeout(tm);done&&done()};
 b.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation();on=true;t0=Date.now();try{b.setPointerCapture(ev.pointerId)}catch{}step(1);tm=setTimeout(tick,420)});
 ['pointerup','pointercancel','lostpointercapture'].forEach(n=>b.addEventListener(n,stop));
 b.addEventListener('contextmenu',ev=>ev.preventDefault());
 b.addEventListener('click',ev=>ev.stopPropagation());
}
const rb=(icon,cls,label)=>{const b=el('button',cls);b.type='button';b.setAttribute('aria-label',label);b.append(svgI(icon));return b};
const clampDay=n=>Math.max(0,Math.min(60000,n));
function dayNow0(){return dayNow()??0}
function setAnchor0(n){setAnchor(clampDay(n))}
function tileRows(){return read().filter(e=>e.c===TILE).sort((a,b)=>b.t-a.t||b.at-a.at)}
function saveTile(e,day,x,img){
 const id=e?.id||crypto.randomUUID(),now=Date.now();
 return commit(()=>{
  let pc=e?.pc||'',pv=e?.pv||0,ic=e?.ic||0;
  if(img!==undefined){
   if(e&&e.pc===id)for(const r of items){const v=info(r);if(v&&v.k==='i'&&v.c===id&&!r.gone)put(r.id,{k:'x'},r.at,1)}
   if(img){const p=img.split(',')[1],n=Math.ceil(p.length/CH);pc=id;pv=(e&&e.pc===id?e.pv:0)+1;ic=n;for(let i=0;i<n;i++)put(hid(id+'|'+pv+'|'+i),{k:'i',c:id,v:pv,i,p:p.slice(i*CH,(i+1)*CH)},now)}
   else{pc='';pv=0;ic=0}
  }
  put(id,{k:'n',t:day,x,pc,pv,ic,c:TILE},e?.at);
 });
}
const ZL=[1,2,3,5],FM={1:1.6,2:1,3:.66,5:.42};let zi=1;
try{const z=parseInt(localStorage.getItem('lookinwards-memor-zoom'),10);if(z>=0&&z<ZL.length)zi=z}catch{}
const fs=(n,m)=>Math.round((n>70?15:n>35?18:n>14?22:27)*(m||FM[ZL[zi]]))+'px';
function editTile(e){
 let day=e?e.t:dayNow0();stDraft={img:undefined};
 const t=el('div','tl2 editing');
 const im=el('img');im.alt='';if(e?.img)im.src=e.img;
 const has=()=>stDraft.img!==undefined?!!stDraft.img:!!e?.img;
 const tx=el('textarea','tx');tx.rows=1;tx.maxLength=140;tx.placeholder='Text';tx.value=e?.x||'';tx.dir='auto';
 const fit=()=>{tx.style.fontSize=fs(tx.value.length,ZL[zi]===5?1.1:null);tx.style.height='auto';tx.style.height=Math.min(tx.scrollHeight,130)+'px'};
 tx.oninput=fit;
 const show=()=>{im.hidden=!has();tx.hidden=has();t.classList.toggle('ph',has());if(!has())fit()};
 const tb=el('div','tb'),cam=el('label','cb');cam.setAttribute('aria-label','Photo');cam.append(svgI('cam'));
 const f=el('input');f.type='file';f.accept='image/*';
 f.onchange=async()=>{const file=f.files[0];if(!file)return;try{stDraft.img=await squareJpeg(file);im.src=stDraft.img;f.value='';show()}catch{note('Could not read that photo.')}};
 cam.append(f);tb.append(cam);
 if(e){const d=rb('bin','cb','Delete');d.onclick=()=>{if(!d.classList.contains('armed')){d.classList.add('armed');setTimeout(()=>d.classList.remove('armed'),2500);return}stEdit=null;deleteEntry(e)};tb.append(d)}
 const ok=rb('ok','cb ok','Save');
 ok.onclick=()=>{
  const x=tx.value.trim().slice(0,140);
  if(!x&&!has()){stEdit=null;paintStatus();return}
  const keep=e;stEdit=null;
  if(!saveTile(keep,day,x,stDraft.img)){note(storeFull?'Not enough space on this device. Remove an old photo and try again.':'Could not save. Try again.');stEdit=keep||'new';paintStatus()}
 };
 tb.append(ok);stSave=ok.onclick;
 const ds=el('div','dsel'),num=el('span',null,fmt(day));
 const mn=rb('minus','ds','Minus'),pl=rb('plus','ds','Plus');
 holdBtn(mn,m=>{day=clampDay(day-m);num.textContent=fmt(day)});holdBtn(pl,m=>{day=clampDay(day+m);num.textContent=fmt(day)});
 ds.append(mn,num,pl);
 t.append(im,tx,tb,ds);show();
 setTimeout(()=>{fit();if(!has())try{tx.focus({preventScroll:true})}catch{}},30);
 return t;
}
// ---- flood: a calendar, one number from 1 to 10 for each day
const flKey=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const flToday=()=>{const t=new Date();return flKey(t.getFullYear(),t.getMonth(),t.getDate())};
let flY=new Date().getFullYear(),flM=new Date().getMonth(),flSel=flToday();
function flMap(){const m={};for(const r of items){if(r.gone)continue;const v=info(r);if(v&&v.k==='b'&&v.s==='fl'&&v.v>=1)m[v.d]=v.v}return m}
function setFl(d,v){const id=hid('fl|'+d),row=items.find(r=>r.id===id);commit(()=>{if(v<1){if(row&&!row.gone)put(id,{k:'x'},row.at,1)}else put(id,{k:'b',s:'fl',d,v,t:Date.now()},row?.at)})}
const FSN=[['hunger','רעב'],['full','שבע'],['thirst','צמא'],['tired','עייפות'],['alone','רצון לבלות לבד']];
function fsMap(){const m={};for(const r of items){if(r.gone)continue;const v=info(r);if(v&&v.k==='b'&&v.s==='fs'&&v.v>=1)m[v.q+'|'+v.d]=v.v}return m}
function setFs(q,d,v){const id=hid('fs|'+q+'|'+d),row=items.find(r=>r.id===id);commit(()=>{if(v<1){if(row&&!row.gone)put(id,{k:'x'},row.at,1)}else put(id,{k:'b',s:'fs',q,d,v,t:Date.now()},row?.at)})}
function flMove(n,dir){const d=new Date(flY,flM+n,1);flY=d.getFullYear();flM=d.getMonth();paintFlood(dir)}
function paintFlood(dir){
 const box=$('#sc');if(!box)return;statusDay=flToday();
 const M=flMap(),first=new Date(flY,flM,1),days=new Date(flY,flM+1,0).getDate(),today=flToday();
 const wrap=el('div','fl');
 const FS=fsMap(),sb=el('div','fs');
 for(const [q,lab] of FSN){const v=FS[q+'|'+flSel]||0,c=el('div','fq'+(q==='alone'?' wide':''));const mn=rb('minus','fb','-'),pl=rb('plus','fb','+');mn.onclick=()=>setFs(q,flSel,v-1);pl.onclick=()=>setFs(q,flSel,Math.min(10,v+1));c.append(el('small',null,lab),el('b',null,v?String(v):'–'),(()=>{const r=el('div','fz');r.append(mn,pl);return r})());sb.append(c)}
 wrap.append(sb);
 const hd=el('div','fh'),pv=rb('minus','fa','Previous month'),nx=rb('plus','fa','Next month');
 pv.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';nx.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
 pv.onclick=()=>flMove(-1,'r');nx.onclick=()=>flMove(1,'l');
 const mt=el('button','fm',first.toLocaleDateString(undefined,{month:'long',year:'numeric'}));mt.type='button';
 mt.onclick=()=>{const n=new Date();flY=n.getFullYear();flM=n.getMonth();flSel=flToday();paintFlood()};
 hd.append(pv,mt,nx);wrap.append(hd);
 const wk=el('div','fw');for(let i=0;i<7;i++)wk.append(el('span',null,new Date(2023,0,1+i).toLocaleDateString(undefined,{weekday:'narrow'})));wrap.append(wk);
 const g=el('div','fg'+(dir?' s'+dir:''));
 for(let i=0;i<first.getDay();i++)g.append(el('i','fe'));
 for(let d=1;d<=days;d++){
  const k=flKey(flY,flM,d),v=M[k],b=el('button','fc'+(k===flSel?' sel':'')+(k===today?' td':'')+(k>today?' fu':''));b.type='button';
  if(v)b.style.setProperty('--w',(v/10*100).toFixed(0)+'%');if(v)b.classList.add('has');
  b.append(el('small',null,String(d)),el('b',null,v?String(v):''));
  b.onclick=()=>{flSel=k;paintFlood()};g.append(b);
 }
 wrap.append(g);
 // the selected day: minus and plus
 const cur=M[flSel]||0,[sy,sm,sd]=flSel.split('-').map(Number);
 const pn=el('div','fp');
 pn.append(el('small',null,new Date(sy,sm-1,sd).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})));
 const row=el('div','fr'),mn=rb('minus','nbb','Minus'),pl=rb('plus','nbb','Plus'),big=el('span','big',cur?String(cur):'–');
 mn.onclick=()=>setFl(flSel,cur-1);pl.onclick=()=>setFl(flSel,Math.min(10,cur+1));
 row.append(mn,big,pl);pn.append(row);wrap.append(pn);
 box.replaceChildren(wrap);
}
{
 const st=$('#st');let x0=0,y0=0,on=false;
 st.addEventListener('touchstart',e=>{on=e.touches.length===1;if(on){x0=e.touches[0].clientX;y0=e.touches[0].clientY}},{passive:true});
 st.addEventListener('touchend',e=>{if(!on)return;on=false;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)){if(dx<0)flMove(1,'l');else flMove(-1,'r')}},{passive:true});
}
function drawStatus(){paintFlood()}
function paintStatus(){
 const box=$('#sc');if(!box)return;
 statusDay=String(todayDay());const ys=box.scrollTop,cur=dayNow(),out=[];
 // the number at the top: minus and plus, hold to run
 const top=el('div','nb'),num=el('span','big',fmt(cur??0)),mn=rb('minus','nbb','Minus'),pl=rb('plus','nbb','Plus');
 let v=cur??0;
 const bump=m=>{v=clampDay(v+m);num.textContent=fmt(v)};
 holdBtn(mn,m=>bump(-m),()=>setAnchor0(v));holdBtn(pl,m=>bump(m),()=>setAnchor0(v));
 top.append(mn,num,pl);
 // plus and minus stay hidden; double tap or long press on the number shows them for a few seconds
 let lp=0,lastUp=0;
 const showBtns=()=>{nbUntil=Date.now()+4500;top.classList.add('edit');clearTimeout(nbT);nbT=setTimeout(()=>document.querySelector('.nb')?.classList.remove('edit'),4500)};
 if(Date.now()<nbUntil)top.classList.add('edit');
 for(const b of [mn,pl]){b.addEventListener('pointerdown',()=>clearTimeout(nbT));b.addEventListener('pointerup',showBtns)}
 num.addEventListener('pointerdown',()=>{clearTimeout(lp);lp=setTimeout(()=>{lp=0;showBtns()},500)});
 num.addEventListener('pointerup',()=>{if(lp){clearTimeout(lp);lp=0;const n=Date.now();if(n-lastUp<400){lastUp=0;showBtns()}else lastUp=n}});
 num.addEventListener('pointercancel',()=>{clearTimeout(lp);lp=0});
 num.addEventListener('contextmenu',ev=>ev.preventDefault());
 const g=el('div','tg c'+ZL[zi]+(zoomAnim?' zpop':''));zoomAnim=false;
 if(stEdit==='new')g.append(editTile(null));
 for(const e of tileRows()){
  if(stEdit&&stEdit!=='new'&&stEdit.id===e.id){g.append(editTile(e));continue}
  const b=el('button','tl2'+(cur!=null&&e.t>cur?' fut':'')+(e.img?' ph':''));b.type='button';
  if(e.img){const im=el('img');im.alt='';im.src=e.img;b.append(im)}
  else{const s=el('span','tx',e.x);s.style.fontSize=fs(e.x.length);b.append(s)}
  b.append(el('i','dy',fmt(e.t)));
  b.onclick=()=>{if(stEdit)return;stEdit=e;paintStatus()};
  g.append(b);
 }
 box.replaceChildren(top,g);box.scrollTop=ys;
}
document.addEventListener('pointerdown',ev=>{const tg=ev.target.closest?ev.target:null;if(stEdit&&stSave&&tg&&!tg.closest('.editing')&&!tg.closest('.fab'))stSave();if(tg&&tg.closest('.nb'))return;nbUntil=0;clearTimeout(nbT);document.querySelector('.nb')?.classList.remove('edit')},true);
{const fab=rb('plus','fab','New');fab.onclick=()=>{if(stEdit){if(stSave)stSave();return}stEdit='new';paintStatus();$('#sc').scrollTo({top:0})};document.body.append(fab)}

// pinch the grid to change the size in steps, like a photo gallery
{
 const st=$('#st');let p0=0,sc=1,g=null;
 const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 const step=d=>{const n=zi+d;if(n<0||n>=ZL.length)return false;zi=n;try{localStorage.setItem('lookinwards-memor-zoom',String(zi))}catch{}zoomAnim=true;paintStatus();return true};
 st.addEventListener('touchstart',e=>{if(e.touches.length===2&&!stEdit){p0=dist(e.touches);sc=1;g=st.querySelector('.tg');if(g){const r=g.getBoundingClientRect();g.style.transformOrigin=((e.touches[0].clientX+e.touches[1].clientX)/2-r.left)+'px '+((e.touches[0].clientY+e.touches[1].clientY)/2-r.top)+'px';g.style.transition='none'}}},{passive:true});
 st.addEventListener('touchmove',e=>{if(p0&&e.touches.length===2){e.preventDefault();sc=Math.max(.55,Math.min(1.8,dist(e.touches)/p0));if(g)g.style.transform='scale('+sc+')'}},{passive:false});
 const end=()=>{if(!p0)return;const s=sc;p0=0;sc=1;if(g){g.style.transform='';g.style.transition=''}g=null;if(s>1.2)step(-1);else if(s<.83)step(1)};
 st.addEventListener('touchend',e=>{if(e.touches.length<2)end()});st.addEventListener('touchcancel',end);
 document.addEventListener('gesturestart',e=>e.preventDefault());
 st.addEventListener('wheel',e=>{if(!e.ctrlKey||stEdit)return;e.preventDefault();const now=Date.now();if(now-(st._w||0)<250)return;st._w=now;step(e.deltaY<0?-1:1)},{passive:false});
}
setInterval(()=>{if(!stEdit&&statusDay&&statusDay!==String(todayDay()))drawStatus()},30000);
// show what is on this device right away; sign-in confirms it a moment later
try{const last=localStorage.getItem('lookinwards-memor-last');if(last){owner=last;items=JSON.parse(localStorage.getItem(key()))||[];lv=LEVELS-1;all=read();list=all}}catch{owner=null;items=[];all=[];list=[]}
build();toNow(false);paint();setTab('tl');drawChip();drawStatus();
watchAccount(session);
addEventListener('focus',()=>{sync()});addEventListener('online',sync);
