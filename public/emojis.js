import{openChoices,compactChoices}from'./emoji-choices.js';
import{unicodeGroups}from'./emoji-groups.js';
import{paintEmoji,imageAsset,cropImage}from'./emoji-images.js';
import{offerStickers}from'./sticker-import.js';
import{createEmojiTimeline}from'./emoji-timeline.js';
import{activeEmojis}from'./model.js';
import{activityEmojis,emojiGroups}from'./activity-emojis.js';
const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e};
const button=(label,text,fn)=>{const b=el('button','',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b};
const stamp=at=>new Date(at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export function createEmojis({getState,enqueue,message}){
 const $=id=>document.getElementById(id);let history=null,historyRange=0;const timelines=new Map(),selected=new Map(),palettes=new Map();
 const events=()=>getState().emojiEvents||[];
 function add(question,emoji,at){if(activeEmojis(events(),question).some(e=>Math.floor(e.at/3600000)===Math.floor(at/3600000))){message('This hour already has an emoji.');return}const event={id:crypto.randomUUID(),question,emoji,action:'add',at,...(at>Date.now()?{planned:true}:{})};if(enqueue({type:'emoji-place',event})){selected.delete(question);timelines.get(question)?.arm(null);message(event.planned?'Planned':'Added',()=>remove(event));refreshSelection(question)}}
 function remove(entry){if(!activeEmojis(events(),entry.question).some(e=>e.id===entry.id))return;const event={id:crypto.randomUUID(),question:entry.question,emoji:entry.emoji,action:'remove',target:entry.id,at:Date.now()};if(enqueue({type:'emoji-event',event}))message('Removed',()=>{enqueue({type:'undo-emoji-removal',id:event.id,target:entry.id})})}
 function refreshSelection(id){const row=[...document.querySelectorAll('#list .question')].find(r=>r.dataset.id===id);if(!row)return;for(const b of row.querySelectorAll('.activity-strip button'))b.setAttribute('aria-pressed',String(b.dataset.emoji===selected.get(id)));let hint=row.querySelector('.emoji-placement-hint');if(!hint){hint=el('div','emoji-placement-hint');hint.setAttribute('role','status');row.querySelector('.emoji-choices').after(hint)}hint.replaceChildren();if(selected.has(id)){const symbol=el('span');paintEmoji(symbol,selected.get(id),getState().emojiAssets);hint.append(symbol,el('span','',' · Tap an hour'),button('Cancel emoji placement','×',()=>{selected.delete(id);timelines.get(id)?.arm(null);refreshSelection(id)}))}}
 function choose(q,emoji,timeline){if(selected.get(q.id)===emoji){selected.delete(q.id);timeline.arm(null)}else{selected.set(q.id,emoji);timeline.arm(emoji,at=>add(q.id,emoji,at))}refreshSelection(q.id)}
 function tools(row,q,timeline){
  row.classList.add('emoji-input');
  let strip=row.querySelector('.emoji-choices');if(!strip){strip=el('div','emoji-choices activity-strip');strip.setAttribute('aria-label','Choose an emoji, then tap an hour');timeline.root.before(strip)}
  const choices=compactChoices(q),signature=choices.join('|');if(strip.dataset.choices!==signature){strip.dataset.choices=signature;strip.replaceChildren();for(const emoji of choices){const b=button('Select '+emoji+' for '+q.text,emoji,()=>choose(q,emoji,timeline));paintEmoji(b,emoji,getState().emojiAssets);strip.append(b)}strip.append(button('Edit emojis for '+q.text,'+',()=>openChoices({choices:(getState().questions.find(x=>x.id===q.id)?.emojiChoices||activityEmojis).slice(0,8),getAssets:()=>getState().emojiAssets||[],addAsset:asset=>enqueue({type:'emoji-assets',assets:[asset]}),removeAsset:id=>enqueue({type:'remove-emoji-asset',id}),onSave:emojiChoices=>enqueue({type:'question',id:q.id,patch:{emojiChoices}}),message})));}
  timeline.root.style.setProperty('--slalom-height','150px');timeline.setZoom(.8);
 }
 function refreshRow(row,q){
  if(!timelines.has(q.id))timelines.set(q.id,createEmojiTimeline({name:q.text,onRemove:remove,getAssets:()=>getState().emojiAssets||[]}));const timeline=timelines.get(q.id);timeline.root.querySelector('.mini-scroll').setAttribute('aria-label','Emoji timeline for '+q.text);if(timeline.root.parentElement!==row)row.querySelector('.question-foot').before(timeline.root);
  tools(row,q,timeline);
  timeline.root.style.setProperty('--mini-color',row.querySelector('.color-dot')?.style.getPropertyValue('--color')||'#42634b');timeline.update(events().filter(e=>e.question===q.id));timeline.resume();const foot=row.querySelector('.question-foot');foot.replaceChildren();foot.hidden=true;
  refreshSelection(q.id);
 }
 function openHistory(id,range=0){history=id;historyRange=range;const q=getState().questions.find(q=>q.id===id);$('emoji-history-title').textContent=q?.text||'';const root=$('emoji-history-list');root.replaceChildren();const rows=events().filter(e=>e.question===id&&(!range||e.at>=Date.now()-range)).sort((a,b)=>b.at-a.at);for(const e of rows.slice(0,300)){const row=el('div','history-row');const symbol=el('strong');paintEmoji(symbol,e.emoji,getState().emojiAssets);row.append(symbol,el('span','',stamp(e.at)),el('span','',e.action==='add'?'+':'−'));row.setAttribute('aria-label',(e.action==='add'?'Added ':'Removed ')+e.emoji+' '+stamp(e.at));root.append(row)}if(rows.length>300)root.append(el('p','note','Latest 300 events.'));if(!$('emoji-history').open)$('emoji-history').showModal()}
 $('emoji-history-close').onclick=()=>$('emoji-history').close();setInterval(()=>{for(const timeline of timelines.values())timeline.tick()},30000);
 return{refreshRow,openHistory,suspend(){for(const timeline of timelines.values())timeline.suspend()},refresh(){if(history&&$('emoji-history').open)openHistory(history,historyRange)},reset(){selected.clear();palettes.clear();history=null;for(const timeline of timelines.values())timeline.destroy();timelines.clear()}};
}
