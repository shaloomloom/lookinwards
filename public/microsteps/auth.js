import {reconcileEpoch} from './account-cache.js';
import {withSyncTimeout,authenticatedFetch} from './sync-network.js';
export let user=null;
let auth,sdk,authFailure;const listeners=new Set();
export const watch=fn=>{listeners.add(fn);if(auth)fn(user)};
const session=window.parent.yekoomSession;
const input=new URL(location.href).searchParams.get('input');
const base=/^[a-f0-9-]{36}$/.test(input||'')?'/api/input/'+input+'/microsteps/':'/api/microsteps/';
export const ready=session.ready.then(()=>{auth=true;session.watchAccount(u=>{user=u;listeners.forEach(fn=>fn(u))})}).catch(e=>{authFailure=e;document.dispatchEvent(new Event('auth-error'))});
export async function login(){await ready;return session.signIn()}
export async function logout(){await ready;return session.signOut()}
let accountVersion;
async function versionFor(current){
 if(accountVersion?.uid===current.uid)return accountVersion.promise;
 const promise=withSyncTimeout(async signal=>{
  const response=await authenticatedFetch(base+'account',{},current,()=>user?.uid===current.uid,signal);
  if(!response.ok)throw Error('Could not check account status.');
  const {epoch}=await response.json();
  if(user?.uid!==current.uid)throw Error('Account changed');
  if(reconcileEpoch(localStorage,current.uid,epoch)){
   document.dispatchEvent(new Event('microsteps-deleting'));location.reload();throw Error('Account reset');
  }
  return epoch;
 });accountVersion={uid:current.uid,promise};
 try{return await promise}catch(e){if(accountVersion?.promise===promise)accountVersion=undefined;throw e}
}
export async function api(path,options={}){
 return withSyncTimeout(async signal=>{
 await ready;const current=user;if(!current)throw Error('Sign in first.');
 signal.throwIfAborted();
 const epoch=await versionFor(current);
 signal.throwIfAborted();
 if(user?.uid!==current.uid)throw Error('Account changed');
 const r=await authenticatedFetch(base+path,{...options,headers:{...options.headers,'X-Microsteps-Epoch':String(epoch)}},current,()=>user?.uid===current.uid,signal);
 if(!r.ok){let data;try{data=await r.json()}catch{}
  if(data?.error==='account-reset'){reconcileEpoch(localStorage,current.uid,data.epoch);document.dispatchEvent(new Event('microsteps-deleting'));location.reload()}
  throw Object.assign(Error(typeof data?.error==='string'?data.error:'Could not save. Please try again.'),{status:r.status});
 }return r;
 });
}

