import {Store,deviceStore,transferDevice} from '../icons/store.js';
import {archivedLibrary,transferArchive} from '../microsteps/legacy-storage.js';
import {renderIcon,catalog} from '../microsteps/icon-library.js';
import {symbol,escape as esc} from '../microsteps/symbols.js';
import {dayKey,fromKey,shiftPeriod} from '../microsteps/dates.js';
import {choices} from '../icons/search.js';
import {buttons,occurrences,visibleEntries,graphData,palette,colorOf} from './model.js';
import * as auth from './auth.js';

const $=selector=>document.querySelector(selector),read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback}catch{return fallback}};
let store,library,user=null,editingMode=false,editing=null,parts=[],draftId=null,anchor=new Date(),view=read('tracker-view','week')==='month'?'month':'week',undoAction=null,toastTimer,choiceLimit=24;
let selectedColor=palette[0],selectedItem=null,selectedDay=dayKey(Date.now());
const iconNames=new Map(catalog.map(icon=>[icon.emoji,icon.name]));
const syncStates={entries:'loading',library:'loading'};let rendered='';
const items=()=>buttons(library?.entries||[],store?.entries||[]),glyph=item=>item.parts?.length>1 ? composition(item.parts.map(key=>partFor(key,item))) : renderIcon(item.id,[item]);
for(const [id,icon] of [['previous','left'],['next','right'],['close-button','close'],['close-deleted','close'],['add-record','plus'],['subtract-record','minus']])$('#'+id).innerHTML=symbol(icon);
function status(value,channel='entries'){
 syncStates[channel]=value;const values=Object.values(syncStates),failed=values.includes('error');$('#retry').hidden=!failed;
 $('#sync').textContent=failed?'Saved here · sync pending':values.includes('loading')?'Loading…':values.includes('saving')?'Saving…':'';
}
function toast(message,undo=null){clearTimeout(toastTimer);undoAction=undo;const node=$('#tracker-toast');($('#deleted-dialog').open?$('#deleted-dialog'):document.body).append(node);node.querySelector('span').textContent=message;$('#undo').hidden=!undo;node.hidden=false;toastTimer=setTimeout(()=>{node.hidden=true;undoAction=null},8000)}
$('#undo').onclick=()=>{const action=undoAction;undoAction=null;$('#tracker-toast').hidden=true;action?.()};
function record(item){
 if(!store||selectedDay>dayKey(Date.now()))return;const entry={id:crypto.randomUUID(),at:selectedDay===dayKey(Date.now())?Date.now():fromKey(selectedDay).getTime(),icons:[item.id],assets:[item]};
 if(!store.dispatch({type:'add',entry})){toast('Could not save. Please try again.');return}

}
function render(){
 if(!store||!library)return;const all=items(),visible=all.filter(item=>!item.hidden&&!item.deleted),today=dayKey(Date.now());
 if(selectedItem&&!visible.some(item=>item.id===selectedItem))selectedItem=null;
 const signature=JSON.stringify([user?.uid,all.map(i=>[i.id,i.at,i.name,i.hidden,i.deleted,i.text,i.color,i.parts,i.description]),store.entries.map(e=>[e.id,e.at,e.icons]),today,view,dayKey(anchor),editingMode,selectedItem,selectedDay]);if(signature===rendered)return;rendered=signature;
 if(!all.some(item=>!item.deleted))editingMode=false;$('#edit-buttons').hidden=!all.some(item=>!item.deleted);$('#edit-buttons').textContent=editingMode?'Done':'Edit';$('#edit-buttons').setAttribute('aria-pressed',String(editingMode));$('#quick-buttons').classList.toggle('editing',editingMode);$('#quick-buttons').replaceChildren();
 const every=document.createElement('button');every.className='filter-all';every.textContent='All';every.setAttribute('aria-label','All activities');every.setAttribute('aria-pressed',String(!selectedItem));every.onclick=()=>{selectedItem=null;editingMode=false;render()};$('#quick-buttons').append(every);
 for(const item of visible){const b=document.createElement('button');b.className='filter-button';b.style.setProperty('--series',colorOf(item,all.indexOf(item)));b.setAttribute('aria-label',(editingMode?'Edit ':'Show ')+item.name);b.setAttribute('aria-pressed',String(selectedItem===item.id));b.title=item.name;b.innerHTML=glyph(item);b.onclick=()=>{if(editingMode)openButton(item);else{selectedItem=selectedItem===item.id?null:item.id;render()}};$('#quick-buttons').append(b)}
 const add=document.createElement('button');add.id='new-button';add.setAttribute('aria-label','Add icon');add.innerHTML=symbol('plus');add.onclick=()=>openButton();$('#quick-buttons').append(add);
 $('#archived').replaceChildren();const hidden=all.filter(item=>item.hidden&&!item.deleted);$('#archived').hidden=!editingMode||!hidden.length;
 for(const item of hidden){const button=document.createElement('button');button.innerHTML=glyph(item);button.style.setProperty('--series',colorOf(item));button.setAttribute('aria-label','Unhide '+item.name);button.title='Unhide '+item.name;button.onclick=()=>restoreIcon(item);$('#archived').append(button)}
 renderChart(all);if($('#deleted-dialog').open)renderDeleted();
}
function renderChart(all){
 const data=graphData(all,store.entries,anchor,view,selectedItem),today=dayKey(Date.now()),shown=data.shown;
 if(!data.days.some(day=>dayKey(day)===selectedDay)){const past=data.days.filter(day=>dayKey(day)<=today);selectedDay=dayKey(past.at(-1)||data.days[0])}
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 $('#period').textContent=view==='month'?anchor.toLocaleDateString(undefined,{month:'long',year:'numeric'}):data.days[0].toLocaleDateString(undefined,{day:'numeric',month:'short'})+' – '+data.days[6].toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 $('#previous').setAttribute('aria-label','Previous '+view);$('#next').setAttribute('aria-label','Next '+view);
 $('#adjust-bar').hidden=!data.items.length;$('#adjust-controls').hidden=!selectedItem;$('#selected-date').value=selectedDay;$('#selected-date').max=today;
 const activity=all.find(item=>item.id===selectedItem);$('#activity-description').textContent=activity?.description||'';$('#activity-description').hidden=!activity?.description;
 const selectedEntries=occurrences(visibleEntries(all,store.entries),fromKey(selectedDay),selectedItem);$('#selected-count').textContent=selectedEntries.length+' '+(selectedEntries.length===1?'record':'records');$('#subtract-record').disabled=!selectedEntries.length;$('#add-record').disabled=selectedDay>today;
 if(!data.items.length){$('#chart').innerHTML='<p class="empty-chart">Add an icon to start.</p>';return}
 const {totals,maximum,grouped}=data;
 const bar=(height,color,value,label='')=>'<span class="bar-height" style="height:'+height+'%;--bar-color:'+color+'" title="'+esc(label)+'">'+(value?'<span class="bar-value">'+value+'</span>':'')+'<span class="bar-fill"></span></span>';
 $('#chart').innerHTML='<div class="plot '+view+'"><div class="y-axis" aria-hidden="true"><span>'+maximum+'</span><span>'+(maximum/2)+'</span><span>0</span></div><div class="plot-area"><div class="grid-lines" aria-hidden="true"><i></i><i></i><i></i></div><div class="bars" style="--days:'+data.days.length+'">'+data.days.map((day,index)=>{
  const date=dayKey(day),total=totals[index],segments=shown.filter(item=>data.count(item.id,day)),label=day.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+': '+total+' records'+(segments.length?', '+segments.map(item=>item.name+' '+data.count(item.id,day)).join(', '):''),dateLabel=view==='week'?'<span>'+esc(day.toLocaleDateString(undefined,{weekday:'short'}))+'</span><small>'+day.getDate()+'</small>':(day.getDate()===1||day.getDate()%5===0||date===selectedDay?String(day.getDate()):'');
  const bars=grouped?shown.map(item=>bar(data.count(item.id,day)/maximum*100,colorOf(item,all.indexOf(item)),data.count(item.id,day),item.name+': '+data.count(item.id,day))).join(''):'<span class="bar-height stacked" style="height:'+(total/maximum*100)+'%">'+'<span class="bar-fill">'+segments.map(item=>'<span class="bar-segment" style="height:'+(data.count(item.id,day)/total*100)+'%;background:'+colorOf(item,all.indexOf(item))+'"></span>').join('')+'</span></span>';
  return '<button class="bar-column '+(date===selectedDay?'selected ':'')+(date===today?'today':'')+'" data-day="'+date+'" aria-label="'+esc(label)+'" aria-pressed="'+(date===selectedDay)+'" '+(date>today?'disabled':'')+'><span class="bar-space '+(grouped?'grouped'+(shown.length>2?' multiple':''):'')+'">'+bars+'</span><span class="day-label">'+dateLabel+'</span></button>';
 }).join('')+'</div></div></div>';
 $('#chart').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{selectedDay=b.dataset.day;render()});
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;anchor=fromKey(selectedDay);try{localStorage.setItem('tracker-view',view)}catch{}render()});
$('#previous').onclick=()=>{anchor=shiftPeriod(anchor,view,-1);render()};$('#next').onclick=()=>{anchor=shiftPeriod(anchor,view,1);render()};$('#period').onclick=()=>{anchor=new Date();selectedDay=dayKey(Date.now());render()};
$('#selected-date').onchange=()=>{const date=$('#selected-date').value;if(!date||date>dayKey(Date.now()))return;selectedDay=date;anchor=fromKey(date);render()};
$('#add-record').onclick=()=>{const item=items().find(item=>item.id===selectedItem);if(item)record(item)};
$('#subtract-record').onclick=()=>{const entry=occurrences(store.entries,fromKey(selectedDay),selectedItem)[0];if(entry&&!store.dispatch({type:'delete',id:entry.id}))toast('Could not save. Please try again.')};

