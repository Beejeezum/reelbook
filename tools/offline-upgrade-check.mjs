import assert from 'node:assert/strict'
import {mkdtemp,writeFile,readFile,rm,copyFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {openBrowser} from './local-browser.mjs'
const names=execFileSync('git',['ls-tree','--name-only','9373490'],{encoding:'utf8'}).trim().split('\n').filter(n=>/^[a-z0-9-]+\.(js|html|css|png|svg|webmanifest)$/.test(n))
const oldAssets=['./',...names.filter(n=>n!=='offline.js').map(n=>'./'+n)]
for(const workflow of ['photo','measurement','form']){
 const root=await mkdtemp(join(tmpdir(),'reelbook-offline-fixture-'))
 for(const name of names)await writeFile(join(root,name),execFileSync('git',['show',`9373490:${name}`],{maxBuffer:10*1024*1024}))
 const worker=`const id='reelbook-shell-20261216-r15',assets=${JSON.stringify(oldAssets)};self.addEventListener('install',e=>e.waitUntil(caches.open(id).then(c=>c.addAll(assets))));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!assets.some(a=>new URL(a,self.registration.scope).href===e.request.url))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))});`
 await writeFile(join(root,'offline.js'),worker)
 const b=await openBrowser({rootDir:root,reduced:true})
 try{
  await b.evaluate("navigator.serviceWorker.register('/offline.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready)")
  await b.until('!!navigator.serviceWorker.controller')
  await b.evaluate("localStorage.setItem('private-preservation-probe','keep');access('put',{id:777,note:'saved private record'})")
  if(workflow==='form')await b.evaluate("entry(true);document.querySelector('[name=note]').value='unsaved form probe'")
  else await b.evaluate(`window.unsavedPhoto=document.createElement('canvas');unsavedPhoto.width=1000;unsavedPhoto.height=600;shot=unsavedPhoto.toDataURL();picture=unsavedPhoto;points=[[100,100],[300,100],[100,200]];lengthIn=null;${workflow==='measurement'?'go(3)':''}`)
  const marker=await b.evaluate("({shot,points:JSON.stringify(points),note:document.querySelector('[name=note]')?.value||null})")
  // Replace published fixture assets with current local source. Empty coast files
  // stand in only for unavailable build output; no map behavior is claimed here.
  for(const name of [...names,'fishing-insights.js','waterlife-data.js','waterlife.js'])await copyFile(name,join(root,name))
  await writeFile(join(root,'coast.js'),'// cache-lifecycle fixture, not a bundled map')
  await writeFile(join(root,'coast.css'),'/* cache-lifecycle fixture */')
  if(workflow==='photo'){
   const silver=await readFile(join(root,'silver.png'));await rm(join(root,'silver.png'))
   await b.evaluate("navigator.serviceWorker.getRegistration().then(async r=>{await r.update();await new Promise(resolve=>{const w=r.installing;if(!w){resolve();return}w.addEventListener('statechange',()=>{if(w.state==='redundant')resolve()})})})")
   assert.equal(await b.evaluate("caches.keys().then(k=>k.includes('reelbook-shell-20261216-r15'))"),true)
   assert.equal(await b.evaluate("localStorage.getItem('private-preservation-probe')"),'keep')
   await writeFile(join(root,'silver.png'),silver)
  }
  await b.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())")
  await b.until("caches.keys().then(k=>k.includes('reelbook-shell-20261216-r17')&&!k.includes('reelbook-shell-20261216-r15'))")
  assert.deepEqual(await b.evaluate("({shot,points:JSON.stringify(points),note:document.querySelector('[name=note]')?.value||null})"),marker)
  // Critical legacy limitation: claim does not rewrite old in-memory JavaScript.
  assert.equal(await b.evaluate('typeof foodGuidance'), 'undefined')
  await b.send('Network.enable');await b.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
  const origin=await b.evaluate('location.origin')
  await b.send('Page.navigate',{url:origin+'/'})
  await b.until("document.readyState==='complete' && typeof foodGuidance==='function'")
  await b.evaluate('go(0);detail(8,3)')
  const text=await b.evaluate("document.querySelector('.consumptionGuidance').textContent")
  assert.match(text,/not verified/);assert.doesNotMatch(text,/1 adult meal\/week|up to 2 adult meals/)
  assert.equal(await b.evaluate("localStorage.getItem('private-preservation-probe')"),'keep')
  assert.equal(await b.evaluate("access('getAll').then(a=>a.some(x=>x.id===777&&x.note==='saved private record'))"),true)
  assert.match(await b.evaluate("document.querySelector('[data-online-advisory]').textContent"),/Offline/)
  console.log('PASS old-cache upgrade → offline reopen, saved records preserved, unsaved '+workflow+' untouched; legacy running page intentionally remains old until reopen'+(workflow==='photo'?'; failed install retains previous worker':''))
 }finally{await b.close();await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
}
