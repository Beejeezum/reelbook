import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './local-browser.mjs'
const out='/tmp/reelbook-refinements/final';await mkdir(out,{recursive:true})
for(const width of [393,1280]){
 const b=await openBrowser({width,height:width===393?852:900,reduced:true})
 try{
  await b.evaluate(`window.requests=[];window.networkMode='fresh';window.realFetch=fetch;
   window.fetch=async(url,options)=>{requests.push({url:String(url),method:options?.method||'GET',body:options?.body||null,credentials:options?.credentials});if(networkMode==='offline')throw Error('offline');
    if(String(url).includes('/points/'))return new Response(JSON.stringify({properties:{forecastHourly:'https://api.weather.gov/gridpoints/MFL/'+(String(url).includes('26.4811')?'111,82':'112,81')+'/forecast/hourly'}}));
    await new Promise(r=>setTimeout(r,String(url).includes('111,82')?120:20));
    return new Response(JSON.stringify({properties:{updateTime:new Date(Date.now()-(networkMode==='stale'?13:1)*3600000).toISOString(),periods:networkMode==='missing'?[]:[{startTime:new Date(Date.now()-3600000).toISOString(),endTime:new Date(Date.now()+3600000).toISOString(),temperature:70,temperatureUnit:'F',shortForecast:'Cloudy',windDirection:'N',windSpeed:'10 mph'}]}}));};openFishingInsights()`)
  assert.equal(await b.evaluate('requests.length'),0)
  assert.equal(await b.evaluate('fishingInsights.readSessions().length'),0)
  assert.match(await b.evaluate('main.innerText'),/Water temperature unavailable/)
  assert.equal(await b.evaluate("document.querySelector('a[href*=JPP_ADAMap]')!==null"),true)
  await b.screenshot(`${out}/${width}-insights.png`)
  await b.evaluate("document.querySelectorAll('[data-forecast]').forEach(b=>b.click())")
  await b.until("[...document.querySelectorAll('[id^=forecast-]')].every(e=>e.textContent.includes('70°F air'))")
  assert.equal(await b.evaluate('requests.length'),4)
  assert.equal(await b.evaluate("requests.every(r=>new URL(r.url).origin==='https://api.weather.gov' && ['/points/','/gridpoints/'].some(p=>new URL(r.url).pathname.startsWith(p)) && r.method==='GET' && r.body===null && r.credentials==='omit')"),true)
  await b.evaluate("networkMode='stale';document.querySelector('[data-forecast]').click()")
  await b.until("document.querySelector('#forecast-ida-west').textContent.includes('Forecast stale')")
  assert.doesNotMatch(await b.evaluate("document.querySelector('#forecast-ida-west').textContent"),/No weather was fetched/)
  await b.evaluate("networkMode='missing';document.querySelector('[data-forecast]').click()")
  await b.until("document.querySelector('#forecast-ida-west').textContent.includes('Forecast unavailable')")
  await b.evaluate("networkMode='offline';document.querySelector('[data-forecast]').click()")
  await b.until("document.querySelector('#forecast-ida-west').textContent.includes('provider unavailable')")
  const before=await b.evaluate('requests.length')
  await b.evaluate("document.querySelector('[data-record]').click();document.querySelector('#shoreSession').requestSubmit()")
  assert.equal(await b.evaluate('fishingInsights.readSessions().length'),0)
  await b.evaluate(`const f=document.querySelector('#shoreSession');f.elements.startedAt.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000-3600000).toISOString().slice(0,16);f.elements.minutes.value='30';f.elements.outcome.value='blank';f.elements.tackle.value='private sentinel tackle';f.dispatchEvent(new Event('input'));f.requestSubmit()`)
  assert.equal(await b.evaluate('fishingInsights.readSessions().length'),1)
  assert.equal(await b.evaluate('fishingInsights.readSessions()[0].catches'),0)
  assert.equal(await b.evaluate('requests.length'),before)
  await b.evaluate('openFishingInsights()')
  assert.equal(await b.evaluate('fishingInsights.readSessions().length'),1)
  assert.match(await b.evaluate("document.querySelector('#insightHistory').textContent"),/private sentinel tackle/)
  // Future-end prevention and legacy unknown attribution are independent of storage.
  assert.equal(await b.evaluate(`(()=>{try{fishingInsights.makeSession({bankId:'ida-west',startedAt:new Date().toISOString(),minutes:60,outcome:'blank'});return false}catch{return true}})()`),true)
  await b.evaluate("window.exported=[];window.realCreate=URL.createObjectURL;URL.createObjectURL=blob=>{exported.push(blob);return realCreate(blob)};document.querySelector('#exportShore').click()")
  assert.match(await b.evaluate('exported[0].text()'),/private sentinel tackle/)
  await b.evaluate("document.querySelector('[data-delete-session]').click()")
  assert.equal(await b.evaluate('fishingInsights.readSessions().length'),0)
  assert.equal(await b.evaluate('requests.length'),before)
  assert.equal(await b.evaluate('document.body.scrollWidth<=innerWidth'),true)
  assert.deepEqual(b.errors,[])
  console.log('PASS',width,'no automatic fetch, concurrent banks, rendered stale/missing/provider failure, explicit blanks, private persistence/export/delete, outbound boundary, future-end guard, narrow layout')
 }finally{await b.close()}
}
