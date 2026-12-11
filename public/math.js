// Chronological, one-to-one pairs within 15 minutes. No daily bins or reused answers.
export function correlation(answers,a,b,windowMs=15*60*1000){
 const list=q=>answers.filter(x=>x.question===q&&Number.isSafeInteger(x.at)).sort((x,y)=>x.at-y.at);
 const left=list(a),right=list(b),pairs=[];let i=0,j=0;
 while(i<left.length&&j<right.length){const x=left[i],y=right[j];if(Math.abs(x.at-y.at)<=windowMs){pairs.push([x.value,y.value]);i++;j++}else if(x.at<y.at)i++;else j++}
 const n=pairs.length;if(n<3)return{n,r:null};const mx=pairs.reduce((s,p)=>s+p[0],0)/n,my=pairs.reduce((s,p)=>s+p[1],0)/n;let xx=0,yy=0,xy=0;for(const [x,y]of pairs){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my)}return{n,r:xx&&yy?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null};
}
