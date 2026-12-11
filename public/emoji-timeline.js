import{paintEmoji}from'./emoji-images.js';
import{emojiTimeline,HOUR}from'./emoji-timeline-model.js';
const WINDOW=45*24*HOUR,MAX=4*WINDOW,NS='http://www.w3.org/2000/svg';
const stamp=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export function createEmojiTimeline({name,onRemove,getAssets=()=>[]}){
 const root=document.createElement('div');root.className='mini-slalom';
 const scroll=document.createElement('div');scroll.className='mini-scroll';scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Emoji timeline for '+name);root.append(scroll);
 const world=document.createElement('div');world.className='mini-world';scroll.append(world);
 const nowButton=document.createElement('button');nowButton.type='button';nowButton.className='mini-now';nowButton.textContent='Now';nowButton.setAttribute('aria-label','Return to current time');root.append(nowButton);
 let armed=null,onPlace=null,HEIGHT=190,zoom=.8;
 let start=Math.floor(Date.now()/HOUR)*HOUR-WINDOW,end=start+2*WINDOW,layout=null,events=[],signature='',frame=0,timer=0,touching=false,moving=false,pendingBuild=false,pendingFocus=false,first=true,lastWidth=0,suspended=true,savedLeft=0;
 function build(focus=false){
  if(suspended||!root.isConnected)return;
  if(touching||moving){pendingBuild=true;pendingFocus||=focus;return}
  const width=scroll.clientWidth;if(!width)return;
  const old=layout,left=scroll.scrollLeft,anchor=old?.slots.reduce((best,s)=>!best||Math.abs(s.center.x-left-width*.45)<Math.abs(best.center.x-left-width*.45)?s:best,null),screenX=anchor?anchor.center.x-left:0;
  HEIGHT=scroll.clientHeight||190;layout=emojiTimeline(events,start,end,HEIGHT,old,anchor?.key,zoom);world.style.width=Math.max(width,layout.width)+'px';
  if(focus||first){scroll.scrollLeft=Math.max(0,(layout.pointAt(Date.now())?.x||0)-width*.55);first=false}
  else if(anchor){const next=layout.slots.find(s=>s.key===anchor.key);if(next)scroll.scrollLeft=Math.max(0,next.center.x-screenX)}
  savedLeft=scroll.scrollLeft;draw();
 }
 function draw(){
  if(suspended||!root.isConnected||!layout||!scroll.clientWidth)return;const left=scroll.scrollLeft,width=scroll.clientWidth;
  const visible=layout.slots.filter(s=>s.center.x>=left-100&&s.center.x<=left+width+100);
  world.replaceChildren();const svg=document.createElementNS(NS,'svg');svg.setAttribute('width',Math.max(width,layout.width));svg.setAttribute('height',HEIGHT);svg.setAttribute('aria-hidden',String(!armed));world.append(svg);
  const add=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.append(e);return e};
  if(visible.length){const path=layout.segment(visible[0].start,visible.at(-1).end);add('path',{d:path,class:'mini-edge'});add('path',{d:path,class:'mini-line'})}
  if(armed)for(const s of visible){const hit=add('path',{d:layout.segment(s.start,s.end),class:'mini-hour-target',role:'button',tabindex:0,'aria-label':'Place '+armed+' at '+stamp(s.at)});hit.onclick=e=>{e.stopPropagation();if(!dragged)onPlace?.(s.at)};hit.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPlace?.(s.at)}}}
  for(const s of visible){const p=layout.point(s.start),date=new Date(s.at),midnight=date.getHours()===0;add('line',{x1:p.x-p.dy*7,y1:p.y+p.dx*7,x2:p.x+p.dy*7,y2:p.y-p.dx*7,class:'mini-tick'});add('text',{x:p.x-p.dy*16,y:Math.min(HEIGHT-8,Math.max(10,p.y+p.dx*16+3)),'text-anchor':'middle',class:'mini-time'},midnight?date.toLocaleDateString(undefined,{month:'short',day:'numeric'}):String(date.getHours()).padStart(2,'0'))}
  const now=layout.pointAt(Date.now());if(now){add('circle',{cx:now.x,cy:now.y,r:4,class:'mini-current'});add('text',{x:now.x+10,y:now.y+3,class:'mini-time'},'now')}
  nowButton.hidden=!!now&&now.x>=left+15&&now.x<=left+width-15;
  const removed=new Set(events.filter(e=>e.action==='remove').map(e=>e.target));
  for(const {event:e,x,y}of layout.events){if(removed.has(e.id)||x<left-50||x>left+width+50)continue;
   const b=document.createElement('button');b.type='button';b.className='mini-emoji'+(e.planned?' planned':'');paintEmoji(b,e.emoji,getAssets());b.style.left=x+'px';b.style.top=y+'px';b.title=stamp(e.at);b.setAttribute('aria-label','Remove '+e.emoji+' added '+stamp(e.at));
   let origin,moved=false;b.onpointerdown=e=>{origin=[e.clientX,e.clientY];moved=false};b.onpointermove=e=>{if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>8)moved=true};b.onpointercancel=()=>moved=true;b.onclick=()=>{if(!moved){if(armed)onPlace?.(Math.floor(e.at/HOUR)*HOUR);else onRemove(e)}};world.append(b);
  }
 }
 function settled(){if(suspended||!root.isConnected||!scroll.clientWidth)return;if(touching){clearTimeout(timer);timer=setTimeout(settled,240);return}moving=false;if(pendingBuild){const focus=pendingFocus;pendingBuild=pendingFocus=false;if(focus)focusNow();else build()}const left=scroll.scrollLeft,width=scroll.clientWidth,max=world.offsetWidth-width;
  if(left<width*6){start-=WINDOW;if(end-start>MAX)end=start+MAX;build()}
  else if(max-left<width*6){end+=WINDOW;if(end-start>MAX)start=end-MAX;build()}
 }
 scroll.addEventListener('scroll',()=>{if(suspended||!root.isConnected||!scroll.clientWidth)return;savedLeft=scroll.scrollLeft;moving=true;cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);clearTimeout(timer);timer=setTimeout(settled,240)},{passive:true});
 scroll.addEventListener('pointerdown',()=>{touching=true;clearTimeout(timer)});for(const name of ['pointerup','pointercancel','pointerleave'])scroll.addEventListener(name,()=>{touching=false;clearTimeout(timer);timer=setTimeout(settled,220)});
 let drag=null,dragged=false;
 scroll.addEventListener('pointerdown',e=>{dragged=false;if(e.pointerType==='mouse'&&e.button===0)drag={x:e.clientX,left:scroll.scrollLeft,id:e.pointerId}});
 scroll.addEventListener('lostpointercapture',()=>{drag=null;touching=false;clearTimeout(timer);timer=setTimeout(settled,240)});
 scroll.addEventListener('pointermove',e=>{if(!drag)return;if(Math.abs(e.clientX-drag.x)>6)dragged=true;if(dragged){scroll.setPointerCapture(drag.id);scroll.scrollLeft=drag.left-(e.clientX-drag.x);e.preventDefault()}});
 for(const name of ['pointerup','pointercancel'])scroll.addEventListener(name,()=>drag=null);
 scroll.addEventListener('click',e=>{if(dragged){e.preventDefault();e.stopImmediatePropagation();dragged=false}},true);
 function focusNow(){if(touching||moving){pendingBuild=pendingFocus=true;return}const hour=Math.floor(Date.now()/HOUR)*HOUR;if(hour<start||hour>=end){start=hour-WINDOW;end=hour+WINDOW;layout=null}build(true)}nowButton.onclick=focusNow;
 const resize=new ResizeObserver(()=>{if(!suspended&&scroll.clientWidth&&(scroll.clientWidth!==lastWidth||scroll.clientHeight!==HEIGHT)){lastWidth=scroll.clientWidth;build()}});resize.observe(scroll);
 return{root,setZoom(value){const next=Math.max(.35,Math.min(1.2,value));if(next!==zoom){zoom=next;build()}},jump(at){if(!Number.isFinite(at))return;touching=moving=false;start=Math.floor(at/HOUR)*HOUR-WINDOW;end=start+2*WINDOW;layout=null;first=false;build();scroll.scrollLeft=Math.max(0,(layout.pointAt(at)?.x||0)-scroll.clientWidth*.5);savedLeft=scroll.scrollLeft;draw()},suspend(){if(!suspended&&root.isConnected&&scroll.clientWidth)savedLeft=scroll.scrollLeft;suspended=true;touching=moving=false;drag=null;clearTimeout(timer);cancelAnimationFrame(frame)},resume(){if(!suspended)return;suspended=false;scroll.scrollLeft=savedLeft;pendingBuild=pendingFocus=false;build()},arm(emoji,place=null){armed=emoji;onPlace=place;root.classList.toggle('placing',!!emoji);draw()},update(next,{focus=false}={}){events=next;const nextSignature=next.map(e=>e.id).join('|');if(!layout||nextSignature!==signature||focus){signature=nextSignature;if(focus)focusNow();else build()}},tick(){if(root.isConnected&&root.getBoundingClientRect().bottom>0&&root.getBoundingClientRect().top<innerHeight)draw()},destroy(){suspended=true;resize.disconnect();clearTimeout(timer);cancelAnimationFrame(frame)}};
}
