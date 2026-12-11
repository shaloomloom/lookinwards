import {Store} from './store.js';
// Retain existing personal-icon backups and any queued writes, with no picker UI.
export function archivedLibrary(uid,request,change,status,storage=localStorage){
 let library;
 const transport=request?{get:async()=>(await(await request('library')).json()).records,send:async op=>request('library',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op.entry)})}:{get:async()=>library.entries,send:async()=>{}};
 library=new Store('library:'+uid,transport,change,status,storage);library.loaded=true;return library;
}
export async function transferArchive(device,account){
 for(const record of [...device.entries]){if(!account.entries.some(r=>r.id===record.id)&&!account.dispatch({type:'add',entry:record}))return false;if(!device.dispatch({type:'delete',id:record.id}))return false}return true;
}
