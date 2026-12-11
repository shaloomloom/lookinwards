const install=document.querySelector('#install-app');
let prompt;
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();prompt=event;install.hidden=false;
});
install.addEventListener('click',async()=>{
 if(!prompt)return;
 const current=prompt;prompt=null;install.hidden=true;
 await current.prompt();await current.userChoice;
});
window.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true});
if('serviceWorker'in navigator&&location.hostname==='lookinwards.com'){
 window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{}));
}
