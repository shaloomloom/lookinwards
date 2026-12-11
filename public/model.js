import {isImageToken} from './emoji-images.js';
export const empty=()=>({version:2,questions:[],answers:[]});
export function migrate(s){
 if(!s)return empty();if(s.version===2)return structuredClone(s);
 if(s.version!==1)throw Error('Please reload to update the app.');
 return{...structuredClone(s),version:2,answers:s.answers.map((a,i)=>({...a,id:'old_'+i+'_'+a.day}))};
}
export function applyOperations(base,operations){const s=structuredClone(base);for(const op of operations){
 if(op.type==='experiment-event'){s.experimentEvents??=[];if(!s.experimentEvents.some(e=>e.id===op.event.id))s.experimentEvents.push(structuredClone(op.event));continue}
 if(op.type==='dearest-event'){s.dearestEvents??=[];if(!s.dearestEvents.some(e=>e.id===op.event.id))s.dearestEvents.push(structuredClone(op.event));continue}
 if(op.type==='tanha-event'){s.tanhaEvents??=[];if(!s.tanhaEvents.some(e=>e.id===op.event.id))s.tanhaEvents.push(structuredClone(op.event));continue}
 if(op.type==='avatar-event'){s.avatarEvents??=[];if(!s.avatarEvents.some(e=>e.id===op.event.id))s.avatarEvents.push(structuredClone(op.event));continue}
 if(op.type==='world-event'){s.worldEvents??=[];if(!s.worldEvents.some(e=>e.id===op.event.id))s.worldEvents.push(structuredClone(op.event));continue}
 if(op.type==='list-event'){s.listEvents??=[];if(!s.listEvents.some(e=>e.id===op.event.id))s.listEvents.push(structuredClone(op.event));continue}
 if(op.type==='remove-emoji-asset'){const asset=s.emojiAssets?.find(a=>a.id===op.id);if(asset){const contains=value=>value===op.id||(value&&typeof value==='object'&&Object.values(value).some(contains));if(Object.entries(s).some(([key,value])=>key!=='emojiAssets'&&contains(value)))asset.hidden=true;else s.emojiAssets=s.emojiAssets.filter(a=>a.id!==op.id)}continue}
 if(op.type==='remove-emoji-asset'){const asset=s.emojiAssets?.find(a=>a.id===op.id);if(asset){const contains=value=>value===op.id||(value&&typeof value==='object'&&Object.values(value).some(contains));if(Object.entries(s).some(([key,value])=>key!=='emojiAssets'&&contains(value)))asset.hidden=true;else s.emojiAssets=s.emojiAssets.filter(a=>a.id!==op.id)}continue}
 if(op.type==='emoji-assets'){s.emojiAssets??=[];for(const asset of op.assets)if(!s.emojiAssets.some(x=>x.id===asset.id))s.emojiAssets.push(structuredClone(asset));if(op.question){const q=s.questions.find(q=>q.id===op.question);if(q)q.emojiChoices=[...new Set([...(q.emojiChoices||op.defaults||[]),...op.assets.map(a=>a.id)])]}continue}
 if(op.type==='setup-choice'){s.setup??={complete:false,decisions:[]};if(!s.setup.complete&&!s.setup.decisions.some(d=>d.id===op.choice.id))s.setup.decisions.push({...op.choice});continue}
 if(op.type==='setup-undo'){if(s.setup&&!s.setup.complete)s.setup.decisions.pop();continue}
 if(op.type==='setup-finish'){if(s.setup?.complete===false){s.setup.complete=true;for(const q of op.questions)if(!s.questions.some(x=>x.id===q.id))s.questions.push(structuredClone(q))}continue}
 if(op.type==='guest-import'){if(s.setup?.complete===false&&op.setup)s.setup=structuredClone(op.setup);const merged=applyOperations(s,[...(op.experimentEvents||[]).map(event=>({type:'experiment-event',event})),...(op.dearestEvents||[]).map(event=>({type:'dearest-event',event})),...(op.tanhaEvents||[]).map(event=>({type:'tanha-event',event})),...(op.avatarEvents||[]).map(event=>({type:'avatar-event',event})),...(op.worldEvents||[]).map(event=>({type:'world-event',event})),...(op.listEvents||[]).map(event=>({type:'list-event',event})),{type:'emoji-assets',assets:op.emojiAssets||[]},{type:'questions',questions:op.questions},...op.answers.map(answer=>({type:'answer',answer})),...op.emojiEvents.map(event=>({type:'emoji-event',event}))]);Object.assign(s,merged);continue}
 if(op.type==='hide-suggestions')s.suggestionPreview=false;
 if(op.type==='questions'&&!op.previewKeep)s.suggestionPreview=false;
 if(op.type==='questions')for(const q of op.questions){const existing=s.questions.find(x=>x.id===q.id);if(!existing)s.questions.push(structuredClone(q));else if(op.restoreArchived)existing.archived=false}
 if(op.type==='question'){const q=s.questions.find(q=>q.id===op.id);if(q)Object.assign(q,op.patch)}
 if(op.type==='answer'&&s.questions.some(q=>q.id===op.answer.question)&&!s.answers.some(a=>a.id===op.answer.id))s.answers.push({...op.answer});
 if(op.type==='remove-answer')s.answers=s.answers.filter(a=>a.id!==op.id);
 if(op.type==='undo-emoji-removal'){const original=(s.emojiEvents||[]).find(e=>e.id===op.target&&e.action==='add');if(original)s.emojiEvents=(s.emojiEvents||[]).filter(e=>!(e.id===op.id&&e.action==='remove'&&e.target===op.target));}
 if(op.type==='emoji-place'){if(activeEmojis(s.emojiEvents||[],op.event.question).some(e=>Math.floor(e.at/3600000)===Math.floor(op.event.at/3600000)))continue;const merged=applyOperations(s,[{type:'emoji-event',event:op.event}]);Object.assign(s,merged);continue}
 if(op.type==='emoji-event'){
  s.emojiEvents??=[];const e=op.event;
  if(!s.questions.some(q=>q.id===e.question&&q.type==='emoji')||s.emojiEvents.some(x=>x.id===e.id))continue;
  if(e.action==='remove'&&(!s.emojiEvents.some(x=>x.id===e.target&&x.action==='add'&&x.question===e.question&&x.emoji===e.emoji)||s.emojiEvents.some(x=>x.action==='remove'&&x.target===e.target)))continue;
  s.emojiEvents.push({...e});
 }
 }return s;}
export function activeEmojis(events,question){const removed=new Set(events.filter(e=>e.action==='remove').map(e=>e.target));return events.filter(e=>e.question===question&&e.action==='add'&&!removed.has(e.id))}
export function validEmoji(value){return typeof value==='string'&&value.length<=40&&/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value)&&[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(value)].length===1}
// Date-only legacy records are plotted at the start of that date and marked hollow.
export const timeOf=a=>a.at??Date.parse(a.day+'T00:00:00');
