export function ratingAction({selected,value,confirmation,lastSaved=0,now=Date.now()}){
 if(now-lastSaved<700)return 'ignore';
 return !confirmation||selected===value?'save':'select';
}
