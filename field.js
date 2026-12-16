const fieldTactics=[
 ['Drift shrimp','seawall',1,'Watch for a ripple that stays in one place as water passes. It can mark a protected pocket.','Open the bail briefly to let the bait drift, then close it and take up slack. Change the drift before adding a sinker.'],
 ['Float and worm','bank',0,'Look for shade and gaps in shoreline weeds. Keep back from the water.','If the float twitches without sinking, try half the bait. If the hook catches plants, move the float closer to the hook.'],
 ['Shiner or minnow lure','bank',2,'Try during daylight. Look for moving bait beside shade or a firm bottom.','Retrieve a minnow lure past the edge in short darts. If bluegill peck at bait, switch to the small-float setup.'],
 ['Float and worm','bank',0,'Look for rings spreading under the bank edge. Avoid fishing across other lines.','Shorten the drop if you bring up grass. Shift to another clear pocket before changing tackle.'],
 ['Sand flea or shrimp','surf',1,'Check for a trough from dry sand. Never fish in a swimming zone.','If the line sweeps sideways, shorten the cast and check for weeds. Move to sheltered water if the bottom will not hold.'],
 ['Worm or shrimp','canal',0,'Walk in first to check the public access point. Don’t assume a canal edge is open.','If no clear cast exists, switch parks. Try South County for a bank or Red Reef West for saltwater.'],
 ['Soft plastic worm','bank',2,'Try a quiet section outside the cable lake. Look for a change in the weed line.','Let the worm settle on slack line. If it sinks into grass, go weightless or lift the rod sooner.'],
 ['Minnow lure','bank',2,'Watch for bait just outside shade on a bright day. Check the public bank before choosing a cast.','Speed up a following lure with a short twitch. If nothing follows, move to another edge.'],
 ['Sand flea or shrimp','surf',1,'Look for sand fleas in the wash from a safe distance. Check for people before casting.','If you need excessive lead to hold bottom, choose a calmer bank. This beach is unguarded.'],
 ['Fast silver spoon','surf',2,'Watch the path of scattering bait and stop if diving birds move in.','No surface activity? Change to the shrimp backup or move. Stay well away from swimmers.'],
 ['Float and worm','bank',0,'Compare two gaps in plants, one shaded and one sunny. Test the same depth in both.','Try six inches shallower or deeper. Change one thing at a time so the next bite teaches you something.'],
 ['Drift shrimp','pier',1,'Look for the boundary between fast and slow water.','If it snags, use less weight or raise the bait a foot.'],
 ['Sand flea or shrimp','pier',1,'Watch for a clear lane away from people, birds and other lines.','Ask pier staff where casting is permitted and whether you can use a jig today.']
]
let styleChoice=0
const kitNames=['Worms & float','Shrimp & bait','Lures only']
const kitIDs=[[1,3,10,5],[0,4,8,5,9],[6,7,2,9,0,4,8,10]]
function recommend(k){
 const ids=kitIDs[k].filter(i=>showPiers||i<11)
 return ids.map((i,j)=>{
  let v=visits(i),crowd=v.filter(l=>l.crowd!==-1),seen=v.filter(l=>l.result!==3)
  let quietBonus=quiet.includes(i)?1:0
  let fieldBonus=crowd.length>=3?(crowd.filter(l=>l.crowd===0).length-crowd.filter(l=>l.crowd===2).length)/crowd.length:0
  let biteBonus=seen.length>=3?seen.filter(l=>l.result<=1).length/seen.length:0
  return {i,j,rank:(known.includes(i)?1:0)+quietBonus+fieldBonus+biteBonus}
 }).sort((a,b)=>b.rank-a.rank||a.j-b.j)
}
function tripKit(k=styleChoice){
 styleChoice=k
 let top=recommend(k).slice(0,3)
 pop('<h2>Shore setups</h2><p class=sub>Unvalidated gear heuristic · entry shares are not effort-standardized sessions or catch predictions.</p><div class="filters tabs">'+filters(kitNames,k,'tripKit')+'</div>'+top.map(({i},j)=>{
  let s=spots[i],alt=k===2&&[0,2,4,8,10].includes(i)||k===1&&[4,8,9,5].includes(i)
  return '<section class=rigRow><span class=eyebrow>'+(j?'Alternative '+j:'Try first')+'</span><h3>'+s.name+'</h3><p>'+s.target+' · '+(quiet.includes(i)?'Space to explore':'Check for crowds')+'</p><p>'+(alt?s.fallback:s.rig)+'</p>'+rigFigure(k===2?({0:'jig',2:'plug',4:'surfJig',7:'plug',8:'surfJig',10:'tiny'}[i]||spotRigs[i]):k===1&&i===9?'drop':spotRigs[i],j===0)+btn('See the plan','openPlan('+i+')',j?'outline':'solid','map')+'</section>'
 }).join('')+'<details><summary>Why this order?</summary><p>First we match gear. A spot gets equal credit for room to explore and local fishing evidence. With at least three relevant log entries there, we also factor in the share with bites and the balance of empty versus busy reports. Ties use a preset order. Entries can cover the same trip. These are suggestions, not live odds.</p></details>')
}
function openPlan(i){modal.close();spotMode=0;active=i;magnify=0;if(i>10)showPiers=true;panTo=null;go(1);expandBank()}
function startHere(i){if(protectDraft(()=>startHere(i)))return;place=i;go(2);toast('Next catch · '+spots[i].name)}
const wildCache=new Map()
function observationURL(i,api){
 let s=spots[i],args=new URLSearchParams({taxon_id:'47178',quality_grade:'research',lat:String(s.lat),lng:String(s.lng),radius:'2',verifiable:'true',per_page:'8'})
 return (api?'https://api.inaturalist.org/v1/observations/species_counts?':'https://www.inaturalist.org/observations?')+args
}
async function nearFish(i){
 let output=$('#wild'),button=$('#wildbtn');if(!output||button.disabled)return
 output.innerHTML='Looking for records…';button.disabled=true
 let controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500)
 try{
 let data=wildCache.get(i)
 if(!data){let response=await fetch(observationURL(i,true),{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error();data=await response.json();if(!Array.isArray(data.results))throw Error();wildCache.set(i,data)}
 let rows=data.results.filter(r=>r.taxon?.name&&Number.isInteger(r.count)).slice(0,8)
 output.innerHTML=rows.length?'<ul>'+rows.map(r=>'<li>'+esc(r.taxon.preferred_common_name||r.taxon.name)+' · '+r.count+' records</li>').join('')+'</ul>':'No research-grade records returned. This tells us very little about fish abundance.'
 }catch{output.textContent='Records unavailable. Try the direct link below.'}
 finally{clearTimeout(timer);button.disabled=false}
}
function scoutTools(i){
 let x=fieldTactics[i]
 return '<details><summary>Read the water · '+x[0]+'</summary><p>'+x[3]+'</p><b>If nothing bites</b><p>'+x[4]+'</p></details><details><summary>Public fish observations nearby</summary><p>Search iNaturalist within 2 km of this park pin. All dates, research-grade ray-finned fish only. Nearby records may be offshore or in a different lake. Counts reflect what people reported, not the chance of a bite.</p><button id=wildbtn class=outline onclick="nearFish('+i+')">Check public records</button><div id=wild role=status></div><p>'+link(observationURL(i,false),'View records on iNaturalist')+'</p></details>'
}
function fieldHelp(){pop('<h2>On the water</h2>'+btn('Preview an ID report','exampleReport()','link')+'<p>Skip setup. No account or GPS required.</p><div class=soft><b>1 · Before a cast</b><p>Check posted access, your license and weather. Choose a bank based on the tackle you brought.</p>'+btn('Pick a setup','tripKit()','solid')+'</div><div class=soft><b>2 · Fish on the line</b><p>Wet your hands. Support its weight horizontally. Keep gills in the water whenever possible. A photo can wait. If you are unsure, release promptly.</p>'+btn('Open camera','modal.close();catchNow()','solid','cam')+'</div><div class=soft><b>3 · Review later</b><p>Save now stores the photo and time in this browser. Add species, length and notes later from Logbook. Save a copy before clearing browser data.</p>'+btn('Open logbook','go(4)','outline')+'</div><p>'+link('https://myfwc.com/license/recreational/','License requirements')+' · '+link('https://myfwc.com/fishing/basics/','FWC basics')+'</p>')}

function shoreChart(xy,x0,y0,w,h){
 let screen=([lat,lng])=>{let [x,y]=xy(lat,lng);return [x-x0,y-y0]}
 const shoreline=[[26.82,-80.03],[26.61,-80.038],[26.54,-80.042],[26.475,-80.057],[26.36,-80.066],[26.31,-80.073],[26.2,-80.09]]
 const line=coords=>coords.map(p=>screen(p).join(',')).join(' ')
 const cities=[[26.609,-80.127,'Lake Worth'],[26.53,-80.151,'Boynton Beach'],[26.455,-80.147,'Delray Beach'],[26.36,-80.166,'Boca Raton'],[26.297,-80.128,'Deerfield']]
 let latLines=''
 for(let t=26;t<27;t+=.05){
 let y=screen([t,-80.1])[1]
 if(y<15||y>h-25)continue
 latLines+='<path d="M0 '+y+' H'+w+'" stroke="#6b9c8c" stroke-opacity=".18"/><text font-size="10" fill="#536e61" x="3" y="'+(y-3)+'">'+t.toFixed(2)+'°</text>'}
 const m=screen([26.4,-80.1])[0]-screen([26.4,-80.11615])[0]
 const miles=magnify>3?.25:magnify>1?1:3
 return `<svg aria-label="Approximate regional chart. North is up." style="width:100%;height:100%;position:absolute;left:0;top:0" viewBox="0 0 ${w} ${h}"><defs><pattern id="waterlines" width="34" height="18" patternUnits="userSpaceOnUse"><path d="M0 4Q8 0 17 4T34 4" stroke="#9fcacb" fill="none" opacity=".62"/></pattern></defs><rect width="100%" height="100%" fill="#e8eee0"/><polygon points="${line(shoreline)} ${w+1000},${h+1000} ${w+1000},-1000" fill="#c0e3df"/><polygon points="${line(shoreline)} ${w+1000},${h+1000} ${w+1000},-1000" fill="url(#waterlines)"/><polyline points="${line(shoreline)}" fill="none" stroke="white" stroke-width="4"/>${latLines}
 ${cities.map(([lat,lon,name])=>{let [x,y]=screen([lat,lon]);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="11" fill="#415d50">'+name+'</text>'}).join('')}
 <g transform="translate(${w-23},30)"><text y="-9" text-anchor="middle" font-size="10" font-weight="bold" fill="#183f3d">N</text><path d="M0 -5L-6 12L0 8L6 12Z" fill="#183f3d"/></g>
 <path d="M12 ${h-16}v5h${m*miles}v-5" stroke="#153733" fill="none"/><text x="12" y="${h-20}" font-size="11" fill="#153733">${miles} mi</text></svg><span style="position:absolute;right:0;bottom:0;background:#ffffffd9;padding:3px 6px;font-size:11px">Schematic · approximate access</span>`
}
const comparisons=[
 ['Other snook','Fat snook can have the same black stripe. A stripe alone cannot identify common snook. Check the body shape against FWC.','https://myfwc.com/wildlifehabitats/profiles/saltwater/snook/fat-snook/'],
 ['Schoolmaster or cubera','Yellow fins and pale vertical bars suggest schoolmaster. Young cubera can be hard to separate from mangrove snapper by a side photo. Leave teeth alone.'],
 ['Young black drum','Look under the chin. Whiskers suggest black drum. Sheepshead have blunt front teeth and lack chin whiskers.'],
 ['Blue runner','Check the base of the side fin. Blue runners lack the black mark found there on crevalle jacks.'],
 ['Permit','Compare where the fins start. On pompano the top fin starts ahead of the lower rear fin. On permit they start about level. Juveniles can be tricky.','https://myfwc.com/research/saltwater/fish/permit/identification/'],
 ['Black drum','Chin whiskers and no spot near the tail suggest black drum instead.'],
 ['Other long silver fish','A long shape is not enough. Look for the jaw profile and scattered dark blotches. Keep hands away from the mouth.'],
 ['Weakfish','Look for distinct spots on the tail. Weakfish have irregular, wavy markings on the body.'],
 ['Florida bass','These two bass can look identical. Treat a local photo ID as the bass group and check the water-specific rules.','https://myfwc.com/wildlifehabitats/profiles/freshwater/largemouth-bass/'],
 ['Mayan cichlid','Both can have a tail spot. A broken line along the flank, rounded tail and turquoise ring favor Mayan cichlid.','https://myfwc.com/wildlifehabitats/profiles/freshwater/mayan-cichlid/'],
 ['Other sunfish','A dark ear flap by itself is inconclusive. Check for the dark spot at the rear of the top fin and compare the full profile.','https://myfwc.com/wildlifehabitats/profiles/freshwater/bluegill/'],
 ['Butterfly peacock bass','A tail spot alone can mislead. Look for the broken side line, turquoise ring and multiple bars together.','https://myfwc.com/wildlifehabitats/profiles/freshwater/mayan-cichlid/']
]
function compareMarks(i){
 let [name,notes,url]=comparisons[i]
 return '<div class=compare><strong>Could it be '+name.toLowerCase()+'?</strong><p>'+notes+'</p>'+link(url||photos[i][2],'Compare with FWC')+'</div>'
}
function tripBackup(){
 pop('<h2>Back up your log</h2><p>A private backup includes your notes, photos, 3D files, saved species and locations. Keep it somewhere safe. This browser does not sync across devices.</p><div class="row wrap">'+(logs.length||saved.length?btn('Download backup','writeBackup()','solid'):'')+btn('Restore backup','restorePick()')+'</div><input id=restore hidden type=file accept=".json,application/json"><p role=status id=backupStatus></p>')
}
function dataFromBlob(blob){return new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)})}
async function writeBackup(){
 let status=$('#backupStatus');status.textContent='Preparing…'
 try{
 let entries=[]
 for(let l of logs){let scan=l.scan?{preview:l.scan.preview,glb:await dataFromBlob(l.scan.glb)}:null;entries.push({...l,scan})}
 let blob=new Blob([JSON.stringify({format:'Reelbook-1',entries,saved})],{type:'application/json'})
 let url=URL.createObjectURL(blob);download(url,'Reelbook-'+new Date().toISOString().slice(0,10)+'.json')
 setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='Check Downloads for the JSON file before clearing local data.'}
 catch{status.textContent='Backup failed. Download photos individually from the logbook.'}
}
function cleanBackup(raw){
 let invalid=()=>{throw Error('unexpected format')}
 if(raw?.format!=='Reelbook-1'||!Array.isArray(raw.entries)||!Array.isArray(raw.saved)||raw.entries.length>10000)invalid()
 const index=(v,n)=>Number.isInteger(v)&&v>=-1&&v<n?v:invalid()
 function jpeg(v){if(v==null)return null;if(typeof v!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v))invalid();return v}
 const entries=raw.entries.map(l=>{
 if(!Number.isSafeInteger(l.id)||l.id<0||typeof l.date!=='string'||!Number.isFinite(Date.parse(l.date)))invalid()
 if(l.inches&&(!Number.isFinite(+l.inches)||+l.inches<=0||+l.inches>500))invalid()
 if(l.estimate!=null&&(!Number.isFinite(l.estimate)||l.estimate<=0))invalid()
 let scan=null
 if(l.scan){
  let base=l.scan.glb
  if(typeof base!=='string'||!/^data:(model\/gltf-binary|application\/octet-stream)?;base64,[A-Za-z0-9+/]+=*$/.test(base))invalid()
  let data=Uint8Array.from(atob(base.split(',')[1]),s=>s.charCodeAt(0))
  if(data.length>3000000||data.length<32||new DataView(data.buffer).getUint32(0,true)!==0x46546c67)invalid()
  scan={glb:new Blob([data],{type:'model/gltf-binary'}),preview:jpeg(l.scan.preview)}
 }
 return {id:l.id,date:new Date(l.date).toISOString(),species:index(l.species,fish.length),speciesLabel:String(l.speciesLabel||'').trim().slice(0,120),result:l.result<0?invalid():index(l.result,4),spot:index(l.spot,spots.length),crowd:index(l.crowd,3),inches:l.inches?String(+l.inches):'',estimate:l.estimate??null,photo:jpeg(l.photo),report:String(l.report||'').slice(0,16000),note:String(l.note||'').slice(0,450),scan}
 })
 return {entries,stars:raw.saved.filter(i=>Number.isInteger(i)&&fish[i])}
}
function restorePick(){
 const pick=$('#restore'),status=$('#backupStatus')
 pick.value='';pick.onchange=async()=>{
 const file=pick.files[0];if(!file)return
 if(file.size>220000000){status.textContent='File too large for this importer.';return}
 try{
  let {entries,stars}=cleanBackup(JSON.parse(await file.text()))
  const ids=new Set(logs.map(l=>l.id));let add=entries.filter(l=>{if(ids.has(l.id))return false;ids.add(l.id);return true})
  if(!confirm('Import '+add.length+' new entries and merge saved fish? Existing entries stay unchanged.'))return
  let conn=await db
  await new Promise((ok,no)=>{let tx=conn.transaction('trips','readwrite');tx.oncomplete=ok;tx.onabort=no;let table=tx.objectStore('trips');add.forEach(l=>table.add(l))})
  saved=[...new Set([...saved,...stars])];try{localStorage.reelbook=JSON.stringify(saved)}catch{}
  await refresh();go(4);toast(add.length+' entries restored')
 }catch{status.textContent='Could not restore. Check your backup format and available browser storage.'}
 };pick.click()
}
const reports=[
 [3,88,'Caloosa Park','bIpim1TC/caloosa-park','Bass, peacocks and channel catfish appear in reports. Small managed lake with stricter rules.'],
 [7,140,'West Delray','8qEdMBvl/west-delray-regional-park','Peacock and largemouth reports. Scout the public shore away from events.'],
 [6,299,'Quiet Waters','ZmQ7vXPs/quiet-waters-park-lake','Largemouth and Mayan cichlids reported. Several banks to explore. Avoid the cable lake.'],
 [4,751,'Boca Raton Inlet','F5xx73G0/boca-raton-inlet','Inlet-wide posts include snapper and jacks. They do not establish pompano on the beach.'],
 [10,2989,'Lake Osborne','JM0iUkF8/lake-osborne-lake-osborne-chain','Broad lake coverage includes boat anglers and bass catches. Shore access is a separate question.'],
 [2,3004,'Lake Ida','kYBNG_U0/lake-ida','Strong peacock reports. The lake includes boat traffic and miles of water beyond this bank.']
]
function intel(){
 pop(`<h2>Where to scout</h2><div class=soft><div class=eyebrow style="margin:0">First test · weekday morning</div><h3>Quiet Waters Park</h3><p>Try a soft worm along shade outside the cable lake. Several banks give you a way to move if one is busy.</p>${btn('Open bank plan','openPlan(6)','solid','map')}</div>
 <h3>How often do anglers post?</h3><p>Public Fishbrain catch totals, rounded from a December 2026 review. Counts span different areas and time periods. More posts can mean more users, more water or more fishing. They cannot establish catch rates or traffic.</p>
 ${reports.map(([i,n,name,slug,note])=>`<details class=report><summary><span>${name}</span><b>~${(Math.round(n/(n>1000?100:10))*(n>1000?100:10)).toLocaleString('en-US')}</b><span class=meter><i style="width:${n/30.04}%"></i></span></summary><p>${note}</p><div class="row between">${btn('Plan a visit','openPlan('+i+')','outline')}${link('https://fishbrain.com/fishing-waters/'+slug,'Reports')}</div></details>`).join('')}
 <div class=eyebrow>One comparison to try</div><p>Bring the same small minnow lure to West Delray and Lake Ida. Try 20 minutes at each in similar daylight. Count nearby anglers and record blank outings too. Repeat before deciding which bank works better.</p>
 <h3>Your evidence</h3><p class=sub>Each saved entry counts once, even on the same outing. A scouting walk counts only toward crowd observations.</p>
 ${spots.map((s,i)=>{let v=visits(i),a=v.filter(l=>l.crowd>=0),b=v.filter(l=>l.result!==3);return v.length?'<div class=soft><b>'+s.name+'</b><br>'+(a.length?a.filter(l=>l.crowd===0).length+' of '+a.length+' reports with no other anglers':'Crowds unrecorded')+'<br>'+(b.length?b.filter(l=>l.result<2).length+' of '+b.length+' fishing entries with bites':'No fishing results')+'</div>':''}).join('')||'<p>No visits with locations yet.</p>'}
 ${btn('Log an outing','entry(true)','solid','plus')}`)
}

