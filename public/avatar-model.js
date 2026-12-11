export const defaultAppearance={skin:'#d7a076',hair:'#49352e',hairStyle:'short',beard:'none',glasses:false,shirt:'#537d75',pants:'#43566a',body:45};
export function avatarState(events=[]){const state={appearance:{...defaultAppearance},items:[]};for(const e of events){if(e.action==='appearance'){Object.assign(state.appearance,e.appearance);continue}const i=state.items.findIndex(x=>x.id===e.item);if(e.action==='put'){const item={id:e.item,emoji:e.emoji,name:e.name,quantity:e.quantity,note:e.note};if(i<0)state.items.push(item);else state.items[i]=item}if(e.action==='remove'&&i>=0)state.items.splice(i,1);if(e.action==='move'&&i>=0&&e.before!==e.item){const [item]=state.items.splice(i,1),j=state.items.findIndex(x=>x.id===e.before);state.items.splice(j<0?state.items.length:j,0,item)}}return state}
export function validAvatarEvents(events,validToken,now=Date.now()){
 if(events===undefined)return true;if(!Array.isArray(events)||events.length>15000)return false;
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x),seen=new Set();
 for(const e of events){if(!e||!id(e.id)||seen.has(e.id)||!Number.isSafeInteger(e.at)||e.at<0||e.at>now+86400000)return false;seen.add(e.id);
 if(e.action==='appearance'){const a=e.appearance;if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(defaultAppearance,k)))return false;for(const k of ['skin','hair','shirt','pants'])if(a[k]!==undefined&&!/^#[0-9a-f]{6}$/i.test(a[k]))return false;if(a.hairStyle!==undefined&&!['short','long','curly','none'].includes(a.hairStyle)||a.beard!==undefined&&!['none','stubble','full'].includes(a.beard)||a.glasses!==undefined&&typeof a.glasses!=='boolean'||a.body!==undefined&&(!Number.isInteger(a.body)||a.body<0||a.body>100))return false;continue}
 if(!id(e.item)||!['put','remove','move'].includes(e.action))return false;
 if(e.action==='put'&&(!validToken(e.emoji)||typeof e.name!=='string'||!e.name.trim()||e.name.length>80||!Number.isFinite(e.quantity)||e.quantity<0||e.quantity>1e12||typeof e.note!=='string'||e.note.length>1000))return false;
 if(e.action==='move'&&e.before!==null&&!id(e.before))return false;
 }return true;
}
