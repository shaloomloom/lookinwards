import{timeOf}from'./model.js';import{roundAmount}from'./input-model.js';
export function counterSeries(answers,{since=0,now=Date.now()}={}){
 let total=0;return [...answers].filter(a=>timeOf(a)<=now).sort((a,b)=>timeOf(a)-timeOf(b)).map(a=>({...a,delta:a.value,value:total=roundAmount(total+a.value)})).filter(a=>timeOf(a)>=since);
}
