import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openBrowser} from './local-browser.mjs'
const out=process.argv[2]||'/tmp/reelbook-refinements/final'
await mkdir(out,{recursive:true})
const b=await openBrowser({reduced:true})
try{
 await b.until('silver.naturalWidth>0')
 const results=await b.evaluate(`(()=>{
 haltLagoon();const c=document.createElement('canvas');c.width=640;c.height=300;
 const atlas=document.createElement('canvas');atlas.width=1280;atlas.height=12*170;const g=atlas.getContext('2d');g.fillStyle='#06313b';g.fillRect(0,0,atlas.width,atlas.height);
 const stats=[];
 for(let n=0;n<fish.length;n++){
  const p=document.createElement('canvas'),ctx=p.getContext('2d');let [x,y,w,h]=rects[n];const hero=n===0;
  if(hero){w=960;h=320}p.width=w;p.height=h;if(hero)ctx.drawImage(silver,0,0,w,h);else ctx.drawImage(plate,x,y,w,h,0,0,w,h);
  const mesh=buildStudy(ctx.getImageData(0,0,w,h),[.12,.155,.16,.135,.11,.145,.08,.105,.15,.155,.14,.16][n],hero);
  if(!mesh.xyz.every(Number.isFinite)||!mesh.normal.every(Number.isFinite))throw Error('Nonfinite mesh '+n);
  const engine=swimmingFish(c,mesh),gl=c.getContext('webgl2')||c.getContext('webgl');
  let rimMismatches=0;const boundary=new Map();
  // Front-face triangles are followed by their mirrored rear triangle.
  for(let i=0;i<mesh.indices.length;i+=6){const [a,b,c]=mesh.indices.slice(i,i+3);for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=u<v?u+','+v:v+','+u;boundary.set(k,(boundary.get(k)||0)+1)}}
  for(const [key,count] of boundary)if(count===1)for(const a of key.split(',').map(Number)){if(mesh.xyz[3*a+2]!==mesh.xyz[3*(a+1)+2])rimMismatches++}
  for(const [j,[yaw,pitch]] of [[0,0],[Math.PI/2,0],[0,Math.PI/2],[0,-Math.PI/2]].entries()){
   engine.draw(0,yaw,pitch,0);gl.finish();const pixels=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let opaque=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])opaque++;
   if(opaque<50||gl.getError())throw Error('Failed angle '+n+'/'+j);
   g.drawImage(c,j*320,n*170,320,150);g.fillStyle='white';g.font='12px system-ui';g.fillText(fish[n].name+' / '+['side','head-on','top','ventral'][j],j*320+5,n*170+165);
  }
  stats.push({species:fish[n].name,vertices:mesh.xyz.length/3,rimMismatches});engine.destroy();
 }
 return {stats,png:atlas.toDataURL('image/png').split(',')[1]};})()`)
 assert.ok(results.stats.every(x=>x.rimMismatches===0),'Both flanks meet at a common boundary')
 await writeFile(out+'/all-species-angles.png',Buffer.from(results.png,'base64'))
 console.log('PASS all 12 species, four rendered angles each, finite meshes, welded rims, nonempty GPU pixels, no GL error')
 // Force actual WebGL1 creation instead of accepting a software fallback.
 await b.evaluate("window.originalGetContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:originalGetContext.call(this,type,...args)};go(2)")
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='webgl'")
 assert.equal(await b.evaluate("animal.getContext('webgl').getParameter(animal.getContext('webgl').VERSION).includes('WebGL 1.0')"),true)
 assert.equal(await b.evaluate("animal.getContext('webgl').getError()"),0)
 await b.screenshot(out+'/webgl1.png')
 await b.evaluate("HTMLCanvasElement.prototype.getContext=originalGetContext;window.realSwim=swimmingFish;window.swimmingFish=()=>{throw Error('forced unavailable')};specimen=10;lagoon()")
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='software'")
 await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 assert.equal(await b.evaluate("(()=>{const c=document.querySelector('#alternate');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)})()"),true)
 await b.screenshot(out+'/software-fallback.png')
 assert.deepEqual(b.errors,[])
 console.log('PASS forced WebGL1 link/draw and actual software-fallback painted pixels; Chrome/SwiftShader only')
}finally{await b.close()}
