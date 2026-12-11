// Retire only the former workspace shell cache. Diary storage is untouched.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('lookinwards-shell-'))await caches.delete(key);
 await self.clients.claim();await self.registration.unregister();
})()));
