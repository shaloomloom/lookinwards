import {watchAccount,authReady,signIn,openAccount,account} from './shared.js';
import {InputNavigation,inputTypes} from './input-navigation.js';
import {collectAllData} from './all-data-export.js';
const $=selector=>document.querySelector(selector),panels=$('#input-panels'),menu=$('.yk-menu-panel');
let owner=null,navigation=null,frame=null,editing=null,clickTimer,exportBusy=false;
const frames=new Map(),autoMade=new Set();
const sectionList=document.createElement('nav');sectionList.className='inwards-sections';sectionList.setAttribute('aria-label','Your sections');
const addSection=document.createElement('button');addSection.className='inwards-add-section';addSection.textContent='+ Add section';addSection.onclick=()=>editSection();
const menuStatus=document.createElement('p');menuStatus.className='inwards-menu-status';menuStatus.setAttribute('role','status');
const refreshSections=document.createElement('button');refreshSections.className='inwards-refresh';refreshSections.textContent='Retry';refreshSections.hidden=true;refreshSections.onclick=()=>navigation?.load();
const deletedIcons=document.createElement('button');deletedIcons.className='inwards-deleted-icons';deletedIcons.textContent='Deleted icons';deletedIcons.hidden=true;deletedIcons.onclick=()=>{closeMenu();frame?.contentWindow?.dispatchEvent(new Event('tracker-restore'))};
const deletedSections=document.createElement('button');deletedSections.className='inwards-deleted-sections';deletedSections.textContent='Deleted sections';deletedSections.onclick=()=>{closeMenu();$('#restore-input-error').textContent='';renderDeletedSections();restoreDialog.showModal()};
const restoreDialog=document.createElement('dialog');restoreDialog.id='input-restore-dialog';restoreDialog.setAttribute('aria-labelledby','input-restore-title');restoreDialog.innerHTML='<header><h2 id="input-restore-title">Deleted sections</h2><button type="button" aria-label="Close deleted sections" autofocus>×</button></header><div id="deleted-section-list"></div><p id="restore-input-error" role="alert"></p>';restoreDialog.querySelector('header button').onclick=()=>{restoreDialog.close();showMenu()};document.body.append(restoreDialog);
menu.querySelector('h2').textContent='Your profile';
menu.querySelector('.yk-account').before(sectionList,addSection,menuStatus,refreshSections);
menu.querySelector('.yk-feedback').hidden=true;
const downloadButton=menu.querySelector('.yk-diary-settings');downloadButton.textContent='Download all data';downloadButton.onclick=downloadAll;downloadButton.after(deletedIcons,deletedSections);
function closeMenu(){$('.yk-close').click();$('#inwards-account').focus()}
function renderTabs(state){
 const tabs=$('#input-tabs');tabs.replaceChildren(...state.visible.map(item=>{const b=document.createElement('button');b.type='button';b.textContent=item.name;b.dir='auto';if(item.id===state.active)b.setAttribute('aria-current','page');b.onclick=()=>state.select(item.id);return b}));
 tabs.querySelector('[aria-current]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});

}
function guestMain(state){
 const key='lookinwards-appreciation-main:'+state.owner;let id=localStorage.getItem(key);
 if(!id){id=state.visible.find(i=>i.type==='appreciation')?.id;if(id)try{localStorage.setItem(key,id)}catch{}}
 return id;
}
function renderNavigation(state){
 if(state!==navigation)return;
 sectionList.replaceChildren();
 for(const item of state.visible){
  const row=document.createElement('div');row.className='inwards-section-row';
  const button=document.createElement('button');button.type='button';button.className='inwards-section';button.textContent=item.name;button.title='Double-click to rename or delete';button.setAttribute('aria-label','Open '+item.name);button.dataset.type=item.type;
  if(item.id===state.active)button.setAttribute('aria-current','page');
  button.onclick=()=>{clearTimeout(clickTimer);clickTimer=setTimeout(()=>{state.select(item.id);closeMenu()},230)};
  button.ondblclick=event=>{event.preventDefault();clearTimeout(clickTimer);editSection(item)};
  button.onkeydown=event=>{if(event.key==='F2'){event.preventDefault();clearTimeout(clickTimer);editSection(item)}};
  const edit=document.createElement('button');edit.type='button';edit.className='inwards-section-action';edit.textContent='Edit';edit.setAttribute('aria-label','Edit '+item.name);edit.disabled=state.busy;edit.onclick=()=>editSection(item);
  const remove=document.createElement('button');remove.type='button';remove.className='inwards-section-action inwards-section-remove';remove.textContent='Delete';remove.setAttribute('aria-label','Delete '+item.name);remove.disabled=state.busy;remove.onclick=()=>removeSection(item);
  row.append(button,edit,remove);sectionList.append(row);
 }
 renderTabs(state);
 addSection.disabled=state.busy;refreshSections.hidden=!state.error;menuStatus.textContent=state.error||(state.busy?'Loading…':'');
 const current=state.visible.find(item=>item.id===state.active);
 if(current){
  if(!frames.has(current.id)){const child=document.createElement('iframe');child.id='panel-'+current.id;child.title=current.name;child.src=('/'+current.type+'/index.html')+'?input='+encodeURIComponent(current.id);
   // One section keeps the entries saved before there could be several. The server marks it when signed in.
   if(current.main||(!state.request&&guestMain(state)===current.id))child.src+='&main=1';frames.set(current.id,child);panels.append(child)}
  const previousFrame=frame;frame=frames.get(current.id);frame.title=current.name;
  for(const [id,child] of frames)child.hidden=id!==current.id;
  if(previousFrame!==frame)frame.contentWindow?.dispatchEvent(new Event('focus'));
  history.replaceState(null,'','#'+current.id);
 }else{frame=null;for(const child of frames.values())child.hidden=true;history.replaceState(null,'',location.pathname)}
 deletedIcons.hidden=current?.type!=='tracker';
 deletedSections.disabled=state.busy;if(restoreDialog.open)renderDeletedSections();
 document.body.toggleAttribute('data-inputs-loading',false);$('#input-tabs').setAttribute('aria-busy','false');panels.setAttribute('aria-busy','false');
 if(!current&&state.loaded&&!state.busy&&!state.error&&!state.inputs.some(i=>i.type==='memor')&&!autoMade.has(state.owner)){autoMade.add(state.owner);state.change('POST',{id:crypto.randomUUID(),name:'Time',type:'memor'}).catch(()=>{})}
 $('#input-startup').hidden=!!current||state.busy;$('#input-startup span').textContent='Nothing here yet.';$('#input-retry').textContent='Add a section';$('#input-retry').onclick=()=>editSection();
}
async function authenticated(path,options={},expected=owner){
 const user=account;if(!user||user.uid!==expected)throw Error('Account changed.');
 const token=await user.getIdToken();if(owner!==expected)throw Error('Account changed.');
 const response=await fetch(path,{...options,headers:{Authorization:'Bearer '+token,...options.headers},signal:AbortSignal.timeout(25000)});
 if(owner!==expected)throw Error('Account changed.');const result=await response.json();if(!response.ok)throw Error(result.error||'Could not save. Please try again.');return result;
}
function session(user){
 const next=user?.uid||'device';if(owner===next)return;owner=next;navigation?.stop();clearTimeout(clickTimer);frames.clear();panels.replaceChildren();frame=null;$('#input-dialog').close();$('#input-remove-dialog').close();restoreDialog.close();
 navigation=new InputNavigation(next,localStorage,user?(method,input)=>authenticated('/api/inputs'+(method==='GET'?'?include_deleted=1':''),{method,...(input?{headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{})},next):null,renderNavigation);
 renderNavigation(navigation);navigation.load();
}
function showMenu(){openAccount();if(navigation)renderNavigation(navigation)}
$('#inwards-account').onclick=showMenu;
function renderDeletedSections(){
 const list=$('#deleted-section-list');list.replaceChildren();
 if(!navigation?.deleted.length){const empty=document.createElement('p');empty.className='inwards-deleted-empty';empty.textContent='No deleted sections.';list.append(empty);return}
 for(const item of navigation.deleted){
  const row=document.createElement('div');row.className='inwards-restore-row';const label=document.createElement('div'),name=document.createElement('span');name.textContent=item.name;label.append(name);
  const button=document.createElement('button');button.type='button';button.textContent='Restore';button.setAttribute('aria-label','Restore '+item.name);button.disabled=navigation.busy;button.onclick=async()=>{const current=navigation;$('#restore-input-error').textContent='';try{await current.change('PUT',{id:item.id});if(current===navigation){restoreDialog.close();$('#inwards-account').focus()}}catch(error){if(current===navigation){$('#restore-input-error').textContent=error.message;renderDeletedSections()}}};row.append(label,button);list.append(row);
 }
}
const nameWords=['Meadow','Harbor','Pebble','Willow','Lantern','Ember','Juniper','River','Clover','Dune','Maple','Cove','Moss','Fig','Sparrow','Cedar','Tide','Poppy','Linen','Orchard','Heron','Fern','Amber','Drift','Olive','Comet'];
const randomName=()=>{const used=new Set(navigation.inputs.map(i=>i.name)),free=nameWords.filter(w=>!used.has(w)),list=free.length?free:nameWords;return list[Math.floor(Math.random()*list.length)]};
function editSection(item=null){
 if(!navigation||navigation.busy)return;clearTimeout(clickTimer);editing=item;closeMenu();$('#input-form').reset();$('#input-name').value=item?.name||'Time';$('#input-dialog h2').textContent=item?'Edit section':'Add section';$('#input-dialog h2').hidden=!item;$('#input-form fieldset').hidden=true;$('#input-delete').hidden=!item;$('#input-save').textContent=item?'Save':'Add';$('#input-error').textContent='';$('#input-dialog').showModal();$('#input-cancel').focus();
}
function removeSection(item){if(!navigation||navigation.busy||!item)return;clearTimeout(clickTimer);editing=item;closeMenu();$('#input-remove-name').textContent=item.name;$('#input-dialog').close();$('#input-remove-error').textContent='';$('#input-remove-dialog').showModal();$('#remove-input-cancel').focus()}
$('#input-cancel').onclick=()=>$('#input-dialog').close();
$('#input-form').onsubmit=async event=>{
 event.preventDefault();const current=navigation,type=editing?.type||'memor';
 const item=editing?{id:editing.id,name:$('#input-name').value.trim()||editing.name}:{id:crypto.randomUUID(),name:$('#input-name').value.trim()||'Time',type};
 $('#input-save').disabled=true;$('#input-error').textContent='';
 try{await current.change(editing?'PATCH':'POST',item);if(current===navigation)$('#input-dialog').close()}catch(error){if(current===navigation)$('#input-error').textContent=error.message}finally{$('#input-save').disabled=false}
};
$('#input-delete').onclick=()=>removeSection(editing);
$('#remove-input-cancel').onclick=()=>$('#input-remove-dialog').close();
$('#remove-input-confirm').onclick=async()=>{const current=navigation,item=editing;if(!item)return;$('#remove-input-confirm').disabled=true;try{await current.change('DELETE',{id:item.id});if(current===navigation){$('#input-remove-dialog').close();frames.get(item.id)?.remove();frames.delete(item.id)}}catch(error){if(current===navigation)$('#input-remove-error').textContent=error.message}finally{$('#remove-input-confirm').disabled=false}};
async function downloadAll(){
 if(exportBusy)return;const current=owner,user=account;exportBusy=true;downloadButton.disabled=true;downloadButton.textContent='Preparing download…';
 try{const data=await collectAllData({storage:localStorage,user,request:()=>authenticated('/api/export-all',{},current),isCurrent:()=>owner===current});window.lookInwardsExport(JSON.stringify(data,null,2),'look-inwards-all-data.json');downloadButton.textContent='Download all data'}
 catch(error){downloadButton.textContent='Retry download';menuStatus.textContent=error.message||'Could not download all data. Please try again.'}
 finally{exportBusy=false;downloadButton.disabled=false}
}
window.lookInwardsExport=(data,name)=>{if(window.ReactNativeWebView){const reader=new FileReader();reader.onload=()=>window.ReactNativeWebView.postMessage(JSON.stringify({type:'export',data:reader.result}));reader.readAsDataURL(new Blob([data],{type:'application/json'}));return}const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
const themeButton=$('#inwards-theme');
function renderTheme(){const dark=document.documentElement.dataset.theme==='dark';themeButton.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');themeButton.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M20.5 13a8.5 8.5 0 0 1-9.5-9.5A8.5 8.5 0 1 0 20.5 13Z"/>')+'</svg>'}
 themeButton.onclick=()=>document.dispatchEvent(new Event('theme-toggle'));document.addEventListener('themechange',renderTheme);renderTheme();
watchAccount(user=>{session(user);const label=menu.querySelector('.yk-account');if(label&&!user)label.textContent='Saved on this device';menu.querySelector('.inwards-apple')?.remove();if(!user&&window.lookInwardsNative?.providers?.includes('apple')){const button=document.createElement('button');button.className='inwards-apple';button.textContent='Continue with Apple';button.onclick=()=>signIn('apple').catch(error=>{label.textContent=error.message});menu.querySelector('.yk-login').before(button)}});
authReady.catch(()=>{$('#input-startup span').textContent='Could not load your account.';$('#input-startup').hidden=false;$('#input-retry').textContent='Retry';$('#input-retry').onclick=()=>location.reload()});
addEventListener('focus',()=>frame?.contentWindow?.dispatchEvent(new Event('focus')));
