/* WEJDAN FIT offline cache. No personal logs leave browser storage. */
const CACHE_FAMILY='fit-feature-review-20261209-static-';
const CACHE=CACHE_FAMILY+'v2';
const ASSETS=['./','./index.html','./styles.css','./fit-shell.js','./app.js','./routines.js','./meals.js','./meal-tools.js','./habit-tools.js','./activity-provider.js','./manifest.webmanifest','./assets/icon.svg','./assets/wejdan-w-reversed.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/apple-touch-icon.png'];
const ASSET_PATHS=new Set(ASSETS.map(asset=>new URL(asset,self.location.href).pathname));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_FAMILY)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const req=event.request;
  const url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||!ASSET_PATHS.has(url.pathname))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req);if(response.ok)cache.put(req,response.clone()).catch(()=>{});return response}catch(err){const cached=await cache.match(req,{ignoreSearch:true});if(cached)return cached;if(req.mode==='navigate')return await cache.match('./index.html');throw err}})());
});
