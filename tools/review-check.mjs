import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {pngPixels} from './png-pixels.mjs'
import {openBrowser} from './local-browser.mjs'
const b=await openBrowser({width:393,height:852,reduced:true})
const key=async key=>b.send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key})
try{
 await b.evaluate('window.originalSwim=swimmingFish;window.drawCalls=0;window.swimmingFish=(...args)=>{const e=originalSwim(...args),d=e.draw;e.draw=(...a)=>{drawCalls++;return d(...a)};return e};go(2)')
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='webgl'")
 assert.equal(await b.evaluate("!!document.querySelector('#alternate')"),false)
 // Reduced motion is stable across frames, rather than merely hiding CSS transitions.
 const still=await b.evaluate("animal.style.transform")
 const pixelHash=async()=>{
  const clip=await b.evaluate("(()=>{const r=animal.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()")
  const image=await b.send('Page.captureScreenshot',{format:'png',clip});await writeFile('/tmp/reelbook-refinements/static-'+Date.now()+'.png',Buffer.from(image.data,'base64'));return pngPixels(Buffer.from(image.data,'base64'))
 };
 await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const firstPixels=await pixelHash(),draws=await b.evaluate('drawCalls');
 await b.evaluate('new Promise(r=>setTimeout(r,300))')
 assert.equal(await b.evaluate('animal.style.transform'),still)
 const laterPixels=await pixelHash();assert.equal(laterPixels.width,firstPixels.width);assert.equal(laterPixels.height,firstPixels.height);
 let maxDelta=0;for(let i=0;i<firstPixels.pixels.length;i++)maxDelta=Math.max(maxDelta,Math.abs(firstPixels.pixels[i]-laterPixels.pixels[i]));
 assert.ok(maxDelta<=1,'Only one-level compositor dithering is allowed, not animated pixels');
 assert.equal(await b.evaluate('drawCalls'),draws,'No continued geometry/shader draws in reduced motion');
 await b.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]})
 await b.until("getComputedStyle(document.querySelector('.motion')).display!=='none'")
 await b.evaluate('changeSpecimen(1);changeSpecimen(1);changeSpecimen(-1)')
 await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 assert.equal(await b.evaluate("document.querySelector('#marks').hidden"),true)
 await b.until('specimen===1')
 // Pause during arrival cancels the transition, preserving operable controls.
 await b.evaluate('pauseLagoon()')
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='webgl'")
 assert.equal(await b.evaluate("[...document.querySelectorAll('.flip')].some(b=>b.disabled)"),false)
 // Forced incoming mesh failure must retain an escape path.
 await b.evaluate('restWater=false;lagoon();window.realBuild=buildStudy;window.buildStudy=()=>{throw Error("test build failure")};changeSpecimen(1)')
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='illustration-fallback'")
 assert.equal(await b.evaluate("document.querySelector('#specimenSpace').hasAttribute('aria-busy')"),false)
 assert.equal(await b.evaluate("[...document.querySelectorAll('.flip')].some(b=>b.disabled)"),false)
 await b.evaluate('window.buildStudy=realBuild;changeSpecimen(-1)')
 await b.until("document.querySelector('#specimenSpace').dataset.renderer==='webgl'")
 // Runtime preference changes during departure resolve without stranded busy state.
 await b.evaluate('restWater=false;lagoon();changeSpecimen(1)')
 await b.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 await b.until("!document.querySelector('#specimenSpace').hasAttribute('aria-busy') && getComputedStyle(document.querySelector('.motion')).display==='none'")
 const x=await b.evaluate('animal.style.transform');await b.evaluate('new Promise(r=>setTimeout(r,200))');assert.equal(await b.evaluate('animal.style.transform'),x)
 await b.evaluate('changeSpecimen(1);go(3)')
 assert.equal(await b.evaluate('navigateLagoon'),null)
 await b.evaluate("const im=document.createElement('canvas');im.width=1000;im.height=600;picture=im;shot=im.toDataURL();current=4;points=[];measure()")
 for(const plane of [false,true]){
  await b.evaluate(`plane=${plane};ref=0;points=[];measure()`)
  const instructions=await b.evaluate("document.querySelector('#placementGuide').textContent")
  assert.match(instructions,/center of the tail fork/);assert.match(instructions,plane?/four reference corners/:/both ends of the reference/)
  assert.equal(await b.evaluate("!!document.querySelector('#placementGuide a[href*=myfwc]')"),true)
  // Meaningful keyboard-only placement: use one CSS-pixel step mapped to the image.
  const positions=plane?[[100,100],[500,100],[500,270],[100,270],[100,350],[700,350]]:[[100,100],[500,100],[100,350],[700,350]]
  // Seed the keyboard cursor by moving from center through real key events.
  let cursor=[500,300]
  await b.evaluate('board.focus()')
  const scale=await b.evaluate('board.width/board.clientWidth')
  for(const target of positions){
   for(const [axis,positive,negative] of [[0,'ArrowRight','ArrowLeft'],[1,'ArrowDown','ArrowUp']]){
    const delta=Math.round((target[axis]-cursor[axis])/scale)
    for(let i=0;i<Math.abs(delta);i++)await key(delta>0?positive:negative)
    cursor[axis]+=delta*scale
   }
   await key('Enter')
  }
  assert.ok(await b.evaluate('lengthIn>0'))
  const stored=await b.evaluate('points');
  const expected=plane?await b.evaluate('perspectiveEstimate(points,refs[ref][1],2.61).length') : Math.hypot(stored[2][0]-stored[3][0],stored[2][1]-stored[3][1])*6.14/Math.hypot(stored[0][0]-stored[1][0],stored[0][1]-stored[1][1]);
  assert.equal(await b.evaluate('lengthIn'),+expected.toFixed(1));
  for(let i=0;i<positions.length;i++)await key('Enter');
  assert.match(await b.evaluate('keyboardMeasure.textContent'),new RegExp('Editing point '+positions.length));
  await b.evaluate("[...document.querySelectorAll('#tools button')].find(b=>b.textContent==='Undo').click();board.focus()");
  assert.match(await b.evaluate('keyboardMeasure.textContent'),/Last point removed/);
  await key('ArrowRight');assert.match(await b.evaluate('keyboardMeasure.textContent'),/Cursor ready/);
  await key('Enter');await key('Enter')
  assert.match(await b.evaluate("keyboardMeasure.textContent"),/Editing point/)
  await b.evaluate("[...document.querySelectorAll('#tools button')].find(b=>b.textContent==='Reset').click();board.focus()")
  await key('ArrowRight');await key('Enter')
  assert.equal(await b.evaluate('points.length'),1)
  await b.evaluate('points=[];paint();board.focus()');await key('ArrowLeft')
 }
 // A true projective image of an 11×8.5 reference and a known 20-inch fish.
 const project=([x,y])=>[(100+28*x+2*y)/(1+.004*x+.003*y),(80+1.5*x+24*y)/(1+.004*x+.003*y)]
 const fixture=[[0,0],[11,0],[11,8.5],[0,8.5],[-4,13],[16,13]].map(project)
 await b.evaluate(`ref=2;plane=true;points=${JSON.stringify(fixture)};measure()`)
 assert.equal(await b.evaluate('lengthIn'),20)
 const oracle=await b.evaluate('perspectiveEstimate(points,11,8.5)');assert.ok(Math.abs(oracle.length-20)<1e-9)
 await b.evaluate('points=[points[0],points[2],points[1],points[3],points[4],points[5]];paint()')
 assert.equal(await b.evaluate('lengthIn'),null)
 assert.match(await b.evaluate('step.textContent'),/corners in order/)
 await b.evaluate('points=[[0,0],[300,0],[310,10],[10,10],[100,20],[500,20]];paint()')
 assert.equal(await b.evaluate('lengthIn'),null)
 assert.deepEqual(b.errors,[])
 console.log('PASS WebGL success, stable/dynamic reduced motion, rapid transition, pause/interruption, forced build failure/recovery, marker hiding, 4/6-point keyboard/Reset, projected oracle and rejected corners; no JS errors')
}finally{await b.close()}
