export function apply(entries,queue){const map=new Map(entries.map(e=>[e.id,e]));for(const op of queue){if(op.type==='add')map.set(op.entry.id,op.entry);else if(op.type==='edit'){const old=map.get(op.id);if(old)map.set(op.id,{id:old.id,at:old.at,text:op.text})}else if(op.type==='delete')map.delete(op.id)}return [...map.values()].sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id))}
export class Store{
 constructor(uid,transport,change,status,storage=localStorage){Object.assign(this,{uid,transport,change,status,storage,entries:[],queue:[],active:true,busy:false,loaded:false});this.key='yekoom-icons-v1:'+uid;try{const s=JSON.parse(storage.getItem(this.key)||'null');if(s&&Array.isArray(s.entries)&&Array.isArray(s.queue)){this.entries=s.entries;this.queue=s.queue;this.loaded=true}}catch{} }
 persist(){this.storage.setItem(this.key,JSON.stringify({entries:this.entries,queue:this.queue}))}
 stop(){this.active=false}
 async load(){if(this.busy)return;this.busy=true;this.status('loading');try{const entries=await this.transport.get();if(!this.active)return;this.entries=apply(entries,this.queue);this.loaded=true;this.persist();this.change();this.status('saved')}catch{if(this.active){this.change();this.status('error')}}finally{this.busy=false}if(this.active&&this.loaded&&this.queue.length)this.flush()}
 dispatch(op){if(!this.loaded||!this.active)return false;const oldEntries=this.entries,oldQueue=this.queue;this.entries=apply(this.entries,[op]);this.queue=[...this.queue,op];try{this.persist()}catch{this.entries=oldEntries;this.queue=oldQueue;this.status('error');return false}this.change();this.flush();return true}
 flush(){if(this.busy||!this.active)return this.inflight||Promise.resolve();this.inflight=this.flushQueue();return this.inflight;}
 async flushQueue(){this.busy=true;try{while(this.active&&this.queue.length){this.status('saving');const op=this.queue[0];await this.transport.send(op);if(!this.active)return;this.queue.shift();this.persist();this.change()}if(this.active)this.status('saved')}catch{if(this.active)this.status('error')}finally{this.busy=false}}
}
// A real local journal, available immediately without the sign-in SDK or network.
export function deviceStore(change,status,storage=localStorage){
 let journal;
 journal=new Store('device',{get:async()=>journal.entries,send:async()=>{}},change,status,storage);
 journal.loaded=true;
 return journal;
}

// Move each record only after it is durable in the account cache and upload queue.
export async function transferDevice(device,account){
 const entries=[...device.entries];
 if(!account.loaded)await account.load();
 if(!account.loaded||!account.active)return false;
 let complete=true;
 for(const entry of entries){
  const stored=account.entries.some(e=>e.id===entry.id)||account.dispatch({type:'add',entry});
  if(stored){if(!device.dispatch({type:'delete',id:entry.id}))complete=false}else complete=false;
 }
 return complete;
}

