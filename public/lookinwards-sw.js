const CACHE='lookinwards-shell-v50-diary-first';
const SHELL=['/question-bank.js','/question-library.js','/experiments.js','/experiments-model.js','/experiments.css','/dearest.js','/dearest-model.js','/dearest.css','/tanha.js','/tanha-model.js','/avatar.js','/avatar-model.js','/avatar-art.js','/avatar-gear.js','/avatar.css','/grid-drag.js','/icon-maker.js','/icon-recipe.js','/world.js','/world-model.js','/world.css','/lists.js','/lists-model.js','/lists.css','/','/app-v2.js','/auth.js','/native-auth-ui.js','/apple-signin.png','/google-signin.png','/store.js','/guest.js','/bubble-composer.js','/input-model.js','/flexible-inputs.js','/legal.css','/android-privacy.html','/inwards-privacy.html','/inwards-delete.html','/inwards-support.html','/model.js','/rating-confirmation.js','/math.js','/patterns.js','/pattern-items.js','/counter-series.js','/bubble-flow.js','/emojis.js','/emoji-images.js','/emoji-choices.js','/emoji-groups.js','/sticker-import.js','/face-detector-worker.js','/activity-emojis.js','/emoji-timeline.js','/emoji-timeline-model.js','/ribbon-layout.js','/emoji-catalog.js','/style.css','/pwa.js','/icon.svg','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('lookinwards-shell-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!SHELL.includes(url.pathname)||url.search)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{
   const response=await fetch(event.request);
   if(response.ok)await cache.put(url.pathname,response.clone());
   return response;
  }catch(error){const saved=await cache.match(url.pathname);if(saved)return saved;throw error}
 })());
});

