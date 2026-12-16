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
 const app=readFileSync('app.js','utf8'),c=vm.createContext({place:3,window:{addEventListener:()=>{}},link:()=>'',ic:()=>'',esc:String,snookClosed:()=>true})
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

test('compact and full profiles withhold unreconciled numeric meals for matched and unmatched waters',()=>{
 const src=readFileSync('app.js','utf8');let rendered='';
 const c=vm.createContext({place:-1,fma:'https://myfwc.com/fishing/freshwater/regulations/fish-management-areas/',ic:()=>'',link:(u,t)=>`<a href="${u}">${t}</a>`,esc:String,pop:s=>{rendered=s},art:()=>'',photos:Array.from({length:12},()=>['photo','source']),btn:()=>'',compareMarks:()=>'',rigFigure:()=>'',fishRigs:[],window:{addEventListener:()=>{}},shot:null,page:0,spots:[{},{},{name:'Lake Ida'},{name:'Caloosa'}]});
 vm.runInContext(readFileSync('fish.js','utf8')+src.slice(src.indexOf('function dailyLimit'),src.indexOf('function choose(')),c);
 for(const i of [8,9,10,11])for(const site of [-1,2,3,10,999]){
  const compact=c.catchFacts(i,site);c.detail(i,site);
  for(const html of [compact,rendered]){
   assert.match(html,/Consumption guidance not verified/);
   assert.match(html,/dchpexternalapps.doh.state.fl.us\/fishadvisory/);
   assert.doesNotMatch(html,/(?:1|2) adult meal|up to 2|1 meal\/week/);
  }
  if(site===2)assert.match(compact,/not verified for Lake Ida/);
  if(site===10)assert.match(compact,/not verified for Lake Osborne/);
  if(site===3)assert.doesNotMatch(compact,/not verified for Lake Ida|not verified for Lake Osborne/);
 }
 assert.match(c.foodGuidance(6,-1),/Avoid eating.*cdc.gov/);
 assert.match(c.foodGuidance(0,-1),/Consumption guidance not verified/);
});
test('insights observations separate source freshness, valid time, air temperature and unknowns',()=>{
 const c=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){}},setInterval:()=>0,structuredClone,crypto:globalThis.crypto});
 vm.runInContext(readFileSync('fishing-insights.js','utf8'),c);
 const f=c.window.fishingInsights,now=Date.parse('2026-12-16T17:00:00Z');
 const make=(update=now-3600000)=>({properties:{updateTime:new Date(update).toISOString(),periods:[{startTime:new Date(now-600000).toISOString(),endTime:new Date(now+3600000).toISOString(),temperature:70,temperatureUnit:'F',shortForecast:'Cloudy',windSpeed:'10 mph',windDirection:'N'}]}});
 const current=f.forecastObservation(make(),'ida-west',now);
 assert.equal(current.kind,'forecast');assert.equal(current.observedAt,null);assert.equal(current.value.airTemperature,70);
 assert.equal(f.forecastState(current,now), 'current');assert.equal(f.forecastState(current,now+16*60000),'stale');
 assert.equal(f.forecastObservation(make(now-13*3600000),'ida-west',now).state,'stale');
 assert.equal(f.forecastObservation(make(now+3600000),'ida-west',now).state,'unavailable');
 assert.equal(f.forecastObservation({properties:{periods:[]}},'ida-west',now).state,'unavailable');
 assert.equal(f.forecastState(null,now),'unavailable');
});
test('private shore sessions distinguish deliberate blanks, incomplete trips and empty forms',()=>{
 const c=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){}},setInterval:()=>0,structuredClone,crypto:globalThis.crypto});
 vm.runInContext(readFileSync('fishing-insights.js','utf8'),c);const f=c.window.fishingInsights;
 const now=Date.parse('2026-12-16T17:00:00Z'),options={now,id:'test-private-session'},input={bankId:'ida-west',startedAt:'2026-12-16T16:00:00Z',minutes:'60',outcome:'blank'};
 assert.throws(()=>f.makeSession({},options));assert.throws(()=>f.makeSession({...input,minutes:''},options));assert.throws(()=>f.makeSession({...input,outcome:''},options));assert.throws(()=>f.makeSession({...input,minutes:0.5},options));
 const blank=f.makeSession(input,options),scout=f.makeSession({...input,outcome:'scouting'},options),incomplete=f.makeSession({...input,outcome:'incomplete'},options);
 assert.equal(blank.catches,0);assert.equal(blank.sharing.eligible,false);assert.equal(blank.target,'black-bass');assert.equal(blank.mode,'shore');
 assert.equal(scout.catches,null);assert.equal(incomplete.catches,null);
 const totals=f.evaluateSessions([blank,scout,incomplete]);assert.equal(totals.completed,1);assert.equal(totals.blank,1);assert.equal(totals.minutes,60);assert.equal(totals.catches,0);
 assert.throws(()=>f.setPolicy('unvalidated-model'));assert.throws(()=>f.evaluateSessions([], 'unvalidated-model'));
 assert.equal(Object.keys(blank).includes('latitude'),false);assert.equal(Object.keys(blank).includes('longitude'),false);
});
test('unreconciled meal numbers are retired from active data and official referrals remain explicit',()=>{
 const c=vm.createContext({});vm.runInContext(readFileSync('fish.js','utf8')+';globalThis.entries=fish',c);
 for(const f of c.entries){assert.doesNotMatch(f.food,/\d+.*meal|meal.*\d+/i);assert.match(f.advisoryEdition,/historical/)}
 assert.match(readFileSync('app.js','utf8'),/Consumption not verified/);
 assert.match(readFileSync('app.js','utf8'),/Offline: official advisory lookup unavailable/);
});
test('service worker upgrade bypasses HTTP cache, preserves unrelated caches and returns fresh responses even if cache writes fail',async()=>{
 const events={},deleted=[];let skipped=false,claimed=false,requests=[];
 const cache={addAll:async a=>{requests=a},put:async()=>{throw Error('quota')},match:async()=>new Response('old cached advice')};
 const c=vm.createContext({URL,Request,Response,caches:{open:async()=>cache,keys:async()=>['reelbook-shell-old','reelbook-shell-20261216-r17','unrelated-cache'],delete:async k=>deleted.push(k)},fetch:async()=>new Response('fresh uncertainty'),self:{registration:{scope:'https://example.test/'},addEventListener:(n,f)=>events[n]=f,skipWaiting:async()=>{skipped=true},clients:{claim:async()=>{claimed=true},matchAll:async()=>[]}}});
 vm.runInContext(readFileSync('offline.js','utf8'),c);
 let pending;events.install({waitUntil:p=>pending=p});await pending;assert.ok(skipped);assert.ok(requests.every(r=>r.cache==='reload'));
 events.activate({waitUntil:p=>pending=p});await pending;assert.ok(claimed);assert.deepEqual(deleted,['reelbook-shell-old']);
 events.fetch({request:new Request('https://example.test/fish.js'),respondWith:p=>pending=p});assert.equal(await (await pending).text(),'fresh uncertainty');
 let intercepted=false;events.fetch({request:new Request('https://example.test/api/identify'),respondWith:()=>{intercepted=true}});assert.equal(intercepted,false);
});
test('target catches exclude bycatch and historical sessions cannot inherit a current forecast',()=>{
 const c=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){}},setInterval:()=>0,structuredClone,crypto:globalThis.crypto});vm.runInContext(readFileSync('fishing-insights.js','utf8'),c);const f=c.window.fishingInsights;
 const now=Date.parse('2026-12-16T17:00:00Z'),conditions={bankId:'ida-west',schemaVersion:1,kind:'forecast',state:'current',issuedAt:'2026-12-16T15:00:00Z',retrievedAt:'2026-12-16T17:00:00Z',validFrom:'2026-12-16T16:00:00Z',validUntil:'2026-12-16T18:00:00Z',source:f.SOURCES.nws};
 const input={bankId:'ida-west',startedAt:'2026-12-16T16:40:00Z',minutes:10,outcome:'caught',targetCatches:0,otherCatches:2};
 const session=f.makeSession(input,{now,id:'bycatch',conditions});assert.equal(session.catches,2);assert.equal(session.targetCatches,0);assert.equal(f.evaluateSessions([session]).catches,0);assert.equal(session.observations.length,1);assert.match(session.observationAssociation,/Retrospective/);
 assert.throws(()=>f.makeSession({...input,startedAt:new Date(now).toISOString(),minutes:60},{now,id:'future-end'}));
 const old={schemaVersion:1,policyVersion:f.VERSION,mode:'shore',target:'black-bass',outcome:'caught',minutes:45,catches:3};const oldTotals=f.evaluateSessions([old]);assert.equal(oldTotals.completed,1);assert.equal(oldTotals.minutes,45);assert.equal(oldTotals.unknownAttribution,1);assert.equal(oldTotals.catches,null);assert.equal(Object.hasOwn(old,'targetCatches'),false);
 assert.throws(()=>f.makeSession({...input,targetCatches:''},{now,id:'invalid'}));
 const historical=f.makeSession({...input,startedAt:'2026-12-15T16:40:00Z'},{now,id:'historical',conditions});assert.equal(historical.observations.length,0);assert.match(historical.observationAssociation,/No time-matched/);
 const expired=f.makeSession(input,{now:now+3600000,id:'expired',conditions});assert.equal(expired.observations.length,0);
 const futureIssue=f.makeSession(input,{now,id:'issue',conditions:{...conditions,issuedAt:'2026-12-16T16:50:00Z'}});assert.equal(futureIssue.observations.length,0);
});