$('#edit-buttons').onclick=()=>{editingMode=!editingMode;render()};
function openButton(item=null){selectedColor=item?colorOf(item,items().indexOf(item)):palette.find(color=>!items().some(saved=>colorOf(saved)===color))||colorOf(null,items().length);renderColors();editing=item;draftId=item?.id||'custom_'+crypto.randomUUID();parts=item?(item.parts||[item.text||item.id]).map(key=>partFor(key,item)):[];$('#icon-description').value=item?.description??(item&&!item.parts&&item.text&&catalog.some(c=>c.emoji===item.text&&c.name!==item.name)?item.name:'');choiceLimit=24;$('#emoji-search').value='';$('#button-title').textContent=item?'Edit icon':'Choose an icon';$('#save-button').textContent=item?'Save':'Add';$('#hide-button').hidden=!item;$('#delete-icon').hidden=!item;$('#button-error').textContent='';picker();updateSelection();$('#button-dialog').showModal();$('#close-button').focus({preventScroll:true})}
function renderColors(){
 $('#color-choices').replaceChildren();for(const [index,color] of palette.entries()){const button=document.createElement('button');button.type='button';button.className='color-swatch';button.style.setProperty('--swatch',color);button.setAttribute('aria-label',['Green','Orange','Blue','Purple','Yellow','Red','Cyan','Pink'][index]);button.setAttribute('aria-pressed',String(color===selectedColor));button.onclick=()=>{selectedColor=color;renderColors()};$('#color-choices').append(button)}$('#custom-color').value=selectedColor;
}
$('#custom-color').oninput=()=>{selectedColor=$('#custom-color').value;renderColors()};
function partFor(key,stored){
 const saved=stored?.componentImages?.[key];
 const asset=key.startsWith('custom_')?items().find(item=>item.id===key):null;
 const name=asset?.name||iconNames.get(key)||key;
 return {key,name,image:saved||asset?.image,text:asset?.text||key};
}
function composition(parts){
 const cells=parts.map(part=>part.image&&/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+=*$/.test(part.image)?'<img class="personal-icon" src="'+esc(part.image)+'" alt="">':'<span>'+esc(part.text)+'</span>');
 return '<span class="composed-icon count-'+parts.length+'">'+cells.join('')+'</span>';
}
function updateSelection(){
 $('#save-button').disabled=!parts.length;
 const preview=$('#icon-preview');
 preview.innerHTML=composition(parts);
 [...preview.firstElementChild.children].forEach((cell,index)=>{
  const button=document.createElement('button');button.type='button';
  button.setAttribute('aria-label','Remove '+parts[index].name);button.title='Remove '+parts[index].name;
  cell.replaceWith(button);button.append(cell);
  button.onclick=()=>{parts.splice(index,1);updateSelection()};
 });
 $('#composition-count').textContent=parts.length?parts.length+' of 4 selected':'Choose up to 4 icons';
 $('#emoji-choices').querySelectorAll('[data-choice]').forEach(button=>{
  const active=parts.some(part=>part.key===button.dataset.choice);
  button.setAttribute('aria-pressed',String(active));button.disabled=!active&&parts.length===4;
 });
}
function selectIcon(key){
 const index=parts.findIndex(part=>part.key===key);
 if(index>=0)parts.splice(index,1);else if(parts.length<4)parts.push(partFor(key));
 updateSelection();
}
function picker(){
 const query=$('#emoji-search').value.trim(),all=items(),recent=choices(query,visibleEntries(all,store?.entries||[]),all.filter(item=>!item.hidden&&!item.deleted)),candidates=query?recent:[...recent,...catalog.map(item=>({...item,id:item.emoji}))],seen=new Set(),matches=candidates.filter(item=>{const asset=all.find(a=>a.id===item.id),key=asset?.image||asset?.text||item.emoji||item.id;if(asset?.parts?.length>1||seen.has(key))return false;seen.add(key);return true});$('#emoji-choices').replaceChildren();$('#picker-status').textContent=matches.length?'':'No icons found.';
 for(const choice of matches.slice(0,choiceLimit)){const asset=all.find(a=>a.id===choice.id),b=document.createElement('button');b.type='button';const key=asset?.parts?.length===1&&!asset.image?asset.parts[0]:asset?.text||choice.id;b.dataset.choice=key;b.setAttribute('aria-label',choice.name);b.innerHTML=renderIcon(choice.id,all);b.onclick=()=>selectIcon(key);$('#emoji-choices').append(b)}
 if(matches.length>choiceLimit){const more=document.createElement('button');more.type='button';more.className='more';more.textContent='Show more';more.onclick=()=>{choiceLimit+=24;picker()};$('#emoji-choices').append(more)}
 updateSelection();
}
$('#emoji-search').oninput=()=>{choiceLimit=24;picker()};$('#emoji-search').onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
async function thumbnail(source){
 const img=new Image();img.src=source;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=40;
 const scale=40/Math.max(img.width,img.height),width=img.width*scale,height=img.height*scale;
 canvas.getContext('2d').drawImage(img,(40-width)/2,(40-height)/2,width,height);
 return canvas.toDataURL('image/webp',0.75);
}
$('#button-form').onsubmit=async e=>{e.preventDefault();if(!parts.length)return;const description=$('#icon-description').value.trim(),name=description||parts.map(part=>part.name).join(' + ').slice(0,60);if(!editing&&items().filter(i=>!i.hidden).length>=200){$('#button-error').textContent='Your button list is full.';return}const dialogId=draftId;const chosen=parts.slice();let componentImages;
 if(chosen.length>1&&chosen.some(p=>p.image)){try{componentImages=Object.fromEntries(await Promise.all(chosen.filter(p=>p.image).map(async p=>[p.key,await thumbnail(p.image)])))}catch{$('#button-error').textContent='Could not load this image. Please try again.';return}}
 if(!$('#button-dialog').open||dialogId!==draftId||chosen.length!==parts.length||chosen.some((p,i)=>p!==parts[i]))return;
 const item={id:draftId,deleted:false,at:Date.now(),createdAt:editing?.createdAt||editing?.at||Date.now(),kind:'asset',name,hidden:false,color:selectedColor,description,...(componentImages?{componentImages}:{}),parts:parts.map(part=>part.key),...(parts.length===1&&parts[0].image?{image:parts[0].image}:{text:parts.length===1?parts[0].text:[...parts.map(p=>p.image?'◈':p.text).join(' ')].slice(0,30).join('')})};if(!library?.dispatch({type:'add',entry:item})){$('#button-error').textContent='Could not save. Please try again.';return}selectedItem=item.id;$('#button-dialog').close();render()};
