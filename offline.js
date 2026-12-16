// Cache only the fixed, public guide assets on a dedicated HTTPS origin.
// Never cache API calls, draft images, map tiles or remote reference photos.
const cacheId='reelbook-shell-20261216-r17'
const assets=['./waterlife-data.js','./waterlife.js','./fishing-insights.js','./coast.css','./coast.js','./','./index.html','./app.webmanifest','./mark.svg','./water.png','./silver.png','./swim.js','./lagoon.js','./plate.png','./extra.css','./fish.js','./spots.js','./photos.js','./scout.js','./camera.js','./scan.js','./perspective.js','./conditions.js','./outlines.js','./shape.js','./vision.js','./field.js','./app.js']
const urls=new Set(assets.map(a=>new URL(a,self.registration.scope).href))
// A new guide must not inherit old HTTP-cache advice. Upgrade only after all
// public assets have arrived; failed/offline installation leaves the prior worker.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheId);
 await c.addAll(assets.map(a=>new Request(new URL(a,self.registration.scope),{cache:'reload'})));
 await self.skipWaiting();
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('reelbook-shell-')&&k!==cacheId).map(k=>caches.delete(k)));
 await self.clients.claim();
 for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({type:'reelbook-guide-updated',version:cacheId});
 // Catch records and photos in IndexedDB/localStorage are never migrated/deleted.
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!urls.has(e.request.url))return
 e.respondWith(caches.open(cacheId).catch(()=>null).then(async c=>{
   try{let r=await fetch(e.request);if(r.ok){try{await c?.put(e.request,r.clone())}catch{}return r}return await c?.match(e.request)||r}
   catch{return await c?.match(e.request)||Response.error()}
 }))
})
