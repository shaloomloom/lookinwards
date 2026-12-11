export async function withSyncTimeout(operation,milliseconds=15000){
 const controller=new AbortController();let timer;
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{const error=new Error('Sync timed out. Your entries are saved here.');error.name='TimeoutError';controller.abort(error);reject(error)},milliseconds)});
 try{return await Promise.race([operation(controller.signal),timeout])}finally{clearTimeout(timer)}
}

// A stale sign-in token gets one refresh; identity is rechecked before every request.
export async function authenticatedFetch(url,options,current,isCurrent,signal,fetcher=fetch){
 for(const refresh of [false,true]){
  signal.throwIfAborted();
  const token=await current.getIdToken(refresh);
  signal.throwIfAborted();if(!isCurrent())throw Error('Account changed');
  const response=await fetcher(url,{...options,headers:{...options.headers,Authorization:'Bearer '+token},signal});
  if(response.status===401&&!refresh)continue;
  return response;
 }
}
