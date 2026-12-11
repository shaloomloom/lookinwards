export function worldItems(events=[]){
 const items=[];
 for(const e of events){
  const i=items.findIndex(x=>x.id===e.item);
  if(e.action==='put'){const value={id:e.item,emoji:e.emoji,name:e.name};if(i<0)items.push(value);else items[i]=value}
  if(e.action==='remove'&&i>=0)items.splice(i,1);
  if(e.action==='move'&&i>=0&&e.before!==e.item){const [item]=items.splice(i,1),j=items.findIndex(x=>x.id===e.before);items.splice(j<0?items.length:j,0,item)}
 }
 return items;
}
export function validWorldEvents(events,validToken,now=Date.now()){
 if(events===undefined)return true;
 if(!Array.isArray(events)||events.length>15000)return false;
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x),seen=new Set();
 for(const e of events){
  if(!e||!id(e.id)||seen.has(e.id)||!id(e.item)||!Number.isSafeInteger(e.at)||e.at<0||e.at>now+86400000||!['put','remove','move'].includes(e.action))return false;
  if(e.action==='put'&&(!validToken(e.emoji)||typeof e.name!=='string'||e.name.length>80))return false;
  if(e.action==='move'&&e.before!==null&&!id(e.before))return false;
  seen.add(e.id);
 }
 return true;
}