test('regional checklist preserves source entries and routes new animal suggestions without old-profile rules',()=>{
 const out={innerHTML:''};let rendered='';
 const c=vm.createContext({location:{protocol:'file:'},$:()=>out,btn:(t,a)=>`<button onclick="${a}">${t}</button>`,esc:String,pop:x=>{rendered=x},link:(u,t)=>`<a href="${u}">${t}</a>`,fish:[]});
 vm.runInContext(readFileSync('waterlife-data.js','utf8')+readFileSync('waterlife.js','utf8')+readFileSync('vision.js','utf8'),c);
 assert.equal(vm.runInContext('biscayneFishRecords.length',c),617);
 for(const name of ['lionfish','tarpon','shark','snapper','bluegill','snakehead','clown knifefish','brown hoplo','octopus','manatee'])assert.ok(c.waterlifeResults(name).length,name);
 assert.ok(c.waterlifeResults('bluegill','fresh').length);
 assert.ok(c.waterlifeResults('Mayan','fresh').length);
 assert.equal(c.waterlifeResults('Lionfish','fresh').length,0);
 assert.equal(c.waterlifeResults('manatee','fish').length,0);
 c.selectVisionCatalog(true);
 for(const label of ['lionfish with striped fan shaped fins','a manatee','a crab','clown knifefish']){
  const result=c.pickResult([{label,score:.7}]);assert.equal(result.type,'other');assert.equal(result.ids,undefined);
  c.showMatch(result);assert.match(out.innerHTML,/Compare in waterlife/);assert.match(out.innerHTML,/not been validated/);assert.doesNotMatch(out.innerHTML,/Daily limit|Minimum length/);
 }
 c.selectVisionCatalog(false);assert.equal(vm.runInContext('labels.length',c),25);
 assert.equal(c.pickResult([{label:'an unrelated object',score:.8}]).type,'unknown');
 assert.equal(c.pickResult([{label:'common snook fish',score:.8}]).ids[0],0);
 const lion=vm.runInContext("waterlife.find(f=>f.name==='Lionfish').id",c);c.waterlifeDetail(lion);
 assert.match(rendered,/venomous spines/);assert.match(rendered,/FWC lionfish reference/);assert.doesNotMatch(rendered,/Starter rig|Daily limit/);
 assert.equal(c.waterlifeCSV().split('\r\n').length,636);
});
test('backup import preserves custom animal labels alongside stable illustrated-profile indexes',()=>{
 const c=vm.createContext({fish:Array(12).fill({}),spots:Array(13).fill({})});
 const src=readFileSync('field.js','utf8');vm.runInContext(src.slice(src.indexOf('function cleanBackup('),src.indexOf('function restorePick(')),c);
 const row={id:42,date:'2026-12-16T17:00:00Z',species:-1,speciesLabel:'Lionfish',result:0,spot:-1,crowd:-1,note:'Unverified label'};
 const restored=c.cleanBackup({format:'Reelbook-1',entries:[row,{...row,id:43,species:0,speciesLabel:undefined}],saved:[0]});
 assert.equal(restored.entries[0].speciesLabel,'Lionfish');assert.equal(restored.entries[0].species,-1);
 assert.equal(restored.entries[1].species,0);assert.equal(restored.entries[1].speciesLabel,'');
 assert.equal(c.cleanBackup({format:'Reelbook-1',entries:[{...row,speciesLabel:'a'.repeat(200)}],saved:[]}).entries[0].speciesLabel.length,120);
});
