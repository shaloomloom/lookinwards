import {isRating,ratingCount,counterOptions,optionAnswers,bubbleRatings} from './input-model.js';
import {counterSeries} from './counter-series.js';
import {timeOf} from './model.js';
export function patternItems(questions){return questions.flatMap(q=>{
 if(q.type==='emoji'||q.archived)return [];
 if(isRating(q))return [{id:q.id,question:q.id,name:q.text,group:'',kind:'rating',max:ratingCount(q)}];
 return (q.type==='counter'?counterOptions(q):q.options).filter(o=>!o.archived).map(o=>({id:q.id+':'+o.id,question:q.id,option:o.id,name:o.label,group:q.text,kind:q.type==='counter'?'counter':q.bubbleMode==='tags'?'occurrence':'rating'}));
})}
export function itemSeries(item,answers,{since=0,now=Date.now()}={}){
 let rows=answers.filter(a=>a.question===item.question);
 if(item.option)rows=item.kind==='counter'?optionAnswers(rows,item.option):item.kind==='occurrence'?rows.filter(a=>a.option===item.option&&a.kind==='occurrence'):bubbleRatings(rows,item.option);
 rows=item.kind==='counter'?counterSeries(rows,{since,now}):rows.filter(a=>timeOf(a)>=since&&timeOf(a)<=now).sort((a,b)=>timeOf(a)-timeOf(b));
 return rows.map(a=>({...a,question:item.id}));
}
