import {createGridDrag} from './grid-drag.js';
import {makeIcon} from './icon-maker.js';
import {worldItems} from './world-model.js';
import {openChoices} from './emoji-choices.js';
import {paintEmoji} from './emoji-images.js';
export function createWorld({root,getState,enqueue,message}){
 const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e};
 const button=(label,text,fn)=>{const b=el('button','',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b};
 const items=()=>worldItems(getState().worldEvents);
 const dragging=createGridDrag({root,holdDelay:280,onMove:(item,before)=>record({action:'move',item,before})});
 function record(change){if((getState().worldEvents||[]).length>=15000){message('Head is full. Export your data from Account.');return false}return enqueue({type:'world-event',event:{id:crypto.randomUUID(),at:Date.now(),...change}})}
 function openAdd(){openChoices({makeIcon,getAssets:()=>getState().emojiAssets||[],addAsset:asset=>enqueue({type:'emoji-assets',assets:[asset]}),removeAsset:id=>enqueue({type:'remove-emoji-asset',id}),onSave:tokens=>{for(const emoji of tokens)record({action:'put',item:crypto.randomUUID(),emoji,name:''})},message})}
 function move(id,delta){const all=items(),i=all.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=all.length)return;record({action:'move',item:id,before:delta<0?all[j].id:all[j+1]?.id||null})}
 function edit(item){
  const d=el('dialog','world-editor');d.setAttribute('aria-label','Edit Head icon');const symbol=el('div','world-symbol');paintEmoji(symbol,item.emoji,getState().emojiAssets);
  const name=el('input');name.value=item.name;name.maxLength=80;name.placeholder='Name (optional)';name.setAttribute('aria-label','Icon name');
  const save=()=>{const current=items().find(x=>x.id===item.id);if(current&&name.value.trim()!==current.name)record({action:'put',item:item.id,emoji:current.emoji,name:name.value.trim()})};
  const close=()=>{save();d.close();d.remove()};d.oncancel=e=>{e.preventDefault();close()};
  const moves=el('div','world-moves');const left=button('Move icon earlier','←',()=>{save();move(item.id,-1);update()}),right=button('Move icon later','→',()=>{save();move(item.id,1);update()});
  function update(){const all=items(),i=all.findIndex(x=>x.id===item.id);left.disabled=i<=0;right.disabled=i<0||i===all.length-1}moves.append(left,right);update();
  const actions=el('div','world-actions');const remove=button('Remove icon','Remove',()=>{const all=items(),i=all.findIndex(x=>x.id===item.id),before=all[i+1]?.id||null;d.close();d.remove();if(record({action:'remove',item:item.id}))message('Removed',()=>{record({action:'put',item:item.id,emoji:item.emoji,name:name.value.trim()});record({action:'move',item:item.id,before})})});remove.className='world-remove';actions.append(remove,button('Done','Done',close));d.append(symbol,name,moves,actions);document.body.append(d);d.showModal();name.focus();
 }
 function render(){dragging.cancel();root.replaceChildren();const grid=el('div','world-grid');grid.setAttribute('aria-label','Your head');
  for(const item of items()){
   const b=button('Edit '+(item.name||getState().emojiAssets?.find(a=>a.id===item.emoji)?.name||item.emoji),'',()=>edit(item));b.className='world-item';b.dataset.id=item.id;
   const icon=el('span','world-symbol');paintEmoji(icon,item.emoji,getState().emojiAssets);b.append(icon);if(item.name)b.append(el('span','world-name',item.name));
   b.draggable=false;b.oncontextmenu=e=>e.preventDefault();
   b.onkeydown=e=>{if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(item.id,e.key==='ArrowLeft'?-1:1);root.querySelector('[data-id="'+item.id+'"]')?.focus()}};grid.append(b);
  }
  const add=button('Add icons','+',openAdd);add.className='world-add';add.append(el('span','','Add icons'));grid.append(add);root.append(grid);
 }
 return {render,openAdd,suspend(){dragging.cancel()},reset(){dragging.cancel();root.replaceChildren()}};
}
