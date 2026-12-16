import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {openBrowser} from './local-browser.mjs'
const b=await openBrowser({width:360,height:640,reduced:true})
try{
 for(const plane of [false,true]){
  await b.evaluate(`shot=picture=null;points=[];plane=${plane};ref=${plane?2:0};go(3);file.value=''`)
  const {root}=await b.send('DOM.getDocument'),{nodeId}=await b.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#file'})
  await b.send('DOM.setFileInputFiles',{nodeId,files:[resolve('silver.png')]})
  await b.until("!!document.querySelector('#board') && document.querySelector('#measurePhotoStatus').textContent.includes('Photo ready')")
  // No toast timeout or arbitrary delay: scroll the photo into the usable field.
  await b.evaluate("board.scrollIntoView({block:'center',behavior:'instant'})")
  assert.equal(await b.evaluate("!!document.querySelector('.toast')"),false)
  const fixture=plane?[[100,80],[300,80],[300,235],[100,235],[50,280],[650,280]]:[[100,100],[300,100],[100,200],[600,200]]
  for(const [x,y] of fixture){const p=await b.evaluate(`(()=>{const r=board.getBoundingClientRect();return {x:r.x+${x}*r.width/board.width,y:r.y+${y}*r.height/board.height}})()`);assert.equal(await b.evaluate(`document.elementFromPoint(${p.x},${p.y})===board`),true);await b.send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});await b.send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1})}
  assert.equal(await b.evaluate('points.length'),plane?6:4);assert.ok(await b.evaluate('lengthIn>0'))
 }
 assert.deepEqual(b.errors,[]);console.log('PASS 360×640 reduced motion immediate upload → pointer taps in both modes; no toast obstruction; accessible inline photo status')
}finally{await b.close()}
