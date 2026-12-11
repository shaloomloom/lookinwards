// Each added input has independent device drafts and an independent upload queue.
(() => {
 if(window.parent!==window&&window.parent.ReactNativeWebView)document.addEventListener('click',event=>{const a=event.target.closest('a[download]');if(!a?.href.startsWith('blob:'))return;event.preventDefault();fetch(a.href).then(r=>r.text()).then(data=>window.parent.lookInwardsExport(data,a.download||'look-inwards.json')).catch(()=>{})},true);
 const id=new URL(location.href).searchParams.get('input');
 document.documentElement.classList.add('inwards-frame');
 if(!['icons','nextstep','tracker'].includes(id)&&!/^[a-f0-9-]{36}$/.test(id||''))return;
 const underlying=window.localStorage,prefix='lookinwards-input:'+id+':';
 const keys=()=>Object.keys(underlying).filter(k=>k.startsWith(prefix));
 const storage={get length(){return keys().length},key:i=>keys()[i]?.slice(prefix.length)||null,getItem:k=>underlying.getItem(prefix+k),setItem:(k,v)=>underlying.setItem(prefix+k,String(v)),removeItem:k=>underlying.removeItem(prefix+k),clear:()=>keys().forEach(k=>underlying.removeItem(k))};
 Object.defineProperty(window,'localStorage',{value:storage});
})();
