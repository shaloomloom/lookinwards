import * as auth from './auth.js';
import {clearAccountCache,reconcileEpoch} from './account-cache.js';
const sdkUrl='https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js';
export async function finishDeletion(expectedUid){
 if(!auth.user||auth.user.uid!==expectedUid)throw Error('Your account changed. Please try again.');
 document.dispatchEvent(new Event('microsteps-deleting'));
 const response=await auth.api('account',{method:'DELETE'}),result=await response.json();
 clearAccountCache(localStorage,expectedUid);reconcileEpoch(localStorage,expectedUid,result.epoch);
 await auth.logout();location.reload();
}
export function installAccountControls(){
 const add=()=>{
  const actions=document.querySelector('.account-actions');
  if(!actions||actions.querySelector('[data-account-links]'))return;
  const links=document.createElement('div');links.dataset.accountLinks='true';
  links.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:16px;width:100%;padding:12px;font-size:14px';
  actions.style.flexWrap='wrap';
  for(const [label,path] of [['Privacy','/microsteps-privacy.html'],['Support','/microsteps-support.html']]){
   const a=document.createElement('a');a.textContent=label;a.href=path;a.style.color='inherit';links.append(a);
  }
  if(auth.user){
   const button=document.createElement('button');button.textContent='Delete account and data';
   button.style.cssText='width:100%;height:auto;color:var(--danger);font-size:14px';
   button.onclick=async()=>{
    const current=auth.user;if(!current)return;
    const provider=current.providerData.some(p=>p.providerId==='apple.com')?'apple':'google';
    if(window.ReactNativeWebView){
     if(!window.__microstepsDeletion){alert('Update Microsteps in TestFlight to use account deletion.');return}
     window.ReactNativeWebView.postMessage(JSON.stringify({type:'delete-request',uid:current.uid,provider}));return;
    }
    if(!confirm('Permanently delete your Microsteps account, entries and saved icons? This cannot be undone. Your other apps and Google/Apple account are not deleted.'))return;
    try{
     const sdk=await import(sdkUrl);
     const credential=provider==='apple'?new sdk.OAuthProvider('apple.com'):new sdk.GoogleAuthProvider();
     const result=await sdk.reauthenticateWithPopup(current,credential);
     if(provider==='apple'){
      const token=sdk.OAuthProvider.credentialFromResult(result)?.accessToken;
      if(!token)throw Error('Apple did not return authorization to remove access. Please try again.');
      await sdk.revokeAccessToken(sdk.getAuth(),token);
     }
     await finishDeletion(current.uid);
    }catch{alert('Deletion did not finish. Your account may require a fresh sign-in. Please reload and try again.');location.reload()}
   };links.append(button);
  }
  actions.append(links);
 };
 new MutationObserver(add).observe(document,{childList:true,subtree:true});add();
}
