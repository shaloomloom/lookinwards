import {Store} from './store.js';
const KEY='lookinwards-guest-v1';
export class GuestStore extends Store {
 constructor(storage,onChange){super('guest-v1',null,storage,onChange);this.local=true;if(!this.loaded){this.base={version:2,questions:[],answers:[],setup:{complete:true,decisions:[]}};this.loaded=true;this.cache()}this.error=this.error||''}
 sync(){if(!this.active)return Promise.resolve();this.restore();this.loaded=true;this.emit();return Promise.resolve()}
}
export function transferGuest(account,storage){
 const claim=storage.getItem(KEY+':owner');if(claim&&claim!==account.uid)return false;
 const guest=new GuestStore(storage,()=>{});if(!guest.pending.length)return false;
 const state=guest.state,touched=new Set();
 for(const op of guest.pending){if(op.type==='questions'||op.type==='setup-finish')op.questions.forEach(q=>touched.add(q.id));if(op.type==='emoji-assets'&&op.question)touched.add(op.question);if(op.type==='question')touched.add(op.id);if(op.answer)touched.add(op.answer.question);if(op.event)touched.add(op.event.question)}
 const mapping=new Map(),questions=[];
 for(const q of state.questions.filter(q=>touched.has(q.id))){const match=!q.archived&&!['bubbles','counter'].includes(q.type)&&account.state.questions.find(x=>!x.archived&&x.text===q.text&&(x.type||'rating')===(q.type||'rating'));mapping.set(q.id,match?.id||q.id);if(!match)questions.push(q)}
 const operation={type:'guest-import',experimentEvents:state.experimentEvents||[],dearestEvents:state.dearestEvents||[],tanhaEvents:state.tanhaEvents||[],avatarEvents:state.avatarEvents||[],worldEvents:state.worldEvents||[],listEvents:state.listEvents||[],emojiAssets:state.emojiAssets||[],setup:state.setup,questions,answers:state.answers.filter(a=>mapping.has(a.question)).map(a=>({...a,question:mapping.get(a.question)})),emojiEvents:(state.emojiEvents||[]).filter(e=>mapping.has(e.question)).map(e=>({...e,question:mapping.get(e.question)}))};
 storage.setItem(KEY+':owner',account.uid);
 if(!account.add(operation))return false;
 // The account outbox is durable before any device-only changes are cleared.
 for(const op of guest.pending)storage.removeItem(guest.prefix+op.opId);
 storage.removeItem(guest.cacheKey);storage.removeItem(KEY+':owner');return true;
}
