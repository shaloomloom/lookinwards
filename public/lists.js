import {DEFAULT_LIST,listEvents,listSnapshot,listChoices} from './lists-model.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text!==undefined)n.textContent=text;return n};
const btn=(label,text,fn)=>{const b=el('button','',text);b.type='button';b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;return b};
const icons={trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/>',grip:'<path d="M8 6h8M8 12h8M8 18h8"/>',edit:'<path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/>'};
function icon(b,name){b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'+icons[name]+'</svg>';return b}
export function createLists({root,getState,enqueue,message}){
 let selected=DEFAULT_LIST,cursor=null,signature='',dragging=false,cancelDrag=null,editing=null,adding=false,draft='',naming=false,nameDraft='',namePrevious=null,removing=null,deletingList=false;
 const events=()=>listEvents(getState(),selected);
 const snapshot=()=>{const es=events();return listSnapshot(es,cursor===null?es.length:Math.max(0,es.findIndex(e=>e.id===cursor)+1))};
 function record(change){if((getState().listEvents||[]).length>=15000){message('List history is full. Export your data from Account.');return false}return enqueue({type:'list-event',event:{id:crypto.randomUUID(),list:selected,at:Date.now(),...change}})}
 function render(preserveRewind=false){
  if(dragging)return;
  const active=document.activeElement,focus=active?.dataset.listFocus,selection=focus?[active.selectionStart,active.selectionEnd]:null;
  const available=listChoices(getState()).filter(x=>!x.archived);if(!naming&&!adding&&!available.some(x=>x.id===selected))selected=available[0]?.id||null;
  const es=events();if(cursor&&!es.some(e=>e.id===cursor))cursor=null;
  const past=cursor!==null,current=snapshot();signature=JSON.stringify(getState().listEvents||[]);
  const retained=preserveRewind?root.querySelector('.list-rewind'):null;
  if(retained){for(const child of [...root.children])if(child!==retained.parentElement)child.remove();retained.parentElement.querySelector('.lists-toolbar')?.remove()}else root.replaceChildren();root.classList.toggle('in-past',past);
  const toolbar=el('div','lists-toolbar'),choices=listChoices(getState());
  if(naming){const form=el('form','list-name-form'),input=el('input');input.value=nameDraft;input.maxLength=80;input.placeholder='List name';input.setAttribute('aria-label','List name');input.dataset.listFocus='name';input.oninput=()=>nameDraft=input.value;const save=btn('Save list name','Save');save.type='submit';form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;naming=false;if(!record({action:'name',text:name}))naming=true;else namePrevious=null;render()};form.append(input,save,btn('Cancel renaming','Cancel',()=>{naming=false;if(namePrevious){selected=namePrevious;namePrevious=null}render()}));toolbar.append(form)}
  else if(deletingList){const confirm=el('div','list-name-form');confirm.append(el('span','','Delete this list?'),btn('Cancel deleting list','Cancel',()=>{deletingList=false;render()}),btn('Confirm delete list','Delete',()=>{const id=selected;deletingList=false;if(record({action:'archive',archived:true})){cursor=null;adding=false;editing=null;message('List deleted',()=>{selected=id;record({action:'archive',archived:false});render()})}render()}));toolbar.append(confirm)}
  else{const select=el('select','lists-select');select.setAttribute('aria-label','Choose or manage list');
   if(!selected){const placeholder=el('option','','Lists');placeholder.value='';select.append(placeholder)}
   for(const choice of choices.filter(x=>!x.archived)){const o=el('option','',choice.name);o.value=choice.id;select.append(o)}
   const actions=el('optgroup');actions.label='Manage lists';for(const [value,label]of [['new','New list…'],...(selected?[['rename','Rename list…'],['delete','Delete list…']]:[])]){const o=el('option','',label);o.value='action:'+value;actions.append(o)}select.append(actions);
   const deleted=choices.filter(x=>x.archived);if(deleted.length){const group=el('optgroup');group.label='Restore a deleted list';for(const list of deleted){const o=el('option','',list.name);o.value='restore:'+list.id;group.append(o)}select.append(group)}
   select.value=selected||'';select.onchange=()=>{const value=select.value;select.value=selected||'';
    if(value==='action:new'){if(choices.length>=50){message('List limit reached');return}namePrevious=selected;selected=crypto.randomUUID();cursor=null;editing=null;adding=false;nameDraft='';naming=true;render();root.querySelector('[data-list-focus="name"]').focus();return}
    if(value==='action:rename'){nameDraft=current.name;naming=true;render();root.querySelector('[data-list-focus="name"]').focus();return}
    if(value==='action:delete'){deletingList=true;render();return}
    if(value.startsWith('restore:')){selected=value.slice(8);record({action:'archive',archived:false})}else selected=value;
    cursor=null;adding=false;editing=null;removing=null;render();
   };toolbar.append(select);if(!past&&!adding){const add=btn('Add list item','Add item',openAdd);add.className='list-add-item';toolbar.append(add)}}
  const controls=retained?.parentElement||el('div','list-controls');controls.classList.toggle('editing',naming||deletingList);controls.prepend(toolbar);if(!retained)root.prepend(controls);
  const rewind=el('div','list-rewind');
  const index=past?es.findIndex(e=>e.id===cursor):es.length-1;
  const time=el('time','',past?new Date(es[index].at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'Now');time.setAttribute('aria-live','polite');
  const now=btn('Return to now','Now',()=>visit(es.length-1));now.hidden=!past;now.className='list-now';toolbar.append(now);
  const line=el('div','rewind-caption');time.hidden=!past;line.append(time);rewind.append(line);
  const slider=retained?.querySelector('input')||el('input');slider.type='range';slider.min='0';slider.max=String(Math.max(0,es.length-1));slider.value=String(Math.max(0,index));slider.disabled=es.length<2;slider.setAttribute('aria-label','Rewind list history');slider.setAttribute('aria-valuetext',time.textContent);slider.oninput=()=>visit(Number(slider.value),true);if(retained){retained.querySelector('.rewind-caption').replaceWith(line)}else{rewind.append(slider);controls.append(rewind)}
  const content=el('div','rank-list');content.setAttribute('aria-label',past?current.name+' — saved moment':current.name);root.append(content);
  if(adding&&!past)content.append(editor(null));
  for(const [i,item]of current.items.entries()){
   if(editing===item.id&&!past){content.append(editor(item));continue}
   const row=el('div','rank-row');row.dataset.id=item.id;
   const rank=el('span','rank-number',String(i+1));
   const label=btn('Edit '+item.text,item.text,()=>{editing=item.id;draft=item.text;adding=false;render();root.querySelector('[data-list-focus="item"]').focus()});label.className='rank-label';label.disabled=past;
   row.append(rank,label);
   if(!past){const remove=icon(btn('Remove '+item.text,'',()=>{removing=removing===item.id?null:item.id;render()}),'trash');remove.className='rank-delete';
    const handle=icon(btn('Move '+item.text+'. Use up and down arrow keys.',''),'grip');handle.className='rank-handle';row.append(remove,handle);wireDrag(row,handle,item);
    let start=null;label.onpointerdown=e=>start=[e.clientX,e.clientY];label.onpointerup=e=>{if(start&&start[0]-e.clientX>55&&Math.abs(start[1]-e.clientY)<25){removing=item.id;render()}start=null};
    if(removing===item.id){const confirm=el('div','rank-confirm');confirm.append(el('span','','Remove?'),btn('Cancel removal','Cancel',()=>{removing=null;render()}),btn('Confirm removal','Remove',()=>{removing=null;if(record({action:'remove',item:item.id})){message('Removed',()=>record({action:'put',item:item.id,text:item.text})&&record({action:'move',item:item.id,before:current.items[i+1]?.id||null}))}render()}));row.append(confirm)}
   }
   content.append(row);
  }
  if(!current.items.length&&!adding){const empty=el('div','list-empty');if(past)empty.textContent='Empty at this moment';else empty.textContent='';if(past)content.append(empty)}
  if(focus){const target=root.querySelector('[data-list-focus="'+focus+'"]');if(target){target.focus({preventScroll:true});target.setSelectionRange?.(...selection)}}
 }
 function visit(index,fromSlider=false){const es=events();cursor=index>=es.length-1?null:es[Math.max(0,index)]?.id||null;editing=null;adding=false;removing=null;naming=false;
  // Keep the physical range input alive while the pointer is scrubbing it.
  render(fromSlider);
 }
 function editor(item){const form=el('form','rank-editor'),input=el('textarea');input.rows=1;input.maxLength=500;input.placeholder='Add an item…';input.setAttribute('aria-label',item?'Edit list item':'New list item');input.dataset.listFocus='item';input.value=draft;input.oninput=()=>{draft=input.value;input.style.height='auto';input.style.height=input.scrollHeight+'px'};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}if(e.key==='Escape'){adding=false;editing=null;draft='';render()}};const save=btn(item?'Save item':'Add item',item?'Save':'Add');save.type='submit';form.append(input,save,btn('Cancel editing','Cancel',()=>{adding=false;editing=null;draft='';render()}));form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(!text)return;const wasAdding=adding;adding=false;editing=null;if(record({action:'put',item:item?.id||crypto.randomUUID(),text})){draft='';if(wasAdding)adding=true}else{draft=text;adding=wasAdding;editing=item?.id||null}render();if(wasAdding)root.querySelector('[data-list-focus="item"]')?.focus()};return form}
 function openAdd(){if(!selected)selected=crypto.randomUUID();cursor=null;editing=null;adding=true;draft='';render();root.querySelector('[data-list-focus="item"]').focus();root.querySelector('.rank-editor').scrollIntoView({block:'nearest'})}
 function wireDrag(row,handle,item){
  handle.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const items=snapshot().items,i=items.findIndex(x=>x.id===item.id),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=items.length)return;const before=items[e.key==='ArrowUp'?j:j+1]?.id||null;record({action:'move',item:item.id,before});render();root.querySelector('[data-id="'+item.id+'"] .rank-handle')?.focus()};
  handle.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();dragging=true;const parent=row.parentElement,rect=row.getBoundingClientRect(),offset=e.clientY-rect.top,original=[...parent.querySelectorAll('.rank-row')].map(x=>x.dataset.id);let y=e.clientY,frame;
   const slot=el('div','rank-slot');slot.style.height=rect.height+'px';slot.dataset.id=item.id;row.before(slot);Object.assign(row.style,{position:'fixed',top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',zIndex:'20'});row.classList.add('rank-floating');document.body.append(row);handle.setPointerCapture(e.pointerId);
   function tick(){const top=root.querySelector('.list-rewind').getBoundingClientRect().bottom;if(y<top+35)window.scrollBy(0,-Math.min(14,(top+35-y)/4));else if(y>innerHeight-60)window.scrollBy(0,Math.min(14,(y-innerHeight+60)/4));row.style.transform='translateY('+(y-offset-rect.top)+'px)';const rows=[...parent.querySelectorAll('.rank-row')],before=rows.find(r=>y<r.getBoundingClientRect().top+r.offsetHeight/2);if(slot.nextElementSibling!==before&&(before||slot!==parent.lastElementChild)){const positions=new Map(rows.map(r=>[r,r.getBoundingClientRect().top]));rows.forEach(r=>r.getAnimations().forEach(a=>a.cancel()));parent.insertBefore(slot,before||null);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)rows.forEach(r=>{const delta=positions.get(r)-r.getBoundingClientRect().top;if(delta)r.animate([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:150,easing:'ease-out'})})}frame=requestAnimationFrame(tick)}
   const finish=cancel=>{cancelAnimationFrame(frame);handle.onpointermove=handle.onpointerup=handle.onpointercancel=null;const order=[...parent.children].filter(r=>r.dataset.id).map(r=>r.dataset.id),before=order[order.indexOf(item.id)+1]||null;slot.replaceWith(row);row.removeAttribute('style');row.classList.remove('rank-floating');dragging=false;cancelDrag=null;if(!cancel&&order.join()!==original.join())record({action:'move',item:item.id,before});render()};cancelDrag=()=>finish(true);handle.onpointermove=e=>y=e.clientY;handle.onpointerup=()=>finish(false);handle.onpointercancel=()=>finish(true);tick();
  };
 }
 return {render,openAdd,refresh(){if(signature!==JSON.stringify(getState().listEvents||[]))render()},suspend(){cancelDrag?.()},reset(){cancelDrag?.();selected=DEFAULT_LIST;cursor=null;editing=null;adding=false;draft='';naming=false;namePrevious=null;removing=null;deletingList=false;signature='';root.replaceChildren()}};
}
