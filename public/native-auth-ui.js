// Share the already-loaded auth module; injected scripts have no module base URL.
export function installNativeSignIn({login,watch}) {
 let currentUser=null;
 const connect=(button,provider)=>{
  button.onclick=async()=>{
   const buttons=[...document.querySelectorAll('.native-auth-row button')];
   if(buttons.some(b=>b.disabled))return;
   buttons.forEach(b=>b.disabled=true);
   try{await login(provider)}catch(error){window.alert(error.message||'Could not sign in. Please try again.')}
   finally{buttons.forEach(b=>b.disabled=false)}
  };
 };
 const install=()=>{
  if(!window.lookInwardsNative)return;
  const signin=document.querySelector('#signin'),account=document.querySelector('#account-dialog');
  for(const parent of [signin,account]){
   if(!parent)continue;
   let row=parent.querySelector('.native-auth-row');
   if(!row){row=document.createElement('div');row.className='native-auth-row';parent.append(row)}
   let google=parent===signin?parent.querySelector('#login'):row.querySelector('.native-google-login');
   if(!google){google=document.createElement('button');google.className='native-google-login';row.append(google)}
   if(google.parentElement!==row)row.append(google);
   google.classList.add('native-google-login');
   if(google.textContent!=='Continue with Google')google.textContent='Continue with Google';
   google.setAttribute('aria-label','Continue with Google');connect(google,'google');
   const appleSupported=window.lookInwardsNative.providers?.includes('apple')!==false;
   row.classList.toggle('native-auth-single',!appleSupported);
   if(!appleSupported){parent.querySelector('.native-apple-login')?.remove();row.hidden=!!currentUser;continue}
   let apple=parent.querySelector('.native-apple-login');
   if(!apple){apple=document.createElement('button');apple.className='native-apple-login';row.append(apple)}
   if(apple.parentElement!==row)row.append(apple);
   if(apple.textContent!=='Continue with Apple')apple.textContent='Continue with Apple';
   apple.setAttribute('aria-label','Continue with Apple');apple.hidden=false;
   // Replace build 12's relative dynamic import as well as handling new builds.
   connect(apple,'apple');row.hidden=!!currentUser;
  }
 };
 watch(user=>{currentUser=user;install()});
 document.addEventListener('lookinwards-login',event=>login(event.detail?.provider||'google').catch(error=>window.alert(error.message)));
 // Android may inject its bridge after the page module has initialized.
 let attempts=0;const ready=()=>{if(window.lookInwardsNative){install();return}if(attempts++<600)window.setTimeout(ready,100)};ready();
 install();new MutationObserver(install).observe(document,{childList:true,subtree:true});
}
