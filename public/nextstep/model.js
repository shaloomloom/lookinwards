export function normalize(state){return {active:Array.isArray(state?.active)?state.active:state?.current?[state.current]:[],history:Array.isArray(state?.history)?state.history:[],deleted:Array.isArray(state?.deleted)?state.deleted:[]}}
export function transition(previous,operation,now=Date.now()){
 const state=normalize(previous),{active,history,deleted}=state;
 if(operation.type==='add'){
  if([...active,...history].some(item=>item.id===operation.id)||deleted.includes(operation.id))return state;
  return {...state,active:[{id:operation.id,text:operation.text.trim(),created_at:now,completed_at:null,status:'active'},...active]};
 }
 const entry=active.find(item=>item.id===operation.id);
 if(operation.type==='complete')return entry?{...state,active:active.filter(item=>item.id!==operation.id),history:[{...entry,status:'completed',completed_at:now},...history]}:state;
 if(operation.type==='delete')return {active:active.filter(item=>item.id!==operation.id),history:history.filter(item=>item.id!==operation.id),deleted:[...new Set([...deleted,operation.id])]};
 return state;
}
