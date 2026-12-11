// Apply before CSS paints, and remember an explicit choice on this device.
(() => {
 if(window.parent!==window&&window.parent.lookInwardsTheme){const shared=window.parent.lookInwardsTheme;const apply=()=>{document.documentElement.dataset.theme=shared.get();document.dispatchEvent(new Event('themechange'))};shared.subscribe(apply);document.addEventListener('theme-toggle',()=>shared.toggle());apply();return}

 const key='yekoom-theme',system=matchMedia('(prefers-color-scheme: dark)');
 let preference;
 try{preference=localStorage.getItem(key)}catch{}
 const valid=value=>value==='light'||value==='dark';
 function apply(){
  const theme=valid(preference)?preference:system.matches?'dark':'light';
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#141715':'#ffffff');
  document.dispatchEvent(new Event('themechange'));
 }
 document.addEventListener('theme-toggle',()=>{
  preference=document.documentElement.dataset.theme==='dark'?'light':'dark';
  try{localStorage.setItem(key,preference)}catch{}
  apply();
 });
 system.addEventListener('change',()=>{if(!valid(preference))apply()});
 addEventListener('storage',event=>{if(event.key===key||event.key===null){preference=event.newValue;apply()}});
 apply();
})();
