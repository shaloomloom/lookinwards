export const REVEAL_WIDTH=144;
export const SWIPE_DISTANCE=24;

// A small deliberate swipe settles completely; it need not span the action tray.
export class SwipeGesture{
 constructor(open=false,startOffset=open?-REVEAL_WIDTH:0){Object.assign(this,{initialOpen:open,startOffset,axis:null,dx:0,offset:startOffset})}
 move(dx,dy){
  this.dx=dx;
  const x=Math.abs(dx),y=Math.abs(dy);
  if(!this.axis){
   if(x>=8&&x>y*1.1)this.axis='horizontal';
   else if(y>=8&&y>x*1.25)this.axis='vertical';
   else if(Math.max(x,y)>=12)this.axis=x>y?'horizontal':'vertical';
  }
  if(this.axis==='horizontal'){
   const raw=this.startOffset+dx;
   this.offset=raw<-REVEAL_WIDTH?-REVEAL_WIDTH-Math.min(24,(-raw-REVEAL_WIDTH)*.18):Math.min(0,raw);
  }
  return {dragging:this.axis==='horizontal',offset:this.offset};
 }
 finish(){
  if(this.axis!=='horizontal')return this.initialOpen;
  if(this.dx<=-SWIPE_DISTANCE)return true;
  if(this.dx>=SWIPE_DISTANCE)return false;
  return this.initialOpen;
 }
 cancel(){return this.initialOpen}
}

export function bindSwipe(rail,track,row,actions,closeOthers){
 let opened=false,active=null,suppressClickUntil=0;
 rail.style.setProperty('--reveal-width',REVEAL_WIDTH+'px');
 const position=value=>{track.style.transform=`translate3d(${value}px,0,0)`};
 function setOpen(value){
  opened=value;rail.classList.toggle('is-open',value);rail.classList.remove('dragging');position(value?-REVEAL_WIDTH:0);
  row.setAttribute('aria-expanded',String(value));
  for(const action of actions){action.tabIndex=value?0:-1;action.disabled=!value;action.setAttribute('aria-hidden',String(!value))}
 }
 function release(){
  const p=active;active=null;
  if(p?.source==='pointer'&&rail.hasPointerCapture(p.id))rail.releasePointerCapture(p.id);
  return p;
 }
 function finish(cancelled=false){
  if(!active)return;
  const p=release(),axis=p.gesture.axis;
  if(axis)suppressClickUntil=Date.now()+600;
  track.getBoundingClientRect();
  setOpen(axis==='vertical'?false:cancelled?p.gesture.cancel():p.gesture.finish());
 }
 function begin(id,source,x,y){
  if(active)return;
  closeOthers();suppressClickUntil=0;
  // Freeze an unfinished animation at its rendered position before dragging.
  const offset=track.getBoundingClientRect().left-rail.getBoundingClientRect().left;
  rail.classList.add('dragging');position(offset);
  active={id,source,x,y,gesture:new SwipeGesture(opened,offset),captured:false};
 }
 function move(x,y,ev){
  if(!active)return;
  const state=active.gesture.move(x-active.x,y-active.y);
  if(active.gesture.axis==='vertical'){finish();return}
  if(!state.dragging)return;
  // Touch events remain separate from pointercancel when the browser arbitrates scrolling.
  if(active.source==='touch'&&!ev.cancelable){finish(true);return}
  ev.preventDefault();
  if(active.source==='pointer'&&!active.captured){rail.setPointerCapture(active.id);active.captured=true}
  position(state.offset);
 }
 function end(x,y,ev){
  if(!active)return;
  // Include the release location even when the OS coalesces the last move event.
  const state=active.gesture.move(x-active.x,y-active.y);
  if(state.dragging){position(state.offset);if(ev.cancelable)ev.preventDefault()}
  finish();
 }
 // Listen on the stationary whole row, including pencil/trash, so either side can swipe back.
 rail.addEventListener('pointerdown',ev=>{
  if(ev.pointerType==='touch'||!ev.isPrimary||ev.button!==0)return;
  begin(ev.pointerId,'pointer',ev.clientX,ev.clientY);
 });
 rail.addEventListener('pointermove',ev=>{if(active?.source==='pointer'&&active.id===ev.pointerId)move(ev.clientX,ev.clientY,ev)});
 rail.addEventListener('pointerup',ev=>{if(active?.source==='pointer'&&active.id===ev.pointerId)end(ev.clientX,ev.clientY,ev)});
 rail.addEventListener('pointerleave',()=>{if(active?.source==='pointer'&&!active.captured)finish(true)});
 rail.addEventListener('pointercancel',ev=>{if(active?.source==='pointer'&&active.id===ev.pointerId)finish(true)});
 rail.addEventListener('lostpointercapture',ev=>{if(ev.target===rail&&active?.source==='pointer'&&active.id===ev.pointerId)finish(true)});
 rail.addEventListener('touchstart',ev=>{
  if(ev.touches.length!==1){finish(true);return}
  const t=ev.touches[0];begin(t.identifier,'touch',t.clientX,t.clientY);
 },{passive:true});
 rail.addEventListener('touchmove',ev=>{
  if(active?.source!=='touch')return;
  if(ev.touches.length!==1){finish(true);return}
  const t=Array.from(ev.touches).find(t=>t.identifier===active.id);if(t)move(t.clientX,t.clientY,ev);
 },{passive:false});
 rail.addEventListener('touchend',ev=>{
  if(active?.source!=='touch')return;
  const t=Array.from(ev.changedTouches).find(t=>t.identifier===active.id);if(t)end(t.clientX,t.clientY,ev);
 },{passive:false});
 rail.addEventListener('touchcancel',()=>{if(active?.source==='touch')finish(true)},{passive:true});
 // A swipe must never turn into a tap on edit/delete at its release point.
 rail.addEventListener('click',ev=>{
  if(ev.detail!==0&&Date.now()<suppressClickUntil){ev.preventDefault();ev.stopImmediatePropagation();return}
  if(opened&&row.contains(ev.target))setOpen(false);
 },true);
 row.addEventListener('keydown',ev=>{
  if(ev.key==='ArrowLeft'){ev.preventDefault();closeOthers();setOpen(true);actions[0].focus({preventScroll:true})}
  if(ev.key==='Escape'||ev.key==='ArrowRight'){ev.preventDefault();setOpen(false)}
 });
 for(const action of actions)action.addEventListener('keydown',ev=>{if(ev.key==='Escape'||ev.key==='ArrowRight'){ev.preventDefault();setOpen(false);row.focus({preventScroll:true})}});
 setOpen(false);
 return (scrolling=false)=>{
  // Inertial/anchoring scroll events must not interrupt a finger already on this row.
  if(scrolling&&active)return;
  if(!active&&!opened)return;
  release();setOpen(false);
 };
}
