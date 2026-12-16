import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
process.env.REELBOOK_PASS='example-only-invalid'
process.env.OPENAI_API_KEY='fake-for-test'
const {default:handler,grade}=await import('./identify.mjs')
test('unauthorized and invalid requests stop before billable calls',async()=>{
 const origin='https://example.org'
 const request=(pass,data)=>handler(new Request(origin+'/api/identify',{method:'POST',headers:{origin,'content-type':'application/json','x-reelbook':pass},body:JSON.stringify(data)}))
 assert.equal((await request('',{})).status,401)
 assert.equal((await request(process.env.REELBOOK_PASS,{})).status,400)
 assert.equal((await request(process.env.REELBOOK_PASS,{stage:'review',token:'fake',photo:'data:image/jpeg;base64,/9j/AAAA'})).status,409)
})
test('contradictions or low image quality veto a strong match',()=>{
 const a={scientific:'Lepomis macrochirus'},v={...a,verdict:'supported',conflict:'none',confirmed:['ear flap','fin spot']}
 assert.equal(grade({quality:'clear'},a,a,v).rating,'Strong')
 assert.equal(grade({quality:'clear'},a,{scientific:'other'},v).rating,'Inconclusive')
 assert.equal(grade({quality:'poor'},a,a,v).rating,'Inconclusive')
})
test('all classic browser scripts parse',()=>{
 for(const [,src] of readFileSync('index.html','utf8').matchAll(/<script src=([^>]+)>/g))new vm.Script(readFileSync(src,'utf8'),{filename:src})
})
test('an outline alone cannot display a species or trigger harvest advice',()=>{
 const out={innerHTML:''}
 const context=vm.createContext({location:{protocol:'file:'},$:()=>out,btn:()=>'',fish:[{name:'Great Barracuda',marks:[]}]})
 vm.runInContext(readFileSync('vision.js','utf8'),context)
 context.showMatch({type:'shape',ids:[0],trace:'image'})
 assert.match(out.innerHTML,/Outline only/)
 assert.doesNotMatch(out.innerHTML,/Barracuda|season|eating/)
 assert.equal(context.pickResult([{label:'common snook fish',score:.01}]).type,'unknown')
})
test('conflicting views show both candidates without harvest advice',()=>{
 const out={innerHTML:''}
 const context=vm.createContext({location:{protocol:'file:'},$:()=>out,btn:()=>'',esc:x=>x,fish:[{name:'Common Snook'},{name:'Snapper'}]})
 vm.runInContext(readFileSync('vision.js','utf8'),context)
 context.showMatch({type:'split',first:{ids:[0]},second:{ids:[1]}})
 assert.match(out.innerHTML,/Views disagree.*Common Snook.*Snapper/)
 assert.doesNotMatch(out.innerHTML,/season|eating|rules/i)
})
test('every species and location has a labeled interactive rig',()=>{
 const src=readFileSync('field.js','utf8')
 const c=vm.createContext({})
 vm.runInContext(src.slice(src.indexOf('const rigDrawings=')),c)
 const drawings=vm.runInContext('[...fishRigs,...spotRigs].map(key=>rigFigure(key,true))',c)
 assert.equal(drawings.length,25)
 for(const d of drawings){
  assert.match(d,/Main line/)
  assert.match(d,/explainRig/)
  assert.match(d,/Bait|Lure/)
  assert.doesNotMatch(d,/undefined/)
 }
})
test('closed season and Caloosa exceptions override the generic summary',()=>{
 const app=readFileSync('app.js','utf8'),c=vm.createContext({place:3,link:()=>'',ic:()=>'',snookClosed:()=>true})
 vm.runInContext(readFileSync('fish.js','utf8')+app.slice(app.indexOf('function dailyLimit'),app.indexOf('function detail(')),c)
 for(const i of [0,8])assert.match(c.catchFacts(i),/Release now.*No harvest/s)
 assert.match(c.catchFacts(10),/8″ total minimum/)
 assert.match(c.catchFacts(10),/20 panfish combined/)
 assert.doesNotMatch(c.catchFacts(10),/50 listed/)
 assert.match(c.catchFacts(10,-1),/50 listed/)
 assert.match(c.catchFacts(6),/Avoid eating/)
})
test('habitat compass uses geographic north and wraps the eight directions',()=>{
 const src=readFileSync('coast.jsx','utf8')
 const c=vm.createContext({})
 vm.runInContext(src.slice(src.indexOf('function direction('),src.indexOf('function HabitatPanel')),c)
 const bank=[26.48112,-80.08261]
 assert.equal(c.direction(bank,[26.48070,-80.08260]),'S')
 assert.equal(c.direction(bank,[26.48837,-80.08116]),'N')
 assert.equal(c.direction(bank,[26.48112,-80.084]),'W')
 assert.equal(c.direction(bank,[26.483,-80.0805]),'NE')
})
