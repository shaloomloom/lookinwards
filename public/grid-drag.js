// Drop into the nearest visible slot, including the last slot and later rows.
export function gridDropIndex(slots,x,y){let best=-1,distance=Infinity;slots.forEach((r,i)=>{const d=(x-r.x)**2+(y-r.y)**2;if(d<distance){distance=d;best=i}});return best}
export function createGridDrag({root,onMove,holdDelay=0}){
 let drag=null,suppressUntil=0;
 function cancel(){if(!drag)return;const d=drag;drag=null;clearTimeout(d.timer);d.abort.abort();cancelAnimationFrame(d.frame);d.ghost?.remove();d.node.classList.remove('dragging','hold-pending');if(d.pointer!==undefined&&root.hasPointerCapture?.(d.pointer))root.releasePointerCapture(d.pointer);if(d.active){suppressUntil=Date.now()+500;for(const node of d.nodes)d.grid.insertBefore(node,d.grid.querySelector('.world-add'))}}
 root.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 function begin(e,point,touch){
  cancel();suppressUntil=0;const node=e.target.closest('.world-item');if(!node||!root.contains(node))return;
  const nodes=[...root.querySelectorAll('.world-item')],rect=node.getBoundingClientRect();
  const d=drag={node,nodes,grid:node.parentElement,pointer:touch?undefined:e.pointerId,touchId:touch?point.identifier:undefined,startX:point.clientX,startY:point.clientY,x:point.clientX,y:point.clientY,offsetX:point.clientX-rect.left,offsetY:point.clientY-rect.top,rect,from:nodes.indexOf(node),to:nodes.indexOf(node),scrollY:window.scrollY,slots:nodes.map(n=>{const r=n.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}),abort:new AbortController(),active:false};
  const opts={signal:d.abort.signal};
  function preview(){if(drag!==d||!d.active)return;const delta=window.scrollY-d.scrollY;d.ghost.style.left=(d.x-d.offsetX)+'px';d.ghost.style.top=(d.y-d.offsetY)+'px';const target=gridDropIndex(d.slots,d.x,d.y+delta);if(target!==d.to&&target>=0){d.to=target;const remaining=d.nodes.filter(n=>n!==node);d.grid.insertBefore(node,remaining[target]||d.grid.querySelector('.world-add'))}}
  function tick(){if(drag!==d||!d.active)return;const speed=d.y>innerHeight-60?Math.min(12,(d.y-innerHeight+60)/4):d.y<80?-Math.min(12,(80-d.y)/4):0;if(speed){window.scrollBy(0,speed);preview()}d.frame=requestAnimationFrame(tick)}
  function lift(){if(drag!==d)return;d.active=true;node.classList.remove('hold-pending');if(!touch)root.setPointerCapture(d.pointer);d.ghost=node.cloneNode(true);d.ghost.classList.add('world-drag-ghost');d.ghost.removeAttribute('data-id');d.ghost.setAttribute('aria-hidden','true');d.ghost.style.width=d.rect.width+'px';d.ghost.style.height=d.rect.height+'px';document.body.append(d.ghost);node.classList.add('dragging');preview();tick()}
  if(holdDelay){node.classList.add('hold-pending');d.timer=setTimeout(lift,holdDelay)}
  function position(event){return touch?[...event.changedTouches].find(t=>t.identifier===d.touchId):event.pointerId===d.pointer?event:null}
  function move(event){const p=position(event);if(!p||drag!==d)return;if(touch&&event.touches.length!==1){cancel();return}d.x=p.clientX;d.y=p.clientY;const distance=Math.hypot(d.x-d.startX,d.y-d.startY);if(!d.active&&distance>8){if(holdDelay){cancel();return}lift()}if(d.active){event.preventDefault();preview()}}
  function finish(event){if(!position(event)||drag!==d)return;if(d.active&&touch)event.preventDefault();const moved=d.active&&d.to!==d.from,remaining=d.nodes.filter(n=>n!==node),before=remaining[d.to]?.dataset.id||null;cancel();if(moved)onMove(node.dataset.id,before)}
  window.addEventListener(touch?'touchmove':'pointermove',move,{...opts,passive:false});
  window.addEventListener(touch?'touchend':'pointerup',finish,{...opts,passive:false});
  window.addEventListener(touch?'touchcancel':'pointercancel',cancel,opts);window.addEventListener('blur',cancel,opts);
  window.addEventListener('keydown',event=>{if(event.key==='Escape')cancel()},opts);
 }
 root.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&holdDelay)return;if(e.button===0&&e.isPrimary)begin(e,e,false)});
 if(holdDelay)root.addEventListener('touchstart',e=>{if(e.touches.length!==1){cancel();return}begin(e,e.changedTouches[0],true)},{passive:true});
 return {cancel};
}