let practice=false,priorRef=0
function tryMeasure(){
 if(shot||!plate.naturalWidth)return toast('Wait for the illustrations to load.')
 let c=document.createElement('canvas');c.width=1440;c.height=910
 let g=c.getContext('2d')
 g.fillStyle='#edf2e6';g.fillRect(0,0,1440,910)
 g.globalCompositeOperation='multiply';g.drawImage(plate,1025,290,498,232,120,25,1200,559);g.globalCompositeOperation='source-over'
 g.fillStyle='#ffb357';g.fillRect(490,588,460,195.54)
 g.font='600 40px system-ui';g.fillStyle='#143532';g.textAlign='center';g.fillText('6.14 in',720,694)
 g.font='600 27px system-ui';g.fillText('PRACTICE  /  USE THE TOP EDGE',720,855)
 g.strokeStyle='#153831';g.lineWidth=5
 for(let [x,y] of [[490,588],[950,588],[120,345],[1320,310]]){
  g.beginPath();g.arc(x,y,15,0,Math.PI*2);g.stroke();g.fillStyle='white';g.fill()
  g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fillStyle='#153831';g.fill()
 }
 priorRef=ref;practice=true;ref=0;plane=false;shot=c.toDataURL();picture=c;points=[];lengthIn=null;measure()
}
function stopPractice(){if(!practice)return;practice=false;ref=priorRef;shot=null;picture=null;points=[];lengthIn=null}

