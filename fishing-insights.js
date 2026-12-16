// Local, explicit-action shore planning. No GPS, background fetches or uploads.
(() => {
'use strict'
const VERSION='shore-baseline-1',SCHEMA=1,KEY='reelbook-shore-sessions-v1',REVIEWED='2026-12-16'
const SOURCES={
 shore:'https://discover.pbc.gov/parks/Amenities/Fishing.aspx',
 chain:'https://myfwc.com/fishing/freshwater/sites-forecasts/s/osborne-chain-of-lakes/',
 nws:'https://www.weather.gov/documentation/services-web-api',
 pollution:'https://floridadep.gov/AlgalBloom',
 advisory:'https://dchpexternalapps.doh.state.fl.us/fishadvisory/'
}
const banks=[
 {id:'ida-west',name:'Lake Ida West Park',water:'Lake Ida',address:'1455 Lake Ida Road, Delray Beach',lat:26.4811,lng:-80.0826,source:'https://discover.pbc.gov/parks/Locations/Lake-Ida-West.aspx',why:'County lists freshwater shore fishing, regular parking and walking paths.',arrival:'Use the public park entrance on Lake Ida Road. Follow park paths to a permitted bank with a clear casting area; check signs and stay clear of launches.',hours:'Sunrise–sunset'},
 {id:'john-prince',name:'John Prince Memorial Park',water:'Lake Osborne',address:'2520 Lake Worth Road or 4759 South Congress Avenue, as marked on the official map',lat:26.6100,lng:-80.0770,source:'https://discover.pbc.gov/parks/Locations/John-Prince.aspx',why:'County lists freshwater shore fishing, regular parking and lake frontage.',arrival:'Use a marked entrance on the April 2026 official map. Some Sixth Avenue frontage is marked no park access; do not route to that frontage. The path to an actual permitted casting spot, accessibility and current closures are not field-verified. Check signs and avoid ramps.',map:'https://discover.pbc.gov/parks/Publications/JPP_ADAMap.pdf',hours:'Park sunrise–sunset'}
]
const text=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const a=(url,label)=>`<a href="${text(url)}" target="_blank" rel="noreferrer">${text(label)} ↗</a>`
const when=v=>v?new Date(v).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'Not available'
function forecastObservation(data,bankId,now=Date.now()){
 const p=data?.properties,issued=Date.parse(p?.updateTime),retrievedAt=new Date(now).toISOString()
 const period=p?.periods?.find(x=>Date.parse(x.startTime)<=now&&Date.parse(x.endTime)>now)
 const base={schemaVersion:SCHEMA,kind:'forecast',bankId,source:SOURCES.nws,issuedAt:Number.isFinite(issued)?new Date(issued).toISOString():null,retrievedAt,observedAt:null,spatialScope:'NWS forecast grid at public park coordinates; not a bank sensor',reuse:'NWS API open data; no endorsement'}
 if(!Number.isFinite(issued)||issued>now+300000||!period)return {...base,state:'unavailable',reason:'Missing source issue time or valid forecast period.'}
 const validFrom=period.startTime,validUntil=period.endTime
 if(now-issued>12*3600000)return {...base,validFrom,validUntil,state:'stale',reason:'NWS source update is over 12 hours old.'}
 if(!Number.isFinite(period.temperature)||!['F','C'].includes(period.temperatureUnit)||typeof period.shortForecast!=='string')return {...base,state:'unavailable',reason:'Required forecast fields are missing.'}
 return {...base,state:'current',validFrom,validUntil,value:{airTemperature:period.temperature,unit:period.temperatureUnit,summary:period.shortForecast,windSpeed:String(period.windSpeed||'Unavailable'),windDirection:String(period.windDirection||'')}}
}
function forecastState(observation,now=Date.now()){
 if(!observation)return 'unavailable'
 if(observation.state!=='current')return observation.state
 if(now-Date.parse(observation.issuedAt)>12*3600000||now-Date.parse(observation.retrievedAt)>15*60000||Date.parse(observation.validUntil)<=now)return 'stale'
 return 'current'
}
function makeSession(input,{now=Date.now(),id=crypto.randomUUID(),conditions=null}={}){
 if(!banks.some(b=>b.id===input.bankId))throw Error('Choose a bank.')
 if(!input.startedAt||!Number.isFinite(Date.parse(input.startedAt))||Date.parse(input.startedAt)>now+300000)throw Error('Enter a valid session start time, not in the future.')
 if(String(input.minutes??'').trim()===''||!Number.isFinite(Number(input.minutes))||Number(input.minutes)<1||!Number.isInteger(Number(input.minutes))||Number(input.minutes)>1440)throw Error('Enter time spent in minutes, from 1 to 1440.')
 if(!['blank','caught','scouting','incomplete'].includes(input.outcome))throw Error('Choose what happened. An empty form is not a no-catch trip.')
 let targetCatches=input.outcome==='blank'?0:null,otherCatches=input.outcome==='blank'?0:null;
 if(input.outcome==='caught'){
  for(const key of ['targetCatches','otherCatches'])if(String(input[key]??'').trim()===''||!Number.isInteger(Number(input[key]))||Number(input[key])<0||Number(input[key])>999)throw Error('Enter confirmed black bass and other/unknown counts separately, using zero when none.');
  targetCatches=Number(input.targetCatches);otherCatches=Number(input.otherCatches);
  if(targetCatches+otherCatches<1)throw Error('Choose no catches, or enter at least one fish.');
 }
 const catches=targetCatches===null?null:targetCatches+otherCatches;
 const start=Date.parse(input.startedAt),end=start+Number(input.minutes)*60000;
 if(end>now)throw Error('Session ends in the future. Enter the actual start and time spent, or finish the record after fishing.');
 const association=conditions&&conditions.bankId===input.bankId&&forecastState(conditions,now)==='current'&&Date.parse(conditions.issuedAt)<=start&&Date.parse(conditions.validFrom)<=start&&Date.parse(conditions.validUntil)>=end;
 const retrospective=association&&Date.parse(conditions.retrievedAt)>end;
 const clean=(v,max)=>String(v||'').trim().slice(0,max)
 return {schemaVersion:SCHEMA,id,createdAt:new Date(now).toISOString(),startedAt:new Date(input.startedAt).toISOString(),bankId:input.bankId,target:'black-bass',mode:'shore',minutes:Number(input.minutes),outcome:input.outcome,catches,targetCatches,otherCatches,tackle:clean(input.tackle,200),changes:clean(input.changes,250),stopReason:clean(input.stopReason,200),policyVersion:VERSION,observations:association?[{...structuredClone(conditions),association:retrospective?'retrospective-forecast-context':'forecast-context-not-observed'}]:[],observationAssociation:association?(retrospective?'Retrospective forecast context, retrieved after the session; not observed conditions or what the angler saw.':'Forecast context, not observed conditions; issue/validity cover the session and freshness was rechecked at save.'):'No time-matched current forecast verified for this session.',sharing:{eligible:false,consentVersion:null},locationScope:'public park only; no device location collected'}
}
function evaluateSessions(records,version=VERSION){
 if(version!==VERSION)throw Error('Unsupported policy. Roll back to '+VERSION)
 const eligible=records.filter(s=>s.schemaVersion===SCHEMA&&s.policyVersion===version&&s.mode==='shore'&&s.target==='black-bass'&&['blank','caught'].includes(s.outcome)&&Number.isFinite(s.minutes)&&s.minutes>0)
 const unknownAttribution=eligible.filter(s=>!Number.isInteger(s.targetCatches)||!Number.isInteger(s.otherCatches)).length;
 return {unknownAttribution,policyVersion:version,completed:eligible.length,blank:eligible.filter(s=>s.outcome==='blank').length,minutes:eligible.reduce((n,s)=>n+s.minutes,0),catches:unknownAttribution?null:eligible.reduce((n,s)=>n+s.targetCatches,0),interpretation:'Private descriptive totals only. No catch probability, causal effect or validated prediction.'}
}
let observations={},draft={},generation=0,requests={},activePolicy=VERSION
function readSessions(){
 const raw=localStorage.getItem(KEY);if(!raw)return []
 const parsed=JSON.parse(raw);if(parsed.schemaVersion!==SCHEMA||!Array.isArray(parsed.sessions))throw Error('Stored session format cannot be read. Existing data was preserved.')
 return parsed.sessions
}
function history(){
 const node=document.querySelector('#insightHistory');if(!node)return
 try{
  const records=readSessions(),totals=evaluateSessions(records)
  node.innerHTML=`<p class=sub>${totals.completed} completed shore sessions · ${totals.minutes} minutes · ${totals.blank} without a catch. Descriptive records, not a forecast. ${totals.unknownAttribution?totals.unknownAttribution+' older sessions have unknown species attribution; their effort is included, but no target catch total is inferred.':''}</p>`+records.slice().reverse().map(s=>`<article class=sessionRow><div><strong>${text(banks.find(b=>b.id===s.bankId)?.water||'Unknown bank')}</strong><span>${text(s.outcome==='blank'?'Fished · no catches':s.outcome==='caught'?(s.targetCatches??'Unknown')+' black bass · '+(s.otherCatches??'unknown')+' other/unidentified':s.outcome==='scouting'?'Scouted only':'Incomplete session')} · ${s.minutes} min</span><small>${when(s.startedAt)}</small><details><summary>Session details</summary><p>Tackle: ${text(s.tackle||'Not recorded')}<br>Changes: ${text(s.changes||'Not recorded')}<br>Stop reason: ${text(s.stopReason||'Not recorded')}</p><small>${text(s.observationAssociation||'Condition association unknown')}</small></details></div><button data-delete-session="${text(s.id)}" aria-label="Delete session from ${text(when(s.startedAt))}">Delete</button></article>`).join('')
  node.querySelectorAll('[data-delete-session]').forEach(button=>button.onclick=()=>{try{const remaining=readSessions().filter(s=>s.id!==button.dataset.deleteSession);localStorage.setItem(KEY,JSON.stringify({schemaVersion:SCHEMA,sessions:remaining}));history()}catch{node.textContent='Could not delete. Existing records were preserved.'}})
 }catch{node.textContent='Session storage unavailable or unreadable. Existing records were preserved.'}
}
function weatherHTML(bank){
 const observation=observations[bank.id],state=forecastState(observation),offline=navigator.onLine===false
 if(state!=='current')return `<strong>${state==='stale'?'Forecast stale':offline?'Forecast unavailable · offline':'Forecast unavailable'}</strong><p>${text(state==='stale'?'Forecast expired or refresh age exceeded. No current forecast verified.':observation?.reason||'Request a forecast when you want it. No weather was fetched on opening this screen.')}</p>${observation?`<small>NWS updated ${when(observation.issuedAt)} · Retrieved ${when(observation.retrievedAt)}</small>`:''}`
 const v=observation.value
 return `<strong>${offline?'Saved forecast · offline':'Forecast'} · ${text(v.airTemperature)}°${text(v.unit)} air</strong><p>${text(v.summary)} · ${text(v.windDirection)} ${text(v.windSpeed)}</p><small>Valid ${when(observation.validFrom)} – ${when(observation.validUntil)}<br>NWS updated ${when(observation.issuedAt)} · Retrieved ${when(observation.retrievedAt)}<br>Park-area grid forecast, not an observation at the bank.</small>`
}
async function getJSON(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000)
 try{const r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw Error('Forecast provider unavailable');return await r.json()}finally{clearTimeout(timer)}
}
async function loadForecast(bank,button){
 const screen=generation,ticket=(requests[bank.id]||0)+1;requests[bank.id]=ticket;button.disabled=true
 try{
  const point=await getJSON(`https://api.weather.gov/points/${bank.lat},${bank.lng}`),url=point?.properties?.forecastHourly
  if(!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Za-z]{3}\/\d+,\d+\/forecast\/hourly$/.test(url))throw Error('Unverified forecast endpoint')
  const data=await getJSON(url);if(ticket!==requests[bank.id]||screen!==generation)return
  observations[bank.id]=forecastObservation(data,bank.id)
 }catch{if(ticket===requests[bank.id]&&screen===generation)observations[bank.id]={schemaVersion:SCHEMA,kind:'forecast',bankId:bank.id,state:'unavailable',reason:'Offline, timed out or provider unavailable. No current forecast verified.',retrievedAt:new Date().toISOString(),issuedAt:null,observedAt:null,source:SOURCES.nws}}
 finally{button.disabled=false;const node=document.querySelector('#forecast-'+bank.id);if(node)node.innerHTML=weatherHTML(bank)}
}
function sessionForm(bankId){
 const form=document.querySelector('#shoreSession');form.hidden=false;form.elements.bankId.value=bankId||draft.bankId||''
 if(!form.elements.startedAt.value){const local=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);form.elements.startedAt.value=local}form.scrollIntoView({block:'start',behavior:'instant'});form.elements.minutes.focus()
}
function render(){
 generation++;window.leaveChart?.();haltLagoon();page=1;document.body.className='insights';if(modal.open)modal.close()
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('on',i===1))
 main.innerHTML=`<section class=insightPage><div class="row between"><div><p class=eyebrow>Boca shore pilot · Black bass</p><h2>Two banks. A clear plan.</h2></div><button class=link onclick="go(1)">Map ↗</button></div><p class=insightIntro>Choose a public shore option, try a simple setup, and keep a private record of what happened.</p>
 <div class=insightGrid>${banks.map((bank,i)=>`<article class=insightBank><div class=bankIndex>0${i+1} · ${text(bank.water)}</div><h3>${text(bank.name)}</h3><p>${text(bank.why)}</p><small>Access reference · County shore-fishing list reviewed ${REVIEWED}. Source review, not a field inspection. Routes, accessibility, closures and exact bank points not field-verified.</small><details><summary>Arrive & make a first cast</summary><p>${text(bank.address)} · ${text(bank.hours)}</p><p>${text(bank.arrival)}</p><p><b>Try:</b> A weightless soft worm near reachable vegetation. This is an unvalidated starter tactic, not observed catches or odds. If cover snags, test a clearer edge with short casts.</p><p>${a(bank.source,'Official park')} · ${a(SOURCES.shore,'County shore list')} ${bank.map?' · '+a(bank.map,'Official park map'):''}</p></details>
 <div class=bankConditions><div id="forecast-${bank.id}" aria-live=polite>${weatherHTML(bank)}</div><button data-forecast="${bank.id}">Check forecast</button><p><b>Water temperature unavailable.</b> No representative freshwater station verified.</p><p>Observed crowding and bank catch rate: unknown.</p></div><button class=solid data-record="${bank.id}">Record a session</button></article>`).join('')}</div>
 <details class=insightEvidence><summary>Why these options?</summary><p>The county explicitly lists both parks for freshwater fishing from shore. FWC describes black bass in the Osborne chain. Its undated fall forecast is agency seasonal context, not current observed conditions, catch rate or tactic validation. These references were source-reviewed ${REVIEWED}; they do not establish catch probability at a particular bank. The list uses a fixed order, not a predictive score.</p><p>${a(SOURCES.chain,'FWC chain context')} · ${a('https://myfwc.com/fishing/freshwater/fishing-tips/','FWC fishing tips')}</p><p>Reference review becomes stale after 90 days in this pilot. Current access is always subject to posted restrictions; field access and route testing remain outstanding.</p></details>
 <section class=insightSafety><h3>Advisories are a separate check</h3><p>Current pollution, bloom and consumption status: <strong>not verified</strong>. No samples or current closure notices have been loaded. Missing data does not mean safe water or safe fish, and never improves a catch ranking.</p><p>${a(SOURCES.pollution,'Official DEP bloom dashboard')} · ${a(SOURCES.advisory,'Official fish advisory search')}</p><small>Official links require internet; an offline device or provider outage can prevent lookup. Source edition reconciliation remains unresolved. No numeric meal guidance is supplied.</small></section>
 <section class=insightSetup><details><summary>A simple bass setup</summary><div id=insightRig></div><p>Existing rig illustration and suggested setup; not a validated recommendation model.</p></details></section>
 <form id=shoreSession class=shoreSession hidden><h3>Your shore session</h3><p class=sub>Private in this browser. Nothing is submitted to a server.</p><label>Bank<select name=bankId required><option value="">Choose a bank</option>${banks.map(b=>`<option value="${b.id}">${text(b.name)}</option>`).join('')}</select></label><label>Started · device local time<input type=datetime-local name=startedAt required></label><label>Minutes spent<input type=number name=minutes min=1 max=1440 required></label><label>What happened?<select name=outcome required><option value="">Choose an outcome</option><option value=blank>Fished · no catches</option><option value=caught>Fished · caught fish</option><option value=scouting>Scouted only</option><option value=incomplete>Stopped early · incomplete</option></select></label><div id=catchCountLabel hidden><label>Confirmed black bass caught<input name=targetCatches type=number min=0 max=999></label><label>Other or unidentified fish caught<input name=otherCatches type=number min=0 max=999></label></div><details><summary>Setup, changes & stop reason</summary><label>Tackle used<input name=tackle maxlength=200></label><label>What did you change?<input name=changes maxlength=250></label><label>Why did you stop?<input name=stopReason maxlength=200></label></details><button class=solid>Save private session</button><p id=sessionStatus role=status></p></form>
 <section class=insightRecords><div class="row between"><h3>Your private sessions</h3><button id=exportShore>Export JSON</button></div><div id=insightHistory></div><details><summary>Privacy & learning</summary><p>No account, background collection, device location or sharing. Only public park coordinates are sent to NWS when you request a forecast. Records and notes remain local until you explicitly export them. Exports contain private information; aggregation is not an anonymity guarantee.</p><p>Sharing is not implemented. Future contributions require explicit opt-in, per-session controls and a withdrawal policy covering datasets and trained models before collection starts. Deletion here removes only this browser’s record; it cannot revoke exported copies.</p><p>Schema 1 · ${VERSION}. Evaluation currently reports effort and outcomes only; incomplete/scouting sessions are excluded from completed fishing totals. No trained model or prediction is active.</p></details></section></section>`
 const expired=Date.now()-Date.parse(REVIEWED)>90*86400000
 if(expired)main.querySelectorAll('.bankIndex').forEach(n=>n.insertAdjacentHTML('afterend','<p class=notice>Access reference review stale. Recheck the official park source.</p>'))
 document.querySelectorAll('[data-forecast]').forEach(button=>button.onclick=()=>loadForecast(banks.find(b=>b.id===button.dataset.forecast),button))
 document.querySelectorAll('[data-record]').forEach(button=>button.onclick=()=>sessionForm(button.dataset.record))
 document.querySelector('#insightRig').innerHTML=rigFigure('worm',true)
 const form=document.querySelector('#shoreSession')
 for(const [key,value] of Object.entries(draft))if(form.elements[key])form.elements[key].value=value
 const outcome=()=>{const yes=form.elements.outcome.value==='caught';document.querySelector('#catchCountLabel').hidden=!yes;form.elements.targetCatches.required=yes;form.elements.otherCatches.required=yes}
 form.oninput=()=>{draft=Object.fromEntries(new FormData(form));outcome()};outcome()
 form.onsubmit=e=>{e.preventDefault();try{const input=Object.fromEntries(new FormData(form)),session=makeSession(input,{conditions:observations[input.bankId]||null}),records=readSessions();if(records.length>=500)throw Error('Export your records before adding more; nothing was deleted.');localStorage.setItem(KEY,JSON.stringify({schemaVersion:SCHEMA,sessions:[...records,session]}));draft={};form.reset();outcome();document.querySelector('#sessionStatus').textContent='Saved privately in this browser.';history()}catch(error){document.querySelector('#sessionStatus').textContent=error.message}}
 document.querySelector('#exportShore').onclick=()=>{try{const blob=new Blob([JSON.stringify({schemaVersion:SCHEMA,policyVersion:activePolicy,sessions:readSessions()},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),node=document.createElement('a');node.href=url;node.download='reelbook-private-shore-sessions.json';node.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{document.querySelector('#insightHistory').textContent='Export unavailable. Existing records were preserved.'}}
 history()
}
window.fishingInsights={banks,SOURCES,VERSION,SCHEMA,KEY,forecastObservation,forecastState,makeSession,evaluateSessions,readSessions,render,setPolicy(version){if(version!==VERSION)throw Error('Only the reviewed baseline is available.');activePolicy=version},refreshVisible(){document.querySelectorAll('[data-forecast]').forEach(button=>{const bank=banks.find(b=>b.id===button.dataset.forecast),node=document.querySelector('#forecast-'+bank.id);if(node)node.innerHTML=weatherHTML(bank)})}}
document.addEventListener('visibilitychange',()=>window.fishingInsights.refreshVisible());window.addEventListener('offline',()=>window.fishingInsights.refreshVisible());
setInterval(()=>{if(document.querySelector('.insightPage'))window.fishingInsights.refreshVisible()},60000);
window.openFishingInsights=render
})()
