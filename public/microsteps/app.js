import {symbol,escape as esc} from './symbols.js';
import {Store,deviceStore,transferDevice} from './store.js';
import {dayKey,monthDays,shiftPeriod} from './dates.js';
import {bindSwipe} from './swipe.js';
import {MAX_TEXT,cleanText,validText,entryText,matchesText,recentTexts} from './text-log.js';
import {archivedLibrary,transferArchive} from './legacy-storage.js';
import {celebrate} from './celebrate.js';

const $=s=>document.querySelector(s),setting=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const preview=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('preview');
let auth=null,user=null,store=null,archive=null,authBroken=false,toastTimer,undoEntry=null;
let view='feed',selectedDay=dayKey(Date.now()),periodDate=new Date(),query='',searchOpen=false,firstComposer=false,editing=null;
let draft=setting('yekoom-text-draft:device',''),showTimestamps=setting('yekoom-timestamps','0')==='1';
const rows=new Map(),input=$('#entry-text');
const day=at=>new Date(at).toLocaleDateString('en-GB'),time=at=>new Date(at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false});
const tactile=()=>{try{navigator.vibrate?.(8)}catch{}};
const scrollToLatest=(smooth=false)=>requestAnimationFrame(()=>$('#main').scrollTo({top:0,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'}));
for(const [id,name] of [['retry','sync'],['account','user'],['filter','search'],['search-symbol','search'],['close-search','close'],['add','plus'],['cancel','close'],['undo','undo'],['timestamps','clock'],['previous-period','left'],['next-period','right']])$('#'+id).innerHTML=symbol(name);
document.querySelectorAll('[data-view]').forEach(b=>{b.textContent=b.dataset.view==='month'?'Monthly':'List';b.onclick=()=>{view=b.dataset.view;selectedDay=dayKey(Date.now());periodDate=new Date();render();scrollToLatest()}});
function setTimestamps(){const app=$('.app');app.classList.toggle('show-timestamps',showTimestamps);$('#timestamps').setAttribute('aria-pressed',String(showTimestamps));$('#timestamps').setAttribute('aria-label',showTimestamps?'Hide timestamps':'Show timestamps')}
setTimestamps();$('#timestamps').onclick=()=>{showTimestamps=!showTimestamps;try{localStorage.setItem('yekoom-timestamps',showTimestamps?'1':'0')}catch{}setTimestamps()};
function setThemeControl(){const dark=document.documentElement.dataset.theme==='dark';$('#theme').innerHTML=symbol(dark?'sun':'moon');$('#theme').setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');$('#theme').setAttribute('aria-pressed',String(dark))}
setThemeControl();document.addEventListener('themechange',setThemeControl);$('#theme').onclick=()=>document.dispatchEvent(new Event('theme-toggle'));
$('#previous-period').onclick=()=>{periodDate=shiftPeriod(periodDate,view,-1);selectedDay=dayKey(periodDate);render()};
$('#next-period').onclick=()=>{periodDate=shiftPeriod(periodDate,view,1);selectedDay=dayKey(periodDate);render()};
$('#period').onclick=()=>{periodDate=new Date();selectedDay=dayKey(periodDate);render()};

function toast(name,label,undo=null){
 const notice=$('#toast'),duration=undo?3000:2500;clearTimeout(toastTimer);notice.getAnimations().forEach(a=>a.cancel());
 $('#toast span').hidden=!!undo;$('#toast span').innerHTML=undo?'':`${symbol(name)}<span>${esc(label)}</span>`;
 notice.classList.toggle('undo-only',!!undo);notice.hidden=false;notice.setAttribute('aria-label',label);undoEntry=undo;$('#undo').hidden=!undo;
 notice.animate([{opacity:1,offset:0},{opacity:1,offset:.5},{opacity:0,offset:1}],{duration,fill:'forwards'});
 toastTimer=setTimeout(()=>{notice.hidden=true;undoEntry=null},duration);
}
const syncStates={entries:'saved',archive:'saved'};
function status(value,channel='entries'){
 syncStates[channel]=value;const states=Object.values(syncStates),s=states.includes('error')?'error':states.includes('saving')?'saving':states.includes('loading')?'loading':'saved';
 $('#retry').hidden=s!=='error';$('#sync').className=s;$('#sync').setAttribute('aria-label',s==='error'?'Could not sync':s==='saving'?'Saving':s==='loading'?'Loading':'All changes saved');
 if(s==='error')toast('cloud','Couldn’t sync. Your entries are saved here.');
}
function retrySync(){store?.load();archive?.load()}
$('#retry').onclick=retrySync;
function closeSwipes(except=null,scrolling=false){for(const record of rows.values())if(record.rail!==except)record.closeSwipe(scrolling)}
$('#main').addEventListener('scroll',()=>closeSwipes(null,true),{passive:true});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.entry-rail'))closeSwipes()},{passive:true});
function createRow(e){
 const text=entryText(e),rail=document.createElement('div');rail.className='entry-rail';rail.dataset.entry=e.id;
 const track=document.createElement('div');track.className='entry-track';
 const row=document.createElement('button');row.className='entry';row.setAttribute('aria-description','Swipe left for edit and delete. Keyboard: left arrow reveals, right arrow closes.');row.setAttribute('aria-expanded','false');
 const actions=document.createElement('div');actions.className='entry-actions';
 const pencil=document.createElement('button');pencil.className='edit-button';pencil.innerHTML=symbol('pen');
 const trash=document.createElement('button');trash.className='delete-button';trash.innerHTML=symbol('trash');
 const record={rail,row,pencil,trash,entry:e};pencil.onclick=()=>editEntry(record.entry);trash.onclick=()=>remove(record.entry);
 actions.append(pencil,trash);track.append(row);rail.append(actions,track);record.closeSwipe=bindSwipe(rail,track,row,[pencil,trash],()=>closeSwipes(rail));updateRow(record,e);return record;
}
function updateRow(record,e){
 const text=entryText(e);record.entry=e;record.text=text;
 record.row.setAttribute('aria-label',`${text}, ${day(e.at)}, ${time(e.at)}`);
 record.row.innerHTML=`<span class="entry-body"><span class="entry-text" dir="auto">${esc(text)}</span><time datetime="${new Date(e.at).toISOString()}">${day(e.at)} · ${time(e.at)}</time></span>`;
 record.pencil.setAttribute('aria-label','Edit '+text);record.trash.setAttribute('aria-label','Delete '+text);
}
function renderCalendar(entries){
 $('#calendar').hidden=view==='feed';$('.app').classList.toggle('calendar-view',view!=='feed');document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));if(view==='feed')return;
 const dates=monthDays(periodDate),counts=new Map();for(const e of entries){const k=dayKey(e.at);counts.set(k,(counts.get(k)||0)+1)}
 $('#period').textContent=`${String(periodDate.getMonth()+1).padStart(2,'0')} / ${periodDate.getFullYear()}`;
 $('#calendar-days').innerHTML=dates.map(d=>{const key=dayKey(d),count=counts.get(key)||0;return `<button data-day="${key}" aria-label="${esc(d.toLocaleDateString('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'}))}, ${count} moments" aria-pressed="${selectedDay===key}" class="${key===dayKey(Date.now())?'today ':''}${d.getMonth()!==periodDate.getMonth()?'outside':''}"><span>${d.getDate()}</span><i class="${count?'has-entries':''}"></i></button>`}).join('');
 $('#calendar-days').querySelectorAll('button').forEach(b=>b.onclick=()=>{selectedDay=b.dataset.day;render()});
}
function render(){
 const entries=store?.entries||[],filtered=entries.filter(e=>matchesText(entryText(e),query));renderCalendar(filtered);
 const shown=view==='feed'?filtered:filtered.filter(e=>dayKey(e.at)===selectedDay),wanted=new Set(shown.map(e=>e.id));
 for(const [id,record] of rows)if(!wanted.has(id)){record.rail.remove();rows.delete(id)}
 const timeline=$('#timeline');shown.forEach((e,i)=>{let record=rows.get(e.id);if(!record){record=createRow(e);rows.set(e.id,record)}else if(record.text!==entryText(e)||record.entry.at!==e.at){record.closeSwipe();updateRow(record,e)}if(timeline.children[i]!==record.rail)timeline.insertBefore(record.rail,timeline.children[i]||null)});
 $('#empty').hidden=shown.length>0||(!query&&view==='feed');$('.app').classList.toggle('empty',!shown.length);$('#empty-message').textContent=query?'No matching entries.':view==='feed'?'':'Nothing logged on this day.';
 $('#filter').setAttribute('aria-pressed',String(searchOpen));if($('#sheet').open&&!$('#sheet').classList.contains('compact'))renderRecent();
}
function setSearch(open){searchOpen=open;$('#search-bar').hidden=!open;if(!open){query='';$('#history-search').value=''}render();if(open)$('#history-search').focus()}
$('#filter').onclick=()=>setSearch(!searchOpen);$('#close-search').onclick=()=>setSearch(false);
$('#history-search').oninput=e=>{query=e.target.value;closeSwipes();render();scrollToLatest()};
$('#history-search').onkeydown=e=>{if(e.key==='Escape')setSearch(false);if(e.key==='Enter')e.target.blur()};

function persistDraft(){try{localStorage.setItem('yekoom-text-draft:'+(user?.uid||'device'),draft)}catch{}$('#add').classList.toggle('has-draft',!!cleanText(draft))}
function updateDraft(){if(!editing){draft=input.value;persistDraft()}$('#save').disabled=!validText(input.value);$('#character-count').textContent=`${input.value.length} / ${MAX_TEXT}`;$('#character-count').hidden=input.value.length<140;renderRecent()}
function renderRecent(){
 if(editing){$('#reuse').hidden=true;return}
 const choices=recentTexts(store?.entries||[]),root=$('#recent-texts');$('#reuse').hidden=!choices.length;root.style.height=Math.min(choices.length,3)*44+'px';
 const signature=JSON.stringify(choices);if(root.dataset.choices===signature)return;root.dataset.choices=signature;root.replaceChildren();
 for(const text of choices){const b=document.createElement('button');b.type='button';b.className='reuse-entry';b.setAttribute('aria-label','Use again: '+text);b.innerHTML=`<span dir="auto">${esc(text)}</span>${symbol('undo')}`;b.onclick=()=>{firstComposer=false;input.value=text;updateDraft();input.focus();input.setSelectionRange(text.length,text.length)};root.append(b)}
 root.scrollTop=0;
}
function open(){closeSwipes();if(!$('#sheet').open)$('#sheet').showModal()}
function close(){$('#sheet').close()}
$('#cancel').onclick=close;
$('#sheet').onclick=e=>{if(e.target===$('#sheet')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
function compose(focus=true){
 editing=null;$('#sheet').classList.remove('compact');$('#sheet-title').textContent='New entry';$('#save').textContent='Log';$('#save').setAttribute('aria-label','Save moment');$('#save').hidden=false;$('#composer').hidden=false;$('#sheet-extra').hidden=true;input.value=draft;updateDraft();open();if(focus)input.focus();
}
function editEntry(entry){
 editing=entry.id;firstComposer=false;$('#sheet').classList.remove('compact');$('#sheet-title').textContent='Edit entry';$('#save').textContent='Save';$('#save').setAttribute('aria-label','Save changes');$('#save').hidden=false;$('#composer').hidden=false;$('#sheet-extra').hidden=true;input.value=entryText(entry);updateDraft();open();input.focus();input.setSelectionRange(input.value.length,input.value.length);
}
$('#sheet').addEventListener('close',()=>{editing=null;input.value=draft});
input.oninput=()=>{firstComposer=false;updateDraft()};
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();saveLog()}};
function add(){firstComposer=false;compose()}
$('#add').onclick=add;$('#empty-action').onclick=add;
function saveLog(){
 if(!validText(input.value))return;
 if(editing){
  if(!store?.entries.some(e=>e.id===editing)){close();toast('info','This entry is no longer available.');return}
  if(store.dispatch({type:'edit',id:editing,text:cleanText(input.value)})){editing=null;close();tactile()}
  else toast('info','Could not save. Please check device storage.');return;
 }
 const entry={id:crypto.randomUUID(),at:Date.now(),text:cleanText(draft)};
 if(store?.dispatch({type:'add',entry})){draft='';input.value='';persistDraft();firstComposer=false;close();setSearch(false);view='feed';render();scrollToLatest(true);tactile();celebrate()}
 else toast('info','Could not save. Please check device storage.');
}
$('#save').onclick=saveLog;
function remove(e){if(store?.dispatch({type:'delete',id:e.id})){toast('undo','Entry deleted. Undo is available.',e);tactile()}}
$('#undo').onclick=()=>{if(undoEntry&&store?.dispatch({type:'add',entry:undoEntry}))toast('undo','Entry restored.')};
async function signIn(){try{if(!auth||authBroken){toast('info','Sign-in is unavailable. Your entries are saved here.');return}localStorage.setItem('yekoom-device-transfer','pending');await auth.login();if($('#sheet').classList.contains('compact'))close()}catch{toast('info','Sign-in could not finish. Your entries are safe.')}}
$('#account').onclick=()=>{
 $('#sheet').classList.add('compact');$('#sheet-title').textContent='Account';$('#save').hidden=true;$('#composer').hidden=true;$('#sheet-extra').hidden=false;
 $('#sheet-extra').innerHTML=`<div class="account-actions"><button id="export" aria-label="Download your log">${symbol('download')}</button>${user?`<button id="signout" aria-label="Sign out">${symbol('logout')}</button>`:`<button id="connect" aria-label="Sign in with Google and sync device logs">${symbol('google')}</button>`}</div>`;
 $('#export').onclick=()=>{const data=JSON.stringify({version:1,entries:store?.entries||[],library:archive?.entries||[]},null,2);if(window.parent.lookInwardsExport){window.parent.lookInwardsExport(data,'microsteps.json');return}const blob=new Blob([data],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='yekoom.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('download','Log downloaded.')};
 if($('#connect'))$('#connect').onclick=signIn;
 if($('#signout'))$('#signout').onclick=async()=>{if(store?.queue.length||archive?.queue.length){toast('cloud','Sync changes before signing out.');store?.flush();archive?.flush();return}try{if(preview)return;await auth.logout();close()}catch{toast('info','Sign-out failed. Please try again.')}};open();
};
async function attach(u){
 if((u?.uid&&user?.uid===u.uid)||(!u&&!user&&store?.uid==='device'))return;
 if(editing){editing=null;close()}
 const deviceDraft=!user&&u&&$('#sheet').open&&!$('#sheet').classList.contains('compact')?draft:'';
 store?.stop();archive?.stop();syncStates.archive='saved';status('saved');user=u;query='';searchOpen=false;$('#search-bar').hidden=true;$('#history-search').value='';rows.clear();$('#timeline').replaceChildren();
 draft=setting('yekoom-text-draft:'+(u?.uid||'device'),'')||deviceDraft;input.value=draft;persistDraft();
 if($('#sheet').open&&$('#sheet').classList.contains('compact'))close();$('#sheet-extra').replaceChildren();
 $('#account').classList.toggle('signed-in',!!u);$('#account').setAttribute('aria-label',u?'Account and export':'Device storage, export and optional Google sync');
 if(!u){store=deviceStore(render,status);archive=archivedLibrary('device',null,()=>{},s=>status(s,'archive'));render();updateDraft();return}
 const uid=u.uid,request=async(path,opts={})=>{if(auth.user?.uid!==uid)throw Error();return auth.api(path,opts)};
 const transport={get:async()=>(await(await request('entries')).json()).entries,send:async op=>op.type==='add'?request('entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op.entry)}):op.type==='edit'?request('entries/'+encodeURIComponent(op.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:op.text})}):request('entries/'+encodeURIComponent(op.id),{method:'DELETE'})};
 const account=new Store(uid,transport,render,status);store=account;archive=archivedLibrary(uid,request,()=>{},s=>status(s,'archive'));archive.load();account.loaded=true;render();updateDraft();await account.load();
 if(!account.active)return;if(firstComposer&&account.entries.length){close();firstComposer=false}
 let target=setting('yekoom-device-transfer','');if(target==='pending'){target=uid;localStorage.setItem('yekoom-device-transfer',uid)}
 if(target===uid){const local=deviceStore(()=>{},()=>{}),localArchive=archivedLibrary('device',null,()=>{},()=>{});if(await transferArchive(localArchive,archive)&&await transferDevice(local,account))localStorage.removeItem('yekoom-device-transfer')}
}
addEventListener('online',retrySync);
addEventListener('focus',retrySync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&store){if(store.queue.length)store.flush();else store.load();archive?.load()}});
addEventListener('beforeunload',e=>{if((store?.active&&store?.queue.length)||(archive?.active&&archive?.queue.length)){e.preventDefault();e.returnValue=''}});
// Keep the compact composer above a mobile keyboard, including iOS overlays.
function keyboardViewport(){const v=window.visualViewport;if(!v)return;document.documentElement.style.setProperty('--visual-height',v.height+'px');document.documentElement.style.setProperty('--keyboard-gap',Math.max(0,innerHeight-v.height-v.offsetTop)+'px')}
window.visualViewport?.addEventListener('resize',keyboardViewport);window.visualViewport?.addEventListener('scroll',keyboardViewport);keyboardViewport();
store=deviceStore(render,status);archive=archivedLibrary('device',null,()=>{},s=>status(s,'archive'));persistDraft();render();

if(!preview){import('./auth.js').then(a=>{auth=a;a.watch(attach)}).catch(()=>{authBroken=true});document.addEventListener('auth-error',()=>{authBroken=true})}


document.addEventListener('microsteps-deleting',()=>{store?.stop();archive?.stop();undoEntry=null;draft='';});
