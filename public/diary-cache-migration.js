// Update an existing workspace service worker without delaying the diary.
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.getRegistration('/').then(reg=>reg?.update()).catch(()=>{}));
