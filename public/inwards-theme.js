(() => {
 const key='yekoom-theme',system=matchMedia('(prefers-color-scheme: dark)'),listeners=new Set();let preference;
 try{preference=localStorage.getItem(key)}catch{}
 const valid=v=>v==='light'||v==='dark';
 function apply(){const theme=valid(preference)?preference:system.matches?'dark':'light';document.documentElement.dataset.theme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#141715':'#f7f8f5');window.ReactNativeWebView?.postMessage(JSON.stringify({type:'theme',theme}));for(const listener of listeners)listener();document.dispatchEvent(new Event('themechange'))}
 function toggle(){preference=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem(key,preference)}catch{}apply()}
 window.lookInwardsTheme={get:()=>document.documentElement.dataset.theme,toggle,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}};
 document.addEventListener('theme-toggle',toggle);system.addEventListener('change',()=>{if(!valid(preference))apply()});addEventListener('storage',e=>{if(e.key===key||e.key===null){try{preference=localStorage.getItem(key)}catch{}apply()}});document.addEventListener('DOMContentLoaded',apply);apply();
})();
