export const isRating=q=>!q.type||q.type==='rating';
export const ratingCount=q=>q.ratingCount??5;
export const isFlexible=q=>q.type==='bubbles'||q.type==='counter';
export const roundAmount=n=>Math.round((n+Number.EPSILON)*1e6)/1e6;
export const counterTotal=answers=>roundAmount(answers.reduce((sum,a)=>sum+a.value,0));
export function bubbleOptions(text,previous=[]){
 const labels=[...new Set(text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
 if(!labels.length||labels.length>200||labels.some(x=>x.length>80))throw Error('Use 1–200 bubbles, up to 80 characters each.');
 const result=previous.map(x=>({...x,archived:!labels.includes(x.label)}));
 for(const label of labels){const old=result.find(x=>x.label===label);if(old)old.archived=false;else result.push({id:crypto.randomUUID(),label,archived:false})}
 if(result.length>500)throw Error('Bubble limit reached.');
 return result;
}
export function validFlexibleQuestion(q){
 if(q.ratingCount!==undefined&&(!isRating(q)||!Number.isInteger(q.ratingCount)||q.ratingCount<2||q.ratingCount>5))return false;
 if(q.bubbleMode!==undefined&&(q.type!=='bubbles'||q.bubbleMode!=='tags'))return false;
 if(q.type==='counter'&&(!Number.isFinite(q.step)||q.step<=0||q.step>1e9||roundAmount(q.step)!==q.step))return false;
 if(q.type==='counter'&&q.options===undefined)return true;
 if(!['bubbles','counter'].includes(q.type))return true;
 return Array.isArray(q.options)&&q.options.length>0&&q.options.length<=500&&q.options.every(x=>x&&typeof x==='object')&&new Set(q.options.map(x=>x.id)).size===q.options.length&&q.options.every(x=>typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x.id)&&typeof x.label==='string'&&x.label.trim()&&x.label.length<=80&&typeof x.archived==='boolean');
}
export function validInputAnswer(q,a){
 if(a.kind!==undefined)return q.type==='bubbles'&&q.bubbleMode==='tags'&&a.kind==='occurrence'&&a.value===1&&a.scale===undefined&&q.options?.some(x=>x.id===a.option);
 if(q.bubbleMode==='tags')return false;
 if(q.type==='counter')return (a.option===undefined||counterOptions(q).some(x=>x.id===a.option))&&Number.isFinite(a.value)&&a.value!==0&&Math.abs(a.value)<=1e9&&roundAmount(a.value)===a.value;
 if(q.type==='bubbles')return ([3,4,5].includes(a.scale)?Number.isInteger(a.value)&&a.value>=1&&a.value<=a.scale:a.scale===undefined&&(a.value===0||a.value===1))&&q.options?.some(x=>x.id===a.option);
 return a.option===undefined&&Number.isInteger(a.value)&&a.value>=1&&a.value<=ratingCount(q);
}
export function answerLabel(q,a){
 if(a.kind==='occurrence')return q.options?.find(x=>x.id===a.option)?.label||'Bubble';
 if(q.type==='bubbles')return (q.options.find(x=>x.id===a.option)?.label||'Bubble')+' · '+([3,4,5].includes(a.scale)?String(a.value)+' / '+a.scale:a.value?'Yes':'No');
 if(q.type==='counter')return (q.options?(counterOptions(q).find(x=>x.id===(a.option||'legacy'))?.label||q.text)+' · ':'')+(a.value>0?'+':'')+a.value;
 return String(a.value);
}

export const bubbleRatings=(answers,option,scale=5)=>answers.filter(a=>a.option===option&&a.scale===scale);

export const counterOptions=q=>q.options||[{id:'legacy',label:q.text,archived:false}];
export const optionAnswers=(answers,option)=>answers.filter(a=>(a.option||'legacy')===option);
