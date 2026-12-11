export const inputTypes={memor:'Time'};
export const initialInputs=[];
const valid=item=>item&&typeof item.name==='string'&&typeof item.type==='string'&&(/^[a-f0-9-]{36}$/.test(item.id)||['tracker','microsteps','diary','icons','nextstep'].includes(item.id));
export class InputNavigation{
 constructor(owner,storage,request,changed){
  Object.assign(this,{owner,storage,request,changed,alive:true,busy:false,error:'',inputs:initialInputs.map(i=>({...i})),active:null});
  this.key='lookinwards-navigation-v2:'+owner;
  try{const saved=JSON.parse(storage.getItem(this.key));const legacy=JSON.parse(storage.getItem('lookinwards-inputs-v1:'+owner));
   if(saved&&Array.isArray(saved.inputs)){this.inputs=saved.inputs.filter(valid);this.active=saved.active}
   else if(legacy&&Array.isArray(legacy.inputs))this.inputs=legacy.inputs.filter(valid);
  }catch{}
  this.reconcile();
 }
 get visible(){return this.inputs.filter(i=>!i.deleted&&Object.hasOwn(inputTypes,i.type))}
 get deleted(){return this.inputs.filter(i=>i.deleted&&Object.hasOwn(inputTypes,i.type))}
 reconcile(){if(!this.visible.some(i=>i.id===this.active))this.active=this.visible[0]?.id||null}
 save(){this.storage.setItem(this.key,JSON.stringify({inputs:this.inputs,active:this.active}))}
 emit(){if(this.alive)this.changed(this)}
 select(id){if(!this.visible.some(i=>i.id===id))return;this.active=id;try{this.save()}catch{}this.emit()}
 stop(){this.alive=false}
 async load(){
  if(!this.request){this.loaded=true;return this.emit()}this.busy=true;this.error='';this.emit();
  try{const data=await this.request('GET');if(!this.alive)return;this.inputs=data.inputs.filter(valid);this.loaded=true;this.reconcile();this.save()}
  catch{if(this.alive)this.error='Could not refresh your sections. Try again.'}
  finally{if(this.alive){this.busy=false;this.emit()}}
 }
 async change(method,input){
  if(this.busy)throw Error('Please wait a moment.');this.busy=true;this.emit();
  try{
   const result=this.request?await this.request(method,input):{...input,...(method==='DELETE'?{deleted:1}:method==='PUT'?{deleted:0}:{})};
   if(!this.alive)throw Error('Account changed.');
   const old=this.inputs,active=this.active;
   if(method==='POST')this.inputs=[...this.inputs.filter(i=>i.id!==result.id),result];
   else this.inputs=this.inputs.map(i=>i.id===input.id?{...i,...result}:i);
   if(method==='POST'||method==='PUT')this.active=result.id;this.reconcile();
   try{this.save()}catch(error){if(!this.request){this.inputs=old;this.active=active;throw Error('Device storage is full. The change was not saved.')}}
   this.error='';
  }finally{if(this.alive){this.busy=false;this.emit()}}
 }
}
