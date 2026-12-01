/* WEJDAN FIT offline cache. No personal logs leave browser storage. */
const CACHE='fit-preview-v7-static-exercise-library-v4';
const CACHE_FAMILY='fit-preview-v7-static-exercise-library-';
const ASSETS=['./','./index.html','./styles.css','./app.js','./fit-data.js','./masari-catalog.js','./masari-migration.js','./fit-core.js','./fit-next.js','./exercise-coach.js','./exercise-alternatives.js','./exercise-library.js','./exercise-library.html','./manifest.webmanifest','./assets/icon.svg','./assets/wejdan-w-reversed.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/apple-touch-icon.png'];
const ASSET_PATHS=new Set(ASSETS.map(asset=>new URL(asset,self.location.href).pathname));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>void 0)));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_FAMILY)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
  const url=new URL(req.url),isStaticAsset=ASSET_PATHS.has(url.pathname);
  if(!isStaticAsset)return; // Never cache arbitrary same-origin requests, exports, or unknown routes.
  event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req);if(response.ok)cache.put(req,response.clone()).catch(()=>{});return response}catch(err){const cached=await cache.match(req,{ignoreSearch:true});if(cached)return cached;if(req.mode==='navigate'){const appRoot=new URL('./',self.location.href);if(url.pathname===appRoot.pathname||url.pathname===new URL('./index.html',appRoot).pathname){const fallback=await cache.match('./index.html');if(fallback)return fallback}}throw err}})());
});
self.addEventListener('message', event => { if(event.data && event.data.type==='SKIP_WAITING') self.skipWaiting(); });
