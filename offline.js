// Cache only the fixed, public guide assets on a dedicated HTTPS origin.
// Never cache API calls, draft images, map tiles or remote reference photos.
const cacheId='reelbook-shell-20261216-r11'
const assets=['./coast.css','./coast.js','./','./index.html','./app.webmanifest','./mark.svg','./water.png','./silver.png','./swim.js','./lagoon.js','./plate.png','./extra.css','./fish.js','./spots.js','./photos.js','./scout.js','./camera.js','./scan.js','./perspective.js','./conditions.js','./outlines.js','./shape.js','./vision.js','./field.js','./app.js']
const urls=new Set(assets.map(a=>new URL(a,self.registration.scope).href))
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheId).then(c=>c.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('reelbook-shell-')&&k!==cacheId).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!urls.has(e.request.url))return
 e.respondWith(caches.open(cacheId).then(async c=>{
   try{let r=await fetch(e.request);return r.ok||r.status<500?r:await c.match(e.request)||r}
   catch{return await c.match(e.request)||Response.error()}
 }))
})
