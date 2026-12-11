import {diaryCatalog} from './diary-catalog.js';
import {names as legacyNames} from './catalog.js';
import {escape as esc} from './icons.js';
import {Store} from './store.js';

export const catalog=diaryCatalog.filter(i=>!i.legacy);
export const byEmoji=new Map(diaryCatalog.map(i=>[i.emoji,i]));
export const validEmojis=new Set([...byEmoji.keys(),...legacyNames.keys()]);
export const isCustom=id=>typeof id==='string'&&/^custom_[a-f0-9-]{36}$/.test(id);
export const MAX_CUSTOM=40;
export function validAsset(a){
 return !!a&&isCustom(a.id)&&a.kind==='asset'&&Number.isSafeInteger(a.at)&&a.at>=0&&typeof a.name==='string'&&a.name.length<=60&&typeof a.hidden==='boolean'&&
  ((typeof a.text==='string'&&a.text.length>0&&[...a.text].length<=30&&!a.image)||
   (!a.text&&typeof a.image==='string'&&a.image.length<=22000&&/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(a.image)));
}
export function validRecord(r){
 return validAsset(r)||(r?.kind==='favorite'&&r.id==='favorite:'+r.icon&&(validEmojis.has(r.icon)||isCustom(r.icon))&&typeof r.value==='boolean'&&Number.isSafeInteger(r.at)&&r.at>=0);
}
export function iconName(id,assets=[]){return assets.find(a=>a.id===id)?.name||legacyNames.get(id)||byEmoji.get(id)?.name||'Custom icon'}
export function renderIcon(id,assets=[]){
 const a=assets.find(a=>a.id===id);
 if(a?.image&&validAsset(a))return `<img class="personal-icon" src="${esc(a.image)}" alt="" draggable="false" loading="lazy">`;
 if(a?.text&&validAsset(a))return `<span class="personal-text" style="--text-size:${Math.max(8,Math.min(27,48/[...a.text].length))}px" aria-hidden="true">${esc(a.text)}</span>`;
 if(validEmojis.has(id))return `<span class="native-emoji" aria-hidden="true">${esc(id)}</span>`;
 return '<span aria-hidden="true">◌</span>';
}
export function libraryStore(uid,request,change,status,storage=localStorage){
 let library;
 const transport=request?{get:async()=>(await(await request('library')).json()).records,send:async op=>{
  await request('library',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op.entry)});
 }}:{get:async()=>library.entries,send:async()=>{}};
 library=new Store('library:'+uid,transport,change,status,storage);library.loaded=true;
 return library;
}
export function assetsOf(library,entries=[]){
 const found=new Map(entries.flatMap(e=>e.assets||[]).filter(validAsset).map(a=>[a.id,a]));
 for(const a of library?.entries||[])if(validAsset(a))found.set(a.id,a);
 return [...found.values()];
}
export function favoritesOf(library){return new Set((library?.entries||[]).filter(r=>r.kind==='favorite'&&r.value).map(r=>r.icon))}
export async function transferLibrary(device,account){
 for(const record of [...device.entries]){if(!account.entries.some(r=>r.id===record.id)&&!account.dispatch({type:'add',entry:record}))return false;if(!device.dispatch({type:'delete',id:record.id}))return false}
 return true;
}
