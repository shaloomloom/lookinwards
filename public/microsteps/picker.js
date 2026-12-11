import {catalog,iconName,renderIcon,favoritesOf,MAX_CUSTOM} from './icon-library.js';
import {matchesEmoji,searchScore} from './emoji-search.js';
import {mountCreator} from './icon-creator.js';
import {symbol} from './symbols.js';

const starter=['☕','💧','🍽️','🚿','🛏️','🚶','📖','💻','🧘','📞','👥','💛','🙏','🌱','👣','🧭','⏸️','🔄','🛑','🪢','🪨','🛡️','👁️','🏳️'];
const $=s=>document.querySelector(s);
export function createPicker({selection,entries,assets,library,toggle,put,notice}){
 let collection='suggested',query='',filterMode=false,destroyCreator=null,context=null;
 const root=$('#picker'),toolbar=$('#picker-tools');
 const makeButton=(label,icon,fn)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.innerHTML=symbol(icon);b.onclick=fn;return b};
 function clearCreator(){destroyCreator?.();destroyCreator=null;root.classList.remove('creating')}
 function initialize(filter=false){
  clearCreator();filterMode=filter;query='';context=null;if(collection==='create')collection='mine';
  toolbar.replaceChildren();toolbar.hidden=false;
  const nav=document.createElement('nav');nav.className='picker-tabs';nav.setAttribute('aria-label','Icon collections');
  if(!filter)for(const [id,label,icon] of [['suggested','Suggested icons','spark'],['all','All icons','grid'],['selected','Selected collection','star'],['mine','My icons','user'],['create','Create an icon','plus']]){
   const b=makeButton(label,icon,()=>{collection=id;query='';search.value='';context=null;render(true)});b.dataset.collection=id;nav.append(b);
  }
  const searchRow=document.createElement('div');searchRow.className='picker-search';searchRow.innerHTML=symbol('search');
  const search=document.createElement('input');search.type='search';search.autocomplete='off';search.setAttribute('aria-label','Search activities or emojis');search.enterKeyHint='done';search.oninput=()=>{query=search.value;context=null;render(true)};search.onkeydown=e=>{if(e.key==='Enter')search.blur()};searchRow.append(search);
  toolbar.append(nav,searchRow);render(true);
 }
 function render(reset=false){
  clearCreator();root.replaceChildren();
  toolbar.querySelectorAll('[data-collection]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.collection===collection)));
  toolbar.querySelector('.picker-search').hidden=collection==='create'&&!filterMode;
  if(collection==='create'&&!filterMode){
   root.classList.add('creating');destroyCreator=mountCreator(root,{assets,onCreate:a=>{
    if(assets().filter(a=>!a.hidden).length>=MAX_CUSTOM){notice('archive','Remove an icon from Mine before creating more.');return false}
    if(!put(a))return false;put({id:'favorite:'+a.id,kind:'favorite',at:Date.now(),icon:a.id,value:true});toggle(a.id);collection='mine';render(true);return true;
   },notice});return;
  }
  const personal=assets(),counts=new Map();for(const e of entries())for(const id of new Set(e.icons))counts.set(id,(counts.get(id)||0)+1);
  const favorites=favoritesOf(library()),used=[...new Set(entries().flatMap(e=>e.icons))];
  const candidates=new Map([...catalog.map(i=>[i.emoji,{...i,id:i.emoji}]),...personal.filter(a=>!a.hidden).map(a=>[a.id,{id:a.id,name:a.name,emoji:a.text||'',group:'Mine',keywords:[]}])]);
  for(const id of [...used,...selection()])if(!candidates.has(id)&&(!personal.find(a=>a.id===id)?.hidden||filterMode||selection().includes(id)))candidates.set(id,{id,name:iconName(id,personal),emoji:id,keywords:[]});
  let ids;
  if(filterMode)ids=used;
  else if(collection==='mine')ids=personal.filter(a=>!a.hidden).map(a=>a.id);
  else if(collection==='selected')ids=[...favorites].filter(id=>candidates.has(id));
  else if(collection==='suggested'&&!query)ids=[...new Set([...used.sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0)),...favorites,...starter])].slice(0,60);
  else ids=[...candidates.keys()];
  let choices=ids.map(id=>candidates.get(id)).filter(Boolean).filter(i=>matchesEmoji(i,query));
  if(query)choices.sort((a,b)=>searchScore(b,query)-searchScore(a,query)||(counts.get(b.id)||0)-(counts.get(a.id)||0));
  if(context){
   const bar=document.createElement('div');bar.className='picker-context';const icon=document.createElement('span');icon.innerHTML=renderIcon(context,personal);bar.append(icon);
   const pinned=favorites.has(context),pin=makeButton(pinned?'Remove from Selected':'Add to Selected','star',()=>{if(put({id:'favorite:'+context,kind:'favorite',at:Date.now(),icon:context,value:!pinned})){context=null;render()}});pin.setAttribute('aria-pressed',String(pinned));bar.append(pin);
   const asset=personal.find(a=>a.id===context);if(asset)bar.append(makeButton('Remove icon from Mine; existing logs stay','trash',()=>{const id=asset.id;if(put({...asset,hidden:true,at:Date.now()})){put({id:'favorite:'+id,kind:'favorite',at:Date.now(),icon:id,value:false});context=null;render()}}));
   bar.append(makeButton('Close icon actions','close',()=>{context=null;render()}));root.append(bar);
  }
  for(const item of choices){
   const b=document.createElement('button');b.type='button';b.dataset.icon=item.id;b.setAttribute('aria-label',iconName(item.id,personal));b.setAttribute('aria-description','Tap to select. Hold to add to or remove from Selected.');b.setAttribute('aria-pressed',String(selection().includes(item.id)));b.innerHTML=renderIcon(item.id,personal);
   let timer,held=false,start;const cancel=()=>clearTimeout(timer);
   b.onpointerdown=e=>{held=false;start={x:e.clientX,y:e.clientY};if(e.button===0)timer=setTimeout(()=>{held=true;context=item.id;render()},500)};
   b.onpointermove=e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>8)cancel()};b.onpointerup=b.onpointercancel=b.onpointerleave=cancel;
   b.oncontextmenu=e=>{e.preventDefault();cancel();held=true;context=item.id;render()};
   b.onclick=()=>{if(held){held=false;return}const adding=!selection().includes(item.id);toggle(item.id);if(adding&&!filterMode&&!favorites.has(item.id))put({id:'favorite:'+item.id,kind:'favorite',at:Date.now(),icon:item.id,value:true})};root.append(b);
  }
  if(!choices.length){const empty=makeButton(collection==='mine'?'Create your first icon':collection==='selected'?'Choose icons for Selected':'Browse all icons',collection==='mine'?'plus':collection==='selected'?'star':'search',()=>{collection=collection==='mine'?'create':'all';query='';toolbar.querySelector('input').value='';render(true)});empty.className='picker-empty';root.append(empty)}
  if(reset)root.scrollTop=0;
 }
 function refreshSelection(){root.querySelectorAll('[data-icon]').forEach(b=>b.setAttribute('aria-pressed',String(selection().includes(b.dataset.icon))))}
 return {open:initialize,refresh:()=>{if($('#sheet').open&&!$('#sheet').classList.contains('compact')&&collection!=='create')render()},refreshSelection,close:()=>{clearCreator();toolbar.hidden=true}};
}