$('#delete-icon').onclick=()=>{const item=editing;if(item&&library.dispatch({type:'add',entry:{...item,hidden:true,deleted:true,at:Date.now()}})){$('#button-dialog').close();toast('Icon deleted',()=>restoreIcon(item))}};
$('#hide-button').onclick=()=>{const item=editing;if(item&&library.dispatch({type:'add',entry:{...item,hidden:true,at:Date.now()}})){$('#button-dialog').close();toast('Icon hidden',()=>{if(library.dispatch({type:'add',entry:{...item,hidden:false,at:Date.now()}}))toast('Restored')})}};
$('#close-button').onclick=()=>$('#button-dialog').close();$('#button-dialog').addEventListener('close',()=>{editing=null});

function restoreIcon(item){if(items().filter(i=>!i.hidden&&!i.deleted).length>=200){toast('Your icon list is full.');return}if(library.dispatch({type:'add',entry:{...item,hidden:false,deleted:false,at:Date.now()}}))toast('Restored');else toast('Could not restore. Please try again.')}
function renderDeleted(){
 const removed=items().filter(item=>item.deleted);$('#deleted-icons').replaceChildren();
 for(const item of removed){const row=document.createElement('div');row.className='deleted-row';row.innerHTML=glyph(item);const button=document.createElement('button');button.textContent='Restore';button.setAttribute('aria-label','Restore '+item.name);button.onclick=()=>restoreIcon(item);row.append(button);$('#deleted-icons').append(row)}
 if(!removed.length)$('#deleted-icons').innerHTML='<p class="deleted-empty">No deleted icons.</p>';
}
addEventListener('tracker-restore',()=>{renderDeleted();$('#deleted-dialog').showModal()});$('#close-deleted').onclick=()=>$('#deleted-dialog').close();$('#deleted-dialog').addEventListener('close',()=>document.body.append($('#tracker-toast')));

