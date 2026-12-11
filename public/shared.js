let auth,sdk,nativeModule,nativePromise;
const hasNativeBridge=()=>window.top===window&&typeof window.lookInwardsNative?.authenticate==='function';
async function loadNative(){
 if(!nativePromise)nativePromise=import('/auth.js').then(async module=>{
  await module.ready;let observed=false;
  const stop=module.watch(user=>{observed=true;receive(user)});
  if(!observed){stop();throw Error('Could not connect to sign-in. Check your connection and reload.')}
  nativeModule=module;window.addEventListener('pagehide',stop,{once:true});return module;
 }).catch(error=>{nativePromise=null;throw error});
 return nativePromise;
}
const parentSession=window.parent!==window&&window.parent.location.origin===location.origin?window.parent.yekoomSession:null;
export let account=null,accountReady=false;const watchers=new Set();
export function watchAccount(cb){watchers.add(cb);if(accountReady)cb(account);return()=>watchers.delete(cb)}
export async function signIn(provider='google'){if(parentSession)return parentSession.signIn(provider);if(hasNativeBridge())return (await loadNative()).login(provider);await authReady;await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider())}
export async function signOut(){if(parentSession)return parentSession.signOut();if(hasNativeBridge()||nativeModule)return (await loadNative()).logout();await authReady;await sdk.signOut(auth)}
export async function confirmIdentity(uid){if(parentSession)return parentSession.confirmIdentity(uid);if(hasNativeBridge()||nativeModule){await authReady;if(account?.uid!==uid)throw Error('Please sign in again.');return (await loadNative()).confirmIdentity(uid)}await authReady;if(account?.uid!==uid)throw Error('Please sign in again.');await sdk.reauthenticateWithPopup(account,new sdk.GoogleAuthProvider());await account.getIdToken(true);return async()=>{}}
export async function request(path,body,extraHeaders={}){await authReady;if(!account)throw Error('Sign in through your Safalo profile.');const input=new URL(location.href).searchParams.get("input");if(/^[a-f0-9-]{36}$/.test(input||""))path="/api/input/"+input+"/diary"+path.slice(4);const r=await fetch(path,{method:body===undefined?'GET':'POST',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+await account.getIdToken(),...extraHeaders,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});let value;try{value=await r.json()}catch{throw Error('Could not connect. Please try again.')}if(!r.ok)throw Object.assign(Error(value.error||'Could not connect.'),{status:r.status});return value}
const icon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>';
const menu=document.createElement('div');menu.className='yk-menu';menu.hidden=true;menu.innerHTML='<section class="yk-menu-panel" role="dialog" aria-modal="true" aria-label="Your account"><button class="yk-close" aria-label="Close account">×</button><h2>Your account</h2><p class="yk-account">Connecting…</p><button class="yk-login" disabled>Connecting…</button><button class="yk-diary-settings">Diary settings</button><button class="yk-feedback">Safalo feedback</button></section>';document.body.append(menu);
const launcher=document.createElement('button');launcher.className='yk-launch';launcher.innerHTML=icon;launcher.setAttribute('aria-label','Your profile and sign-in');
function openAccount(){if(parentSession)return parentSession.openAccount();menu.hidden=false;menu.querySelector('.yk-close').focus()}export {openAccount};
launcher.onclick=openAccount;function close(){menu.hidden=true;launcher.focus()}menu.querySelector('.yk-close').onclick=close;menu.onclick=e=>{if(e.target===menu)close()};menu.onkeydown=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){const list=[...menu.querySelectorAll('button:not([disabled])')],i=list.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();list.at(-1).focus()}else if(!e.shiftKey&&i===list.length-1){e.preventDefault();list[0].focus()}}};
if(!parentSession)document.querySelector('.suite-account')?.append(launcher);
menu.querySelector('.yk-login').onclick=async()=>{try{if(account)await signOut();else await signIn()}catch(e){menu.querySelector('.yk-account').textContent=e.message||'Sign-in did not finish. Please try again.'}};
function launchTool(id,event){close();window.dispatchEvent(new CustomEvent('yekoom-open-tool',{detail:{id,event}}))}menu.querySelector('.yk-diary-settings').onclick=()=>launchTool('diary','yekoom-settings');menu.querySelector('.yk-feedback').onclick=()=>launchTool('safalo','yekoom-feedback');
function receive(u){account=u;accountReady=true;launcher.innerHTML='';if(u){launcher.textContent=(u.displayName||u.email||'You').slice(0,1).toUpperCase()}else launcher.innerHTML=icon;menu.querySelector('.yk-account').textContent=u?(u.displayName||u.email||'Signed in'):'One account for your whole universe.';menu.querySelector('.yk-login').textContent=u?'Sign out':'Sign in with Google';menu.querySelector('.yk-login').disabled=false;for(const cb of watchers){try{Promise.resolve(cb(u)).catch(()=>{})}catch{}}}
export const authReady=hasNativeBridge()?loadNative().then(()=>{}):parentSession?parentSession.ready.then(()=>{const stop=parentSession.watchAccount(receive);window.addEventListener('pagehide',stop,{once:true})}):(async()=>{const [a,b,c]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js'),import('./firebase-config.js')]);sdk=b;auth=b.getAuth(a.getApps().length?a.getApp():a.initializeApp(c.firebaseConfig));await b.setPersistence(auth,b.browserLocalPersistence);return new Promise(resolve=>b.onAuthStateChanged(auth,u=>{if(!nativeModule)receive(u);resolve()}))})();
window.yekoomSession={ready:authReady,watchAccount,signIn,signOut,confirmIdentity,openAccount};authReady.catch(()=>{menu.querySelector('.yk-account').textContent='Could not connect to Google. Refresh to retry.'});
const routes={'/diary/':'diary','/wants/':'mabali','/future/':'future','/safalo/':'safalo','/math/':'safalo'};
if(['yekoom.fun','yoyoman.fun','safalo.app'].includes(location.hostname)&&window.top===window.self&&routes[location.pathname])location.replace('/#'+routes[location.pathname]);
if(window.top!==window.self){document.documentElement.classList.add('in-suite');document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const u=new URL(a.href);if(u.origin!==location.origin)return;const id=(parentSession?.inwards&&u.pathname==='/inwards/'?'questions':null)||routes[u.pathname]||(u.pathname==='/'?'diary':null);if(id){e.preventDefault();window.top.postMessage({type:'yekoom-tab',id},location.origin)}})}

// Preserve native provider controls on the standalone diary, without loading the workspace.
import {installNativeDiaryControls} from "/native-diary-controls.js";
installNativeDiaryControls({signIn,watchAccount});
