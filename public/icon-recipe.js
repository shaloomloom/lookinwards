import {catalog} from './emoji-catalog.js';
export function iconRecipe(text){
 const q=text.trim().toLowerCase();if(!q)return {kind:'empty'};
 if(/^(?:(?:number|the number)\s+)?[-+]?\d{1,6}(?:[.,]\d{1,2})?%?$/.test(q))return {kind:'number',text:q.replace(/^(?:the )?number\s+/,'')};
 if(/\b(skinny|slim|thin|person|body|broad|stocky|muscular)\b/.test(q))return {kind:'person',width:/\b(skinny|slim|thin)\b/.test(q)?0:/\b(broad|stocky|muscular)\b/.test(q)?100:45};
 const words=q.split(/\s+/).filter(w=>!['a','an','the','emoji','icon','of'].includes(w));
 const matches=catalog.map(x=>({x,score:words.reduce((n,w)=>n+(x.name===w?8:x.name.split(/\W+/).includes(w)?4:x.keywords.some(k=>k.toLowerCase()===w)?3:0),0)})).filter(x=>x.score&&words.every(w=>(x.x.name+' '+x.x.keywords.join(' ')).toLowerCase().includes(w))).sort((a,b)=>b.score-a.score).slice(0,12).map(x=>x.x);
 return matches.length?{kind:'emoji',matches}:{kind:'missing'};
}
