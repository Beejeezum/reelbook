import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {openBrowser} from './local-browser.mjs'
const out=process.argv[2]||'/tmp/reelbook-refinements/final'
await mkdir(out,{recursive:true})
for(const config of [{width:393,height:852},{width:1280,height:900},{width:360,height:640,reduced:true}].filter(c=>!process.env.REELBOOK_TEST_SIZE||String(c.width)===process.env.REELBOOK_TEST_SIZE)){
 const b=await openBrowser(config),label=`${config.width}x${config.height}${config.reduced?'-reduced':''}`
 try{
  await b.evaluate('go(2)')
  await b.until("document.querySelector('#animal')?.width>0 && !document.querySelector('#specimenSpace').hasAttribute('aria-busy')")
  await b.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert.equal(await b.evaluate("document.querySelector('#clue').textContent.trim()"),'Saltwater')
  assert.equal(await b.evaluate("document.querySelector('#names').textContent.includes('/ 12') || document.body.innerText.includes('Tap to explore')"),false)
  await b.screenshot(`${out}/${label}-home.png`)
  const old=await b.evaluate('specimen')
  await b.evaluate("document.querySelector('[aria-label=\"Next fish\"]').click()")
  if(!config.reduced){
   assert.equal(await b.evaluate("document.querySelector('#specimenSpace').getAttribute('aria-busy')"),'true')
   await b.screenshot(`${out}/${label}-departing.png`)
  }
  await b.until(`specimen===${old+1} && !document.querySelector('#specimenSpace').hasAttribute('aria-busy')`)
  await b.evaluate('new Promise(r=>setTimeout(r,1000))')
  assert.match(await b.evaluate("document.querySelector('#names').textContent"),/Snapper/)
  await b.evaluate("document.querySelector('[aria-label=\"Previous fish\"]').click()")
  await b.until(`specimen===${old} && !document.querySelector('#specimenSpace').hasAttribute('aria-busy')`)
  // Navigating away during departure must tear down the renderer and callbacks.
  await b.evaluate("changeSpecimen(1);go(3)")
  await b.evaluate('new Promise(r=>setTimeout(r,750))')
  assert.equal(await b.evaluate("document.querySelector('#animal')"),null)
  assert.equal(await b.evaluate('navigateLagoon'),null)
  assert.equal(await b.evaluate("document.body.innerText.includes('Practice with an example')"),false)
  assert.equal(await b.evaluate("document.querySelector('.measureReference')"),null)
  assert.equal(await b.evaluate("!!document.querySelector('[aria-label=\"Measurement setup and accuracy information\"]')"),true)
  await b.screenshot(`${out}/${label}-measure-start.png`)
  await b.evaluate("document.querySelector('.measureInfo').click()")
  assert.match(await b.evaluate("document.querySelector('dialog').innerText"),/physical ruler/)
  assert.equal(await b.evaluate("!!document.querySelector('dialog a[href*=myfwc]')"),true)
  await b.evaluate('modal.close()')
  const {root}=await b.send('DOM.getDocument')
  const {nodeId}=await b.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#file'})
  await b.send('DOM.setFileInputFiles',{nodeId,files:[resolve('silver.png')]})
  await b.until("!!document.querySelector('#board') && picture?.width>0")
  assert.equal(await b.evaluate("document.querySelector('#measureMethod').hidden"),false)
  // Exercise the actual pointer handlers in rendered canvas coordinates.
  async function tap(x,y){
   const p=await b.evaluate(`(()=>{const r=board.getBoundingClientRect();return {x:r.x+${x}*r.width/board.width,y:r.y+${y}*r.height/board.height}})()`)
   await b.send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1})
   await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1})
  }
  await tap(100,100);await tap(300,100)
  assert.equal(await b.evaluate("document.querySelector('#measureMethod').hidden"),false)
  await tap(100,200);await tap(600,200)
  const actual=await b.evaluate('points');
  for(let i=0;i<4;i++)for(let k=0;k<2;k++)assert.ok(Math.abs(actual[i][k]-[[100,100],[300,100],[100,200],[600,200]][i][k])<.01);
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  assert.equal(await b.evaluate('lengthIn'),+(distance(actual[2],actual[3])*6.14/distance(actual[0],actual[1])).toFixed(1));
  await b.evaluate('points[3][0]=580;paint()');assert.equal(await b.evaluate('lengthIn'),14.7);
  assert.match(await b.evaluate("document.querySelector('#tools').innerText"),/Estimate only/)
  await b.screenshot(`${out}/${label}-measure-result.png`)
  await b.evaluate("[...document.querySelectorAll('#tools button')].find(b=>b.textContent==='Undo').click()")
  assert.equal(await b.evaluate('points.length'),3)
  assert.equal(await b.evaluate('lengthIn'),null)
  await b.evaluate("ref=2;plane=true;points=[];measure()")
  for(const [x,y] of [[100,80],[300,80],[300,235],[100,235],[50,280],[650,280]])await tap(x,y)
  assert.equal(await b.evaluate('lengthIn'),33)
  // Invalid custom scales cannot produce an estimate.
  await b.evaluate("ref=4;plane=false;custom='';points=[[100,100],[300,100],[100,200],[600,200]];measure()")
  assert.equal(await b.evaluate('lengthIn'),null)
  assert.match(await b.evaluate("document.querySelector('#step').textContent"),/valid reference length/)
  await b.evaluate("custom='10';paint()")
  assert.equal(await b.evaluate('lengthIn'),25)
  // Keyboard-only point placement is available on the focusable photo.
  await b.evaluate("points=[];measure();board.focus()")
  for(const key of ['Enter','ArrowRight','Enter','ArrowDown','Enter','ArrowRight','Enter'])await b.send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key})
  assert.equal(await b.evaluate('points.length'),4)
  assert.equal(await b.evaluate('document.body.scrollWidth<=innerWidth'),true)
  assert.deepEqual(b.errors,[])
  console.log('PASS',label,'home labels, next/previous, teardown, info, photo upload, 4/6 point measurement, undo, invalid/custom scale, keyboard, viewport; no JS errors')
 }finally{await b.close()}
}
