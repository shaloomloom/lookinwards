// Only app-owned records for this account and this device; never authentication storage.
export function localAppData(storage,uid){
 const owners=new Set(['device','guest',...(uid?[uid]:[])]),records={};
 for(let index=0;index<storage.length;index++){
  const key=storage.key(index);if(!key)continue;
  let bare=key;const scoped=/^lookinwards-input:(tracker|icons|nextstep|[a-f0-9-]{36}):(.+)$/.exec(key);if(scoped)bare=scoped[2];
  const matches=[...owners].some(owner=>[
   'yekoom-icons-v1:'+owner,'yekoom-icons-v1:library:'+owner,'diary-v1:'+owner,
   'next-step-v1:'+owner,'next-step-v1:'+owner+':draft','lookinwards-inputs-v1:'+owner,
   'lookinwards-navigation-v2:'+owner,'lookinwards-v2:'+owner
  ].includes(bare)||bare.startsWith('lookinwards-v2:'+owner+':op:')||bare.startsWith('diary-explore:'+owner+':'));
  if(!matches&&!['yekoom-theme','tracker-view','microsteps-view'].includes(bare))continue;
  const value=storage.getItem(key);try{records[key]=JSON.parse(value)}catch{records[key]=value}
 }
 return records;
}
export async function collectAllData({storage,user,request,isCurrent}){
 const uid=user?.uid||null;
 const local=localAppData(storage,uid);
 const calendars={};
 const sections=new Set();
 for(const owner of new Set(['device',...(uid?[uid]:[])])){
  for(const section of local['lookinwards-navigation-v2:'+owner]?.inputs||[]){
   if(section.type==='calendar' && /^[a-f0-9-]{36}$/.test(section.id))sections.add(section.id);
  }
 }
 for(const id of sections)calendars[id]=await readDeviceCalendar(id);
 const cloud=user?await request():null;
 if(!isCurrent())throw Error('Account changed. Please download again.');
 return {format:'look-inwards',version:1,exportedAt:new Date().toISOString(),cloud,device:{records:local,calendars}};
}
function readDeviceCalendar(id){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('lookinwards-calendar:'+id,1);
  open.onupgradeneeded=()=>open.result.createObjectStore('days');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('days'),cursor=tx.objectStore('days').openCursor(),days={};
   cursor.onsuccess=()=>{const row=cursor.result;if(row){days[row.key]=row.value.map(entry=>entry.emoji);row.continue()}};
   tx.oncomplete=()=>{db.close();resolve(days)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
