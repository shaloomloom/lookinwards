// Expo WebView compatibility. Capacitor-only APIs remain disabled in this app.
export function installNativeDiaryControls({signIn,watchAccount}){
 let user=null,busy=false;
 const native=()=>window.top===window&&typeof window.lookInwardsNative?.authenticate==='function';
 function install(){
  if(!native())return;
  for(const summary of document.querySelectorAll('.sheet .account-summary')){
   const sheet=summary.closest('.sheet');
   const google=sheet.querySelector('button.primary.google');
   let apple=sheet.querySelector('.native-diary-apple');
   if(user||!google||!window.lookInwardsNative.providers?.includes('apple')){apple?.remove();sheet.querySelector('.native-diary-login-error')?.remove()}
   else if(!apple){
    apple=document.createElement('button');apple.className='primary apple native-diary-apple';apple.textContent='Continue with Apple';
    apple.onclick=async()=>{
     if(busy||google.disabled)return;
     busy=true;apple.disabled=true;google.disabled=true;sheet.querySelector('.native-diary-login-error')?.remove();
     try{await signIn('apple')}
     catch(error){if(sheet.isConnected){const note=document.createElement('p');note.className='sheet-note native-diary-login-error';note.setAttribute('role','alert');note.textContent=error.message||'Could not sign in. Please try again.';apple.after(note)}}
     finally{busy=false;if(apple.isConnected)apple.disabled=false;if(google.isConnected)google.disabled=false}
    };
    google.before(apple);
   }
   if(!sheet.querySelector('.native-previous-diary')){
    const previous=document.createElement('button');previous.className='setting native-previous-diary';previous.textContent='Previous iOS diary';
    previous.onclick=()=>window.ReactNativeWebView?.postMessage(JSON.stringify({type:'previous-diary'}));sheet.append(previous);
   }
  }
 }
 watchAccount(value=>{user=value;install()});
 new MutationObserver(install).observe(document,{childList:true,subtree:true});
 install();let attempts=0;const timer=setInterval(()=>{if(native()){install();clearInterval(timer)}else if(++attempts>=300)clearInterval(timer)},100);
}