function retry(){if(!user)return;store?.load();library?.load()}$('#retry').onclick=retry;
async function attach(account){
 if(store&&(account?.uid||'device')===(user?.uid||'device'))return;
 store?.stop();library?.stop();$('#button-dialog').close();$('#deleted-dialog').close();$('#tracker-toast').hidden=true;undoAction=null;user=account;editingMode=false;
 if(!account){syncStates.entries=syncStates.library='saved';store=deviceStore(render,status);library=archivedLibrary('device',null,render,s=>status(s,'library'));render();status('saved');return}
 const owner=account.uid,request=(path,options)=>{if(auth.user?.uid!==owner)throw Error('Account changed');return auth.api(path,options)},transport={get:async()=>(await(await request('entries')).json()).entries,send:op=>op.type==='add'?request('entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op.entry)}):request('entries/'+encodeURIComponent(op.id),{method:'DELETE'})};
 store=new Store(owner,transport,render,status);store.loaded=true;library=archivedLibrary(owner,request,render,s=>status(s,'library'));render();library.load();const current=store;await current.load();if(!current.active)return;
 let target=read('yekoom-device-transfer','');if(target==='pending'){target=owner;localStorage.setItem('yekoom-device-transfer',owner)}if(target===owner){const local=deviceStore(()=>{},()=>{}),localLibrary=archivedLibrary('device',null,()=>{},()=>{});if(await transferArchive(localLibrary,library)&&await transferDevice(local,current))localStorage.removeItem('yekoom-device-transfer')}
}
auth.watch(attach);document.addEventListener('auth-error',()=>status('error'));$('#account').onclick=()=>window.parent.lookInwardsExport?.(JSON.stringify({version:1,buttons:items(),entries:store?.entries||[]},null,2),'tracker.json');
addEventListener('online',retry);addEventListener('focus',retry);document.addEventListener('visibilitychange',()=>{if(!document.hidden){retry();render()}});addEventListener('beforeunload',event=>{if(store?.queue.length||library?.queue.length){event.preventDefault();event.returnValue=''}});
document.addEventListener('microsteps-deleting',()=>{store?.stop();library?.stop();$('#button-dialog').close()});
let lastDay=dayKey(Date.now());setInterval(()=>{const today=dayKey(Date.now());if(today!==lastDay){lastDay=today;render()}},60000);