// Each entry describes the line in order from the reel. Keep the drawing
// adjacent to the full local setup, which supplies site-specific alternatives.
const rigDrawings={
 float:['Float & worm','6 lb mono','', 'Small float','Tiny split shot','#8 hook','Worm piece'],
 canal:['Float & worm','6–8 lb mono','','Small float','Tiny split shot','#6 hook','Worm piece'],
 shrimp:['Free drift','10 lb braid','20 lb leader','','','#1 circle','Shrimp'],
 snook:['Free drift','20 lb braid','30 lb leader','','','2/0 circle','Shrimp'],
 drop:['Weighted shrimp','10 lb braid','20 lb leader','','⅛ oz sinker','#1 circle','Shrimp'],
 crab:['Vertical drop','15 lb braid','20 lb leader','','¼ oz sinker','#1 hook','Fiddler crab'],
 red:['Weighted shrimp','15 lb braid','20 lb leader','','⅛ oz sinker','2/0 circle','Shrimp'],
 surf:['Surf rig','15 lb braid','20 lb leader','','1 oz pyramid','#1 circle','Sand flea'],
 trout:['Float & shrimp','10 lb braid','15 lb leader','Float','Split shot','1/0 circle','Shrimp'],
 shiner:['Live minnow','10 lb mono','','','','#1 circle','Shiner'],
 large:['Live minnow','10 lb mono','','','','1/0 circle','Shiner'],
 peacock:['Live minnow','15 lb braid','20 lb leader','','','1/0 circle','Shiner'],
 spoon:['Silver spoon','20 lb braid','30 lb leader','','','','½ oz spoon'],
 worm:['Weightless worm','12 lb mono','','','','3/0 offset','5″ soft worm'],
 jig:['Jig & tail','10 lb mono','','','','','⅛ oz jig'],
 tiny:['Small jig','6 lb mono','','','','','1/32 oz jig'],
 surfJig:['Surf jig','15 lb braid','20 lb leader','','','','¼ oz jig'],
 plug:['Minnow plug','10 lb mono','','','','','Minnow plug'],
 tube:['Tube lure','30 lb braid','Wire leader','','','','Tube lure']
}
const fishRigs=['snook','drop','crab','spoon','surf','red','tube','trout','worm','peacock','float','canal']
const spotRigs=['shrimp','float','shiner','float','surf','canal','worm','large','surf','spoon','float','shrimp','surf']
function rigFigure(key,expanded=false){
 const [title,line,leader,bob,wt,hook,bait]=rigDrawings[key]
 const parts=[],draw=[],lineColor='#97e7dd',gold='#ffca70'
 function part(name,value,explain,icon=''){
  parts.push({name,value,explain,icon})
 }
 part('Main line',line,'The line wound around your reel. '+(line.includes('braid')?'Braid is woven from fine fibers.':'Mono means a single strand of nylon.')+' The lb number is its strength rating.')
 if(bob)part('Float',bob,'Also called a bobber. Clip it above the hook. Slide it up the line to fish deeper. Watch it for a bite.','<path d="M0 -20V20"/><circle r="13" fill="#fff6dc"/><path d="M-13 0a13 13 0 0 1 26 0" fill="#ff795d" stroke="none"/>')
 const weight=()=>part('Weight',wt,wt.includes('shot')?'A split shot is a tiny slotted weight. Pinch it onto the line above the hook with pliers. It helps the bait sink.':key==='surf'?'Thread a sinker slide on the main line and clip the pyramid to it. Tie the line to a swivel, then attach the leader. Check the rod’s casting weight rating.':'Slide the sinker onto the main line before tying on a swivel. The swivel stops it sliding down to the hook.',wt.includes('shot')?'<circle r="8" fill="#8fa6aa"/><path d="M-6 -4L5 4"/>':key!=='surf'?'<ellipse rx="6" ry="11" fill="#91acaf"/><path d="M0 -11V11" stroke="#335b64"/>':'<circle r="4"/><path d="M4 0H13V6M4 6H22L13 23Z" fill="#9badb3"/><path d="M13 7V20"/>')
 if(wt&&!wt.includes('shot'))weight()
 if(leader)part('Leader',leader,'The short final piece of line between your main line and the hook or lure. '+(wt&&!wt.includes('shot')?'Join the two lines with a swivel, a small metal connector.':key==='tube'?'Use a ready-made wire trace for toothy fish.':'Join the lines with a line-to-line knot such as a double uni.'),!wt||wt.includes('shot')?'<path d="M-4 -6L4 -3L-4 0L4 3L-4 6" stroke="#ffd27c" stroke-width="2.5"/>':'<circle cy="-6"  r="3"/><rect x="-3" y="-3" width="6" height="9" rx="3" fill="#e9b458"/><circle cy="9" r="3"/>')
 if(wt&&wt.includes('shot'))weight()
 if(hook)part('Hook',hook,'Tie the end of the '+(leader?'leader':'line')+' to the small eye. '+(hook.includes('circle')?'With a circle hook, reel steadily when the line tightens. Leave the curved point clear.':key==='worm'?'An offset bend grips the nose of the soft worm.':'A higher # number means a smaller hook.'),'<circle r="3.4"/><path d="M0 4V22C0 40 24 37 21 18L15 21" stroke-width="3"/>')
 const icons={
 'Shrimp':'<path d="M-18 -9Q12 -21 12 2Q12 14 -2 11Q12 4 -17 -2L-24 3L-22 -12Z" fill="#ff987f"/><path d="M-10 -10L-9 -4M-3 -11L-2 -4M4 -9L3 -3M5 3Q-10 16 -22 12"/>',
 'Shiner':'<path d="M-20 0L-28 -8V8Z M-20 0Q0 -18 22 0Q0 18 -20 0Z" fill="#b5dbca"/><circle cx="13" cy="-2" r="2" fill="#022932"/>',
 'Sand flea':'<ellipse rx="13" ry="9" fill="#efbd88"/><path d="M-9 5L-12 11M-3 7L-5 13M4 7L3 12M9 6L14 9"/>',
 'Fiddler crab':'<ellipse rx="12" ry="8" fill="#ef8c66"/><path d="M-9 0L-19 -8L-21 -15L-14 -11M8 0L17 -7L19 -13M-6 4L-14 10M6 4L14 10"/>',
 '½ oz spoon':'<path d="M0 -20Q-20 7 0 13Q20 7 0 -20Z" fill="#afc7cd"/><path d="M0 13V22Q-9 24 -7 17M0 22Q9 24 7 17"/>',
 '⅛ oz jig':'<circle r="7" fill="#ffd35d"/><path d="M5 0H29L33 7V-7L29 0" stroke-width="5"/>',
 'Tube lure':'<path d="M0 -22V10" stroke="#a5d864" stroke-width="8"/><path d="M0 10V22Q10 24 9 14"/>'
 }
 part(hook?'Bait':'Lure',bait,hook?(key==='worm'?'Thread the soft plastic onto the offset hook, then rest its point just under the skin.':'Place the bait on the hook, leaving the point exposed. The drawing separates the two so you can see both.'):'Tie this directly to the end of your line or leader. The lure carries its own hook and weight.',(bait.includes('jig')?icons['⅛ oz jig']:bait==='Minnow plug'?icons.Shiner:icons[bait])||'<path d="M-18 6C-23 -17 2 -10 1 1S22 13 21 -7" stroke="#f6977d" stroke-width="7"/>')
 const rows=parts.map(({name,value,explain,icon},i)=>{
  const y=30+i*58,l=parts.findIndex(p=>p.name==='Leader')
  if(i<parts.length-1||!hook){
   const end=i===parts.length-1?y-12:y
   draw.push('<path d="M45 '+(i?y-58:2)+'V'+end+'" stroke="'+(l>=0&&i>l?gold:lineColor)+'" stroke-width="2.5"/>')
  }
  return '<button type="button" aria-expanded="false" onclick="explainRig(this)"><small>'+name+'</small><strong>'+value+'</strong></button><span hidden>'+explain+'</span>'
 })
 const image=parts.map(({icon},i)=>'<g style="cursor:pointer" onclick="this.closest(&quot;.rigScene&quot;).querySelectorAll(&quot;button&quot;)['+i+'].click()" transform="translate(45 '+(30+58*i)+')"><rect x="-39" y="-28" width="100" height="57" stroke="none" fill="transparent"/><path d="M31 0H59" stroke="#81b2b6" stroke-dasharray="2 4"/>'+icon+'</g>').join('')
 return '<details class=rigBook '+(expanded?'open':'')+'><summary>Rig diagram · '+title+'</summary><div class=rigScene><svg aria-hidden="true" width="106" height="'+(parts.length*58)+'" stroke="#f9f1da" stroke-width="1.7" stroke-linecap="round" fill="none">'+draw.join('')+image+'</svg><div>'+rows.join('')+'</div></div><output>Tap any part for help · Not to scale</output></details>'
}

function explainRig(button){
 const figure=button.closest('.rigBook')
 const active=button.getAttribute('aria-expanded')==='true'
 figure.querySelectorAll('button').forEach(b=>b.setAttribute('aria-expanded','false'))
 button.setAttribute('aria-expanded',String(!active))
 const output=figure.querySelector('output')
 output.textContent=active?'Tap any part for help · Not to scale':button.nextElementSibling.textContent
 output.scrollIntoView({block:'nearest'})
}
