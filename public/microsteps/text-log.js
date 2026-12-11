export const MAX_TEXT=180;
export const cleanText=value=>typeof value==='string'?value.normalize('NFC').replace(/\s+/gu,' ').trim():'';
export const validText=value=>typeof value==='string'&&cleanText(value).length>0&&cleanText(value).length<=MAX_TEXT;
// Old logs remain readable without loading the retired picker or its catalog.
export function entryText(entry){
 if(typeof entry.text==='string')return entry.text;
 return (entry.icons||[]).map(id=>{
  if(!id.startsWith('custom_'))return id;
  const asset=entry.assets?.find(a=>a.id===id);return asset?.text||asset?.name||'Personal icon';
 }).join(' ');
}
const searchable=value=>cleanText(value).toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
export function matchesText(text,query){return searchable(query).split(' ').filter(Boolean).every(word=>searchable(text).includes(word))}
export function recentTexts(entries,query=''){
 const seen=new Set();return [...entries].sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id)).flatMap(entry=>{
  const text=entryText(entry),key=searchable(text);
  if(!key||seen.has(key)||!validText(text)||!matchesText(text,query))return [];
  seen.add(key);return [text];
 });
}
