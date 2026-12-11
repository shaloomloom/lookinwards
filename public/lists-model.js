// Append-only changes preserve the words and order at every saved moment.
export const DEFAULT_LIST='my-list';
export function listEvents(state,id=DEFAULT_LIST){return (state.listEvents||[]).filter(e=>e.list===id)}
export function listSnapshot(events,count=events.length){
 const s={name:'My list',items:[],archived:false},targets=new Set(events.slice(0,count).filter(e=>e.action==='restore').map(e=>e.target)),saved=new Map();
 for(const e of events.slice(0,count)){
  if(e.action==='archive')s.archived=e.archived;
  if(e.action==='name')s.name=e.text;
  if(e.action==='put'){const item=s.items.find(x=>x.id===e.item);if(item)item.text=e.text;else s.items.push({id:e.item,text:e.text})}
  if(e.action==='remove')s.items=s.items.filter(x=>x.id!==e.item);
  if(e.action==='move'){const i=s.items.findIndex(x=>x.id===e.item);if(i<0||e.before===e.item)continue;const [item]=s.items.splice(i,1),j=s.items.findIndex(x=>x.id===e.before);s.items.splice(j<0?s.items.length:j,0,item)}
  if(e.action==='restore'&&saved.has(e.target)){const past=structuredClone(saved.get(e.target));s.items=past.items;s.name=past.name}
  if(targets.has(e.id))saved.set(e.id,structuredClone(s));
 }
 return s;
}
export function listChoices(state){const ids=[...new Set([DEFAULT_LIST,...(state.listEvents||[]).map(e=>e.list)])];return ids.map(id=>({id,...listSnapshot(listEvents(state,id))}))}
export function validListEvents(events,now=Date.now()){
 if(events===undefined)return true;
 if(!Array.isArray(events)||events.length>15000)return false;
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x),seen=new Map(),lists=new Set();
 for(const e of events){
  if(!e||!id(e.id)||seen.has(e.id)||!id(e.list)||!Number.isSafeInteger(e.at)||e.at<0||e.at>now+86400000)return false;
  if(!['name','put','remove','move','restore','archive'].includes(e.action))return false;
  if(e.action==='archive'&&typeof e.archived!=='boolean')return false;
  if(['name','put'].includes(e.action)&&(typeof e.text!=='string'||!e.text.trim()||e.text.length>(e.action==='name'?80:500)))return false;
  if(['put','remove','move'].includes(e.action)&&!id(e.item))return false;
  if(e.action==='move'&&e.before!==null&&!id(e.before))return false;
  if(e.action==='restore'&&(!seen.has(e.target)||seen.get(e.target)!==e.list))return false;
  seen.set(e.id,e.list);lists.add(e.list);if(lists.size>50)return false;
 }
 return true;
}
