import{empty,migrate,applyOperations}from'./model.js';
export class Store{
 constructor(uid,api,storage,onChange){this.uid=uid;this.api=api;this.storage=storage;this.onChange=onChange;this.base=empty();this.revision=0;this.pending=[];this.loaded=false;this.synced=false;this.active=true;this.busy=false;this.lastCreated=0;this.error='';this.cacheKey='lookinwards-v2:'+uid;this.prefix=this.cacheKey+':op:';this.restore()}
 get state(){return applyOperations(this.base,this.pending)}
 restore(){try{const c=JSON.parse(this.storage.getItem(this.cacheKey));if(c){this.base=migrate(c.state);this.revision=c.revision;this.loaded=true}this.readPending()}catch{this.error='Device cache unavailable'}}
 readPending(){const ops=[];for(let i=0;i<this.storage.length;i++){const key=this.storage.key(i);if(key?.startsWith(this.prefix)){try{const op=JSON.parse(this.storage.getItem(key));if(op.created<=(this.base.resetAt||0)){this.storage.removeItem(key);i--}else ops.push(op)}catch{}}}this.pending=ops.sort((a,b)=>a.created-b.created||a.opId.localeCompare(b.opId))}
 cache(){try{const value=JSON.stringify({state:this.base,revision:this.revision});if(this.storage.getItem(this.cacheKey)!==value)this.storage.setItem(this.cacheKey,value)}catch{this.error='Device storage full'}}
 emit(){if(this.active)this.onChange(this)}
 async load(){return this.sync()}
 async pull(){const r=await this.api('state');if(!this.active)return; if(r.revision<this.revision)return;this.base=migrate(r.state);this.revision=r.revision;this.loaded=true;this.synced=true;this.error='';this.readPending();this.cache();this.emit()}
 add(operation){if(!this.loaded||!this.active)return false;const op={...operation,opId:crypto.randomUUID(),created:this.lastCreated=Math.max(Date.now(),this.lastCreated+1,...this.pending.map(x=>x.created+1))};try{this.storage.setItem(this.prefix+op.opId,JSON.stringify(op))}catch{this.error='Device storage full · change not saved';this.emit();return false}this.readPending();this.error='';this.emit();this.flush();return true}
 async flush(){return this.sync()}
 async retry(){return this.sync()}
 sync(){
  if(!this.active)return Promise.resolve();
  if(this.running){this.again=true;return this.running}
  this.busy=true;
  this.running=this.run().finally(()=>{this.busy=false;this.running=null;this.emit()});
  return this.running;
 }
 async run(){try{do{
  this.again=false;await this.pull();if(!this.active)return;
  let conflicts=0;
  while(this.active){
   this.readPending();if(!this.pending.length)break;
   const batch=[...this.pending],mutation=crypto.randomUUID(),next=applyOperations(this.base,batch);this.emit();
   try{
    const r=await this.api('state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({state:next,revision:this.revision,mutation})});
    if(!this.active)return;
    this.base=next;this.revision=r.revision;
    // Publish the acknowledged base before removing shared outbox entries.
    this.cache();for(const op of batch)this.storage.removeItem(this.prefix+op.opId);
    this.readPending();this.error='';this.emit();conflicts=0;
   }catch(e){if(e.status===409&&conflicts++<3){await this.pull();continue}throw e}
  }
 }while(this.again&&this.active)}catch(e){if(!this.active)return;this.error=e.status===400||e.status===413?e.message:this.pending.length?'Not synced · tap to retry':this.loaded?'Offline · showing saved data':'Could not load · tap to retry';this.emit()}}
 destroy(){this.active=false}
 clearCache(){this.storage.removeItem(this.cacheKey)}
}
