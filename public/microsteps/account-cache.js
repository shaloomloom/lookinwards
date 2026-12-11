export function clearAccountCache(storage,uid){
 for(const key of ['yekoom-icons-v1:'+uid,'yekoom-icons-v1:library:'+uid,'yekoom-text-draft:'+uid])storage.removeItem(key);
 const transfer=storage.getItem('yekoom-device-transfer');
 if(transfer===uid||transfer==='pending')storage.removeItem('yekoom-device-transfer');
}
export function reconcileEpoch(storage,uid,epoch){
 if(!Number.isSafeInteger(epoch)||epoch<0)throw Error('Invalid account version');
 const key='microsteps-epoch:'+uid,previous=Number(storage.getItem(key)||'0');
 if(previous!==epoch)clearAccountCache(storage,uid);
 storage.setItem(key,String(epoch));return previous!==epoch;
}
