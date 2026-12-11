import {dayKey,weekDays,monthDays} from '../microsteps/dates.js';
import {validAsset} from '../microsteps/icon-library.js';
export function buttons(library,entries){
 const records=new Map();for(const a of entries.flatMap(e=>e.assets||[]).filter(validAsset)){if(!records.has(a.id)||records.get(a.id).at<a.at)records.set(a.id,a)}
 for(const a of library)if(validAsset(a))records.set(a.id,a);
 return [...records.values()].sort((a,b)=>(a.createdAt||a.at)-(b.createdAt||b.at)||a.id.localeCompare(b.id));
}
export function occurrences(entries,date,button=null){const key=dayKey(date);return entries.filter(e=>dayKey(e.at)===key&&(!button||e.icons?.includes(button))).sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id))}
export function visibleEntries(items,entries){const visible=new Set(items.filter(item=>!item.hidden&&!item.deleted).map(item=>item.id));return entries.filter(entry=>entry.icons?.some(id=>visible.has(id)))}
export function periodData(items,entries,anchor,view){
 const days=view==='week'?weekDays(anchor):monthDays(anchor).filter(day=>day.getMonth()===new Date(anchor).getMonth()),keys=new Set(days.map(dayKey)),counts=new Map(),visible=items.filter(item=>!item.hidden&&!item.deleted),ids=new Set(visible.map(item=>item.id));
 for(const e of entries){const day=dayKey(e.at);if(!keys.has(day))continue;for(const id of e.icons||[]){if(!ids.has(id))continue;const key=id+':'+day;counts.set(key,(counts.get(key)||0)+1)}}
 return {days,items:visible,count:(id,date)=>counts.get(id+':'+dayKey(date))||0};
}

export const palette=['#16a34a','#f97316','#2563eb','#9333ea','#eab308','#e63946','#06b6d4','#db2777'];
const previousPalette=['#669d85','#d58c66','#779aca','#b18ebc','#d4b25d','#ce8398','#64aaad','#9691cc'];
// Existing preset choices get the clearer palette without rewriting saved records.
export function colorOf(item,index=0){
 if(!/^#[0-9a-f]{6}$/i.test(item?.color||''))return palette[Math.max(0,index)%palette.length];
 const previous=previousPalette.indexOf(item.color.toLowerCase());return previous<0?item.color:palette[previous];
}
export function graphData(items,entries,anchor,view,selected=null){
 const data=periodData(items,entries,anchor,view),shown=data.items.filter(item=>!selected||item.id===selected),totals=data.days.map(day=>shown.reduce((sum,item)=>sum+data.count(item.id,day),0));
 const grouped=view==='week',largest=Math.max(1,...(grouped?data.days.flatMap(day=>shown.map(item=>data.count(item.id,day))):totals));
 const unit=Math.max(1,10**Math.floor(Math.log10(largest))/2),maximum=Math.max(4,Math.ceil(largest/(unit*2))*unit*2);
 return {...data,shown,totals,grouped,maximum};
}
