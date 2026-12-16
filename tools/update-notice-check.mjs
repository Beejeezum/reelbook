import assert from 'node:assert/strict'
import {openBrowser} from './local-browser.mjs'
const b=await openBrowser({reduced:true})
try{
 const notify="document.querySelector('#guideUpdateNotice')?.remove();navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'reelbook-guide-updated',version:'test-new-guide'}}))"
 await b.evaluate("go(2);picture=document.createElement('canvas');picture.width=1000;picture.height=600;shot=picture.toDataURL();points=[[100,100],[300,100],[100,200]]")
 const image=await b.evaluate('shot')
 await b.evaluate(notify);assert.equal(await b.evaluate('shot'),image);assert.equal(await b.evaluate('points.length'),3)
 await b.evaluate('go(3)');await b.evaluate(notify);assert.equal(await b.evaluate('points.length'),3);assert.equal(await b.evaluate('page'),3)
 await b.evaluate("entry(true);document.querySelector('[name=note]').value='private unsaved form';")
 await b.evaluate(notify);assert.equal(await b.evaluate("document.querySelector('[name=note]').value"),'private unsaved form')
 await b.evaluate("modal.close();openFishingInsights();document.querySelector('[data-record]').click();document.querySelector('#shoreSession').elements.tackle.value='private unsaved tackle'")
 await b.evaluate(notify);assert.equal(await b.evaluate("document.querySelector('#shoreSession').elements.tackle.value"),'private unsaved tackle')
 assert.equal(await b.evaluate('fishingInsights.readSessions().length'),0)
 // At-a-glance unresolved status, explicit editions/population referral, and offline expansion.
 await b.send('Network.enable');await b.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
 for(const [i,site] of [[0,-1],[6,-1],[8,2],[8,3],[9,10],[10,-1],[11,3]]){
  await b.evaluate(`go(0);detail(${i},${site});document.querySelectorAll('.limits button')[1].click()`)
  const label=await b.evaluate("document.querySelectorAll('.limits button b')[1].textContent")
  assert.match(label,i===6?/Avoid eating/:/Consumption not verified/)
  const compact=await b.evaluate("document.querySelectorAll('.factNote')[1].textContent"),full=await b.evaluate("document.querySelector('.consumptionGuidance').textContent")
  for(const text of [compact,full]){assert.doesNotMatch(text,/\d+ adult meal|up to 2 adult meals/);assert.match(text,/Offline/)}
  assert.match(full,/2021/);assert.match(full,/2025/);assert.match(full,/person eating/)
  if(i===6)assert.match(await b.evaluate("document.querySelectorAll('.factNote')[1].innerHTML"),/cdc.gov/)
 }
 assert.deepEqual(b.errors,[])
 console.log('PASS update notice preserves unsaved photo, measurement, catch form and shore form; no automatic reload/save. Offline compact/full saltwater, Barracuda and freshwater referrals, editions and person-specific uncertainty')
}finally{await b.close()}
