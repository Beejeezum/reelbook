const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog'),file=$('#file')
const paths={image:'M3 3H21V21H3ZM3 17L8 12L12 16L16 10L21 16M10 8A2 2 0 1 1 6 8A2 2 0 1 1 10 8',crop:'M6 2V18H22M2 6H18V22',guide:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',map:'M2 6L9 3L15 6L22 3V18L15 21L9 18L2 21ZM9 3V18M15 6V21',cam:'M3 7H7L9 4H15L17 7H21Q22 7 22 9V19Q22 20 20 20H4Q2 20 2 18V9Q2 7 3 7M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',ruler:'M2 16L16 2L22 8L8 22ZM6 12L9 15M10 8L13 11M14 4L17 7',log:'M5 3H20V21H5ZM2 7H7M2 12H7M2 17H7M11 8H16M11 12H15',pin:'M12 22Q-3 7 8 3A9 9 0 0 1 16 3Q27 7 12 22M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L22 22',save:'M5 3H19V21L12 16L5 21Z',arrow:'M5 12H20M14 6L20 12L14 18',x:'M5 5L19 19M19 5L5 19',waves:'M2 7Q5 4 8 7T14 7T22 7M2 13Q5 10 8 13T14 13T22 13M2 19Q5 16 8 19T14 19T22 19',plus:'M4 12H20M12 4V20',check:'M4 13L10 19L21 5'}
const ic=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
const btn=(t,act,c='outline',k)=>`<button class="${c}" onclick="${act}">${k?ic(k):''}${t}</button>`,link=(url,t)=>`<a rel="noreferrer" target="_blank" href="${url}">${t} ↗</a>`,esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let page=0,filter=0,query='',saved=[],current=-1,shot=null,picture=null,points=[],lengthIn=null,water=0,trait=-1,place=-1,logs=[],draft='',gps=null
try{saved=JSON.parse(localStorage.reelbook||'[]')}catch{}
const plate=new Image();plate.onload=drawFish;plate.src='plate.png'
const rects=[[0,0,542,264],[547,0,487,271],[1045,0,491,285],[0,277,530,246],[545,272,458,260],[1007,290,529,232],[0,540,535,200],[538,542,497,195],[1041,533,495,217],[0,755,540,269],[550,752,463,272],[1020,753,516,271]]
const prints=[]
function drawFish(){
 if(!plate.naturalWidth)return
 document.querySelectorAll('[data-fish]').forEach(c=>{
  const i=+c.dataset.fish,rect=rects[i]
  if(!prints[i]){
   const p=document.createElement('canvas'),g=p.getContext('2d')
   p.width=rect[2];p.height=rect[3];g.drawImage(plate,...rect,0,0,p.width,p.height)
   const img=g.getImageData(0,0,p.width,p.height),pixels=img.data
   const v=window.traceOutline?.(img,31,[255,255,255])
   for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++){
    if(v?.mask&&x>=v.left&&x<=v.right&&y>=v.top[x]&&y<=v.bottom[x])continue
    const j=4*(y*p.width+x)
    pixels[j+3]=Math.min(pixels[j+3],(249-Math.min(pixels[j],pixels[j+1],pixels[j+2]))*6)
   }
   g.putImageData(img,0,0);prints[i]=p
  }
  c.width=rect[2];c.height=rect[3];c.getContext('2d').drawImage(prints[i],0,0)
 })
}
const art=i=>`<div class="art ${i>=8?'fresh':''}"><canvas data-fish="${i}" aria-label="${fish[i].name} illustration"></canvas></div>`
function pop(html){$('.inside').innerHTML='<button class=close aria-label="Close" onclick="modal.close()">'+ic('x')+'</button>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0;drawFish()}
function toast(s){let n=document.createElement('div');n.className='toast';n.setAttribute('role','status');n.textContent=s;(modal.open?modal:document.body).append(n);setTimeout(()=>n.remove(),3000)}
const tabs=['Guide','Spots','Identify','Measure','Logbook']
function go(p){window.leaveChart?.();haltLagoon();decodeId++;stopPractice();stopVision();if(modal.open)modal.close();page=p;document.body.className='';main.ondragover=main.ondrop=null;$('nav').innerHTML=tabs.map((n,i)=>btn(n,'go('+i+')',(p===i?'on ':'')+(i===2?'capture':''),['guide','map','cam','ruler','log'][i])).join('');$('.loc').innerHTML=ic('pin')+'Boca Raton, FL'+'<button aria-label="How to use Reelbook" class=help onclick="fieldHelp()">?</button>';window.scrollTo(0,0);[guide,atlas,identify,measure,journal][p]();main.animate?.([{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:155})}
function guide(){main.innerHTML=`<div class="row between section"><h2>Fish guide</h2>${btn("Explore all waterlife","openWaterlife()","solid","waves")}<div class=search>${ic('search')}<input aria-label="Search species" type=search placeholder="Search fish or markings" value="${esc(query)}" oninput="query=this.value;cards()"></div></div><div class="filters tabs"></div><div class="grid folio"></div><footer>Illustrations are AI-generated for browsing. Open a species for reference photography and ID marks. Rules reviewed Dec 15, 2026 for Boca-area state waters. Confirm current rules, licenses and local exceptions before keeping fish. ${link('https://myfwc.com/fishing/','Florida FWC')}</footer>`;cards()}
const filters=(list,i,action)=>list.map((s,j)=>btn(s,action+'('+j+')',j===i?'on':'')).join('')
function cards(){$('.filters').innerHTML=filters(['All fish','Saltwater','Freshwater','Saved'],filter,'setFilter');let results=fish.map((f,i)=>{if(filter===3&&!saved.includes(i)||filter===1&&i>=8||filter===2&&i<8||!([f.name,f.scientific,...f.marks,['linesider','gray grey snapper','sheep','crevalle jack','pompano','redfish','cuda','speckled trout','florida bass','peacock','bream','mayan'][i]].join(' ').toLowerCase().includes(query.trim().toLowerCase())))return '';return `<article class=card><button class="save ${saved.includes(i)?'saved':''}" aria-pressed="${saved.includes(i)}" aria-label="Save ${f.name}" onclick="toggleSave(${i})">${ic('save')}</button><div role=button tabindex=0 onclick="detail(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">${art(i)}<div class=copy><div class="row between"><h3>${f.name}</h3><span class="pill ${i>=8?'fresh':''}">${f.water}</span></div><div class=line>${ic('ruler')}${i===0&&snookClosed()?'<strong class=closed>Closed today · release</strong>':f.size}${ic('arrow')}</div></div></div></article>`}).join('');$('.grid').innerHTML=results||`<div class=panel>${filter===3?'Tap a bookmark on a fish to save it here.':'No illustrated profile matches. Explore the regional waterlife checklist for more fish and wildlife.'+btn('Search waterlife',"waterlifeQuery=query;openWaterlife()",'solid')}${btn('Show all fish',"filter=0;query='';guide()","link")}</div>`;drawFish()}
function setFilter(i){filter=i;cards()}
function toggleSave(i){saved=saved.includes(i)?saved.filter(j=>j!==i):[...saved,i];try{localStorage.reelbook=JSON.stringify(saved)}catch{toast('Saved for this session only')}cards();toast(saved.includes(i)?'Added to saved fish':'Removed from saved fish')}
const fma='https://myfwc.com/fishing/freshwater/regulations/fish-management-areas/',basics='https://myfwc.com/fishing/basics/'
function snookClosed(){let d=new Date().toLocaleDateString('en-US',{timeZone:'America/New_York'}).split('/').map(Number);return d[0]===1||d[0]===12&&d[1]>=15||d[0]>=6&&d[0]<=8}
function model(i){pop('<h2>'+fish[i].name+'</h2><p class=sub>Illustrated 3D study · Drag to rotate</p><div id=guide3d></div><p>Built from a painted profile with estimated width. Use photos and written marks for identification.</p>'+btn('Back to species','detail('+i+')','solid'));let canvas=document.createElement('canvas');let rect=rects[i];canvas.width=rect[2];canvas.height=rect[3];canvas.getContext('2d').drawImage(plate,...rect,0,0,canvas.width,canvas.height);guideModel($('#guide3d'),canvas,[.13,.16,.15,.14,.12,.16,.11,.14,.18,.17,.14,.15][i])}
function jumpDetail(k){let target=$('#section'+k);if(target)modal.scrollTop+=target.getBoundingClientRect().top-modal.getBoundingClientRect().top-72}
function dailyLimit(i,site){
 if(site===3&&i===10)return '20 panfish combined per person. Release bluegill and redear under 8″ total immediately.'
 if(site===3&&i===8)return 'No harvest. Release all black bass immediately.'
 return fish[i].bag
}
// Numeric meal guidance is withheld until the official source editions and
// exact waterbody/species applicability can be reconciled.
const advisorySearch='https://dchpexternalapps.doh.state.fl.us/fishadvisory/'
function advisoryConnection(){return typeof navigator!=='undefined'&&navigator.onLine===false?'Offline: official advisory lookup unavailable. Guidance remains unverified.':'Official advisory lookup requires internet.'}
function refreshAdvisoryConnection(){document.querySelectorAll('[data-online-advisory]').forEach(n=>n.textContent=advisoryConnection())}
window.addEventListener('online',refreshAdvisoryConnection);window.addEventListener('offline',refreshAdvisoryConnection)
function foodGuidance(i,site=place){
 const f=fish[i];
 if(i===6)return f.food+' '+link(f.foodSource,'CDC guidance')+' <span data-online-advisory role=status>'+advisoryConnection()+'</span>';
 const lake=i>=8&&site===2?'Lake Ida':i>=8&&site===10?'Lake Osborne':null;
 const scope=lake?lake:i>=8?'this exact lake or canal':'this catch location';
 return '<strong>Consumption guidance not verified for '+scope+'.</strong> No current meal limit is verified here. Do not apply another waterbody’s limit or infer safety from missing data. '+link(advisorySearch,'Official Florida fish advisory search')+' <span data-online-advisory role=status>'+advisoryConnection()+'</span><details class=tasteNote><summary>Flavor notes</summary>'+esc(f.food)+'</details>';
}
function catchFacts(i,site=place){
 const f=fish[i],cal=site===3,closed=i===0&&snookClosed(),release=closed||cal&&i===8
 const size=cal&&i===10?'8″ total minimum':f.size
 const status=closed?'Release now · Season closed':release?'Release now · Caloosa Park':i>=8?'Check lake rules':'Verify before keeping'
 const food=i===6?'Avoid eating':'Consumption not verified'
 const area=i>=8?(cal?'Caloosa Park':'Florida freshwater'):'SE Florida · State waters'
 return `<section class="facts ${release?'release':''}">
 <div class=decision>${ic(release?'x':'ruler')}<strong>${status}</strong></div>
 <div class=limits><button type=button aria-expanded=false onclick="showFact(this,0)"><small>${closed?'In season':'Length'} ↘</small><b>${size}</b></button><button type=button aria-expanded=false onclick="showFact(this,1)"><small>Food ↘</small><b class="${i===6?'hazard':''}">${food}</b></button></div>
 <div hidden class=factNote>${f.measure} ${link(f.measureSource,'FWC method')}</div>
 <div hidden class=factNote>${foodGuidance(i,site)}</div>
 <div class=bag><small>${area} · Daily limit</small>${release?'No harvest':dailyLimit(i,site)}</div></section>`
}
function showFact(button,k){
 const facts=button.closest('.facts'),opening=button.getAttribute('aria-expanded')!=='true'
 facts.querySelectorAll('.limits button').forEach((b,j)=>b.setAttribute('aria-expanded',String(j===k&&opening)))
 facts.querySelectorAll('.factNote').forEach((n,j)=>n.hidden=j!==k||!opening)
}
function detail(i,site=place){let f=fish[i],ph=photos[i]
pop(`<div class=portrait>${art(i)}<h2>${f.name}</h2></div><div class=sub><i>${f.scientific}</i> · ${f.water}</div>
<div class=fast>${['Rules','Markings','Food','Tackle'].map((t,k)=>btn(t,'jumpDetail('+k+')','')).join('')}</div>
<div id=section0>${catchFacts(i,site)}<details class=seasonInfo><summary>Season & exceptions</summary>${f.season} ${dailyLimit(i,site)} ${link(f.source,'FWC rules')}</details></div><div class="row wrap">${btn('Measure','choose('+i+',3)','solid','ruler')}${btn('Log catch','assignFish('+i+');entry()','outline','plus')}</div>
${window.guideModel&&plate.naturalWidth?btn('Explore in 3D','model('+i+')','link'):''}<div id=section1 class=eyebrow>Check all three marks</div><ul>${f.marks.map(m=>'<li>'+m+'</li>').join('')}</ul>
${shot&&page===2?'<img class=photo src="'+shot+'" alt="Your catch">':''}<img class=photo src="${ph[0]}" referrerpolicy=no-referrer alt="${f.name} reference photo" onerror="this.hidden=true;this.style.display='none';this.nextElementSibling.hidden=false;drawFish()"><div hidden>${art(i)}<small>Illustration only. Open the source for a reference photo.</small></div><small>${link(ph[1]||ph[0],'Photo source & credit')} ${ph[2]?link(ph[2],'FWC identification'):''}</small>
${compareMarks(i)}<div class=eyebrow>How to measure</div>${f.measure} ${link(f.measureSource,"FWC method")}<div class=eyebrow>Can I keep it?</div>Confirm the ID, size on a real ruler, location, season, license and current bag limits. If unsure, release promptly. ${link(f.source,'FWC rules')} ${i>=8?link(fma,'Local exceptions'):''}
<div id=section2 class=eyebrow>Can I eat it?</div><section class=consumptionGuidance>${foodGuidance(i,site)}<details><summary>Advisory source status</summary><p>Checked December 16, 2026. The official landing page links a June 2021 v2 guide; the repository previously used an October 2025 edition. Current source applicability has not been reconciled with the official search. Check the exact waterbody, species and guidance for the person eating it.</p>${link(advisorySearch,'Official advisory search')} ${link(f.advisory,'Historical October 2025 guide')}</details></section>
<div id=section3 class=eyebrow>Starter rig</div>${rigFigure(fishRigs[i],true)}<p>${f.rig}</p>${btn('Back','modal.close()','outline')}`)}
function choose(i,p){assignFish(i);go(p)}
const fork=i=>i===4||i===6
function assignFish(i){if(fork(i)!==fork(current)){methodChanged=true;points=points.slice(0,plane?4:2);lengthIn=null}current=i}
const traits=['Black stripe along side','Vertical bars','Spot near tail','Speckled sides','Silver & forked tail','Long pointed jaws','Dark ear or gill spot','Reddish fins']
const match=[[0,8],[2,9,11],[5,9,11],[1,6,7],[3,4,0],[6],[3,10],[1,5,11]]
function catchNow(){go(2);if(!shot)capture()}
function capture(){if(typeof liveCamera==='function')liveCamera(readFile);else pick(true)}
function startNew(){if(protectDraft(startNew))return;clearDraft();place=-1;catchNow()}
function pick(camera=false){if(camera)file.setAttribute('capture','environment');else file.removeAttribute('capture');file.value='';file.click()}
file.onchange=()=>{if(file.files[0])readFile(file.files[0])}
let decodeId=0
function readFile(f){let serial=++decodeId
 const note=$('#loadNote')||$('#decodeError')||$('#scanState')
 if(note)note.textContent='Opening photo…'
 function error(){let msg='Could not read this file. Try a JPEG or PNG.';if(note)note.textContent=msg+(shot?' Your previous photo is still selected.':'');else toast(msg)}
 let im=new Image(),url=URL.createObjectURL(f);im.onload=()=>{if(serial!==decodeId){URL.revokeObjectURL(url);return}try{let c=document.createElement('canvas'),r=Math.min(1,1800/Math.max(im.width,im.height));c.width=im.width*r;c.height=im.height*r;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);shot=c.toDataURL('image/jpeg',.88);picture=c;scan=null;replaced=editingLog!==null;points=[];lengthIn=null;if(!replaced)draft=new Date().toISOString();if(page===3){measure();$('#measurePhotoStatus').textContent='Photo ready. Start with the reference.'}else {trait=-1;if(!replaced)current=-1;go(2)}}catch{error()}};im.onerror=()=>{URL.revokeObjectURL(url);if(serial===decodeId)error()};im.src=url}
function photoButtons(){return '<div class="row wrap">'+btn(shot?'Retake':'Camera','capture()','solid','cam')+btn(shot?'Replace photo':'Choose photo','pick()')+(shot?btn('New catch','startNew()','link'):'')+'</div>'}
function identify(){
 haltLagoon();stopVision()
 let region=place>=0?btn(spots[place].name+' ×','place=-1;identify()','region','pin'):''
 document.body.className=shot?'reading':'night'
 if(!shot){
 waterScreen(region)
 main.ondragover=e=>e.preventDefault();main.ondrop=e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)readFile(f)}
 return
 }
 main.ondrop=null;main.ondragover=null
 main.innerHTML=`<div class=reader><div class=catchView>
 <div class=lightbox><img class=catchImage src="${cropBox&&latestImage===picture?viewOfPhoto(1200).toDataURL('image/jpeg',.9):shot}" alt="Your catch"><i></i></div>
 <div class="row between">${btn('Crop & retry','cropPhoto()','link','crop')}${btn('Change photo','pick()','link','image')}</div></div>
 <div class=verdict>${region}<div id=decodeError role=alert></div><div id=pixelRead></div><div id=cloud></div><div id=scanState role=status>Reading photo…</div><div id=answer aria-live=polite></div>
 
 <div class="row wrap resultActions">${btn(editingLog?'Update':'Save catch','quickSave()','outline','log')}${btn('Measure','go(3)','outline','ruler')}</div>
 <div class="row between wrap">${btn('Match manually','manualID()','link')}${btn('New catch','startNew()','link','plus')}</div></div></div>`
 visionUI()
}
function manualID(){
 pop(`<h2>Compare markings</h2>${btn("More fish & wildlife","openWaterlife()","outline")}<p class=sub>Where did it bite?</p><div class=filters>${filters(['Unsure','Saltwater','Freshwater'],water,'changeWater')}</div><h3>What stands out?</h3><div class=filters style="margin-top:14px">${filters(traits,trait,'setTrait')}</div><div id=candidates></div>`)
 candidates()
}
function changeWater(i){water=i;manualID()}
function setTrait(i){trait=trait===i?-1:i;manualID();$('#candidates').scrollIntoView({block:'nearest'})}
function candidates(){let ids=(match[trait]||fish.map((_,i)=>i)).filter(i=>!water||(water===1?i<8:i>=8));$('#candidates').innerHTML='<b>'+ids.length+' to compare</b>'+ids.map(i=>`<button class=place onclick="detail(${i})">${art(i)}<span>${fish[i].name}<br><small>${i===0&&snookClosed()?'Closed today · release':fish[i].marks[0]}</small></span>${ic('arrow')}</button>`).join('')+'<small>Other species are possible. A match alone cannot establish a legal or safe catch.</small>';drawFish()}
let plane=false,ref=0,custom='',editing=-1,glass=null
async function quickSave(){
 if(!shot||busySaving)return;if(editingLog){entry();return}
 busySaving=true
 try{let id=Date.now();await access('put',{id,date:draft||new Date().toISOString(),species:current,result:0,spot:place,crowd:-1,note:'',inches:'',estimate:lengthIn,report:savedEvidence(),photo:shot,scan});await refresh();clearDraft();go(4);pop('<h2>Catch saved</h2><p>Your photo and time are in this browser. You can add details later.</p><div class="row wrap">'+btn('Done','modal.close()','solid')+btn('Add details','entry(false,logs.find(l=>l.id==='+id+'))')+btn('Identify from photo','resume('+id+')')+'</div>')}
 catch(e){toast('Storage unavailable. Save your photo before leaving.');if(shot)download(shot,'Catch.jpg')}finally{busySaving=false}
}
let deferredAction=null
function protectDraft(next){
 if(!shot&&!scan)return false
 deferredAction=next
 pop('<h2>Finish this catch?</h2><p>Keep the current photo and changes in your log before switching.</p><div class="row wrap">'+btn('Save first','entry(false,null,place,deferredAction);deferredAction=null','solid')+btn('Discard changes','discardDraft()')+btn('Cancel','deferredAction=null;modal.close()','link')+'</div>')
 return true
}
function discardDraft(){let action=deferredAction;deferredAction=null;clearDraft();modal.close();action?.()}
function clearDraft(){stopVision();deepResult=null;latestImage=cacheResult=cropBox=localGuess=null;replaced=methodChanged=false;shot=picture=scan=lengthIn=null;points=[];current=-1;draft='';water=0;trait=-1;editingLog=null}
function resume(id){if(protectDraft(()=>resume(id)))return;let l=logs.find(l=>l.id===id);let img=new Image();img.onload=()=>{clearDraft();shot=l.photo;picture=img;draft=l.date;current=l.species;place=l.spot;editingLog=id;go(2)};img.src=l.photo}
const refs=[['U.S. dollar bill • 6.14″',6.14],['Standard gift card • long edge 3.37″',85.6/25.4],['Letter paper • long edge 11″',11],['U.S. quarter • 0.955″',.955],['Custom length in inches',0]]
const options=(list,idx)=>list.map((s,i)=>'<option value="'+i+'" '+(idx===i?'selected':'')+'>'+esc(s)+'</option>').join('')
const chooseFish=()=>'<option value="-1">Unknown fish</option>'+options(fish.map(f=>f.name),current)
function measureInfo(){
 pop('<h2>Get a useful estimate</h2><p>Include the whole fish and a flat, known-size reference. Photograph directly above, with both at the same height.</p><details open><summary>Set up the photo</summary><ul><li>A blank gift card or longer reference works well. Keep private details out of frame.</li><li>Place the reference beside and parallel to the fish. Avoid a curved fish or a tilted camera.</li><li>For a rectangular reference, perspective correction uses all four corners, starting along its long edge.</li></ul></details><details><summary>Where to measure</summary><p>'+ (fish[current]?.measure||'Identify the species first. Total length and fork length use different tail points.')+' '+link(fish[current]?.measureSource||basics,'FWC measurement method')+'</p></details><p class=notice>Photo estimates are for your log. Verify legal size on a physical ruler. Perspective, a small reference and a curved fish can skew the estimate. If you cannot verify size, release promptly.</p>')
}
function measure(){main.innerHTML=`<section class=measurePage>
<div class="row between measureHeading"><h2>Measure a fish</h2><button class=measureInfo aria-label="Measurement setup and accuracy information" onclick="measureInfo()">i</button></div>
${!shot?`<div class=measureStart><div class=measureGlyph aria-hidden=true>${ic('ruler')}</div><h3>Start with a photo</h3><p>Whole fish. A known-size object beside it.</p><div class=measureActions>${btn('Take a photo','capture()','solid','cam')}${btn('Choose photo','pick()','outline','image')}</div><button class=link onclick="measureInfo()">Photo setup tips</button></div>`:`<p id=measurePhotoStatus role=status></p><div class=measureWork>
<div class=measureReference><label>Reference object<select onchange="ref=+this.value;if(ref>2)plane=false;points=[];lengthIn=null;measure()">${options(refs.map(a=>a[0]),ref)}</select></label>${ref===4?'<label>Known length in inches<input aria-label="Known length" min="0.01" step="any" type=number placeholder="Known inches" value="'+esc(custom)+'" oninput="custom=this.value;paint()"></label>':''}
${ref<=2?'<details class=measureOptions><summary>Perspective correction</summary><label class=mode><input type=checkbox '+(plane?'checked':'')+' onchange="plane=this.checked;points=[];lengthIn=null;measure()"> Use all four reference corners</label><p>Start along the long edge, then continue around the rectangle.</p></details>':''}</div>
<div class=measureCanvas><h3 aria-live=polite id=step></h3><p id=placementGuide>${plane?'Mark four reference corners in order, starting along the long edge.':'Mark both ends of the reference.'} Then mark the closed jaw and ${fork(current)?'center of the tail fork':'tail tip using the species method'}. ${fish[current]?.measure||'Choose the species below to check the correct tail endpoint.'} ${link(fish[current]?.measureSource||basics,'FWC method')}</p><details class=keyboardHelp><summary>Keyboard controls</summary><p>Arrow keys move the cursor. Shift moves farther. Enter places the next point. After all points are placed, Enter cycles through points to edit. Backspace removes the last point.</p></details><p id=keyboardMeasure role=status></p><div id=stage><canvas id=board tabindex=0 aria-label="Measurement photo" aria-describedby="placementGuide keyboardMeasure"></canvas><canvas hidden width=110 height=110 id=lens></canvas></div><div class="row between" id=tools></div>
<details id=measureMethod><summary>Fish & measurement method</summary><label>Species<select onchange="assignFish(+this.value);points=points.slice(0,plane?4:2);lengthIn=null;measure()">${chooseFish()}</select></label><p>${fish[current]?.measure||'Total length and fork length use different tail points. Check the species first.'} ${link(fish[current]?.measureSource||basics,'FWC method')}</p></details>
<div class=measurePhotoActions>${photoButtons()}</div></div></div>`}
<div class=measureFoot><span>Photo estimate · Verify on a physical ruler</span><details><summary>More tools</summary>${btn('3D studio','studio()','link','cam')}</details></div></section>`;if(shot){let b=$('#board');b.width=picture.width;b.height=picture.height;let coords=e=>{let r=b.getBoundingClientRect();return [Math.max(0,Math.min(b.width,(e.clientX-r.left)*b.width/r.width)),Math.max(0,Math.min(b.height,(e.clientY-r.top)*b.height/r.height))]};b.onpointerdown=e=>{if(!e.isPrimary)return;let p=coords(e),near=points.map(q=>dist(q,p)),min=Math.min(...near);editing=min<(points.length===(plane?6:4)?25:10)*b.width/b.clientWidth?near.indexOf(min):points.length;if(editing>=(plane?6:4)){editing=-1;return}b.setPointerCapture(e.pointerId);points[editing]=p;paint();zoom(p)};b.onpointermove=e=>{if(editing<0||!e.isPrimary)return;let p=coords(e);points[editing]=p;paint();zoom(p)};b.onpointerup=b.onpointercancel=()=>{editing=-1;$('#lens').hidden=true;paint()};
let cursor=[b.width/2,b.height/2],selected=-1;
b.resetKeyboard=message=>{selected=-1;$('#lens').hidden=true;$('#keyboardMeasure').textContent=message+' Cursor ready for point '+(points.length+1)+'.'};
b.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Backspace','Tab'].includes(e.key))return;
 if(e.key==='Tab')return;e.preventDefault();
 if(selected>=points.length||!points[selected])selected=-1;
 if(e.key==='Backspace'){undoMeasurement();return}
 if(e.key==='Enter'){
  if(points.length<(plane?6:4)){points.push([...cursor]);selected=-1}
  else selected=(selected+1)%points.length;
 }else{
  const delta=(e.shiftKey?10:1)*b.width/b.clientWidth;
  if(selected>=0)cursor=[...points[selected]];
  cursor[0]=Math.max(0,Math.min(b.width,cursor[0]+(e.key==='ArrowLeft'?-delta:e.key==='ArrowRight'?delta:0)));
  cursor[1]=Math.max(0,Math.min(b.height,cursor[1]+(e.key==='ArrowUp'?-delta:e.key==='ArrowDown'?delta:0)));
  if(selected>=0)points[selected]=[...cursor];
 }
 paint();zoom(cursor);$('#keyboardMeasure').textContent=selected>=0?'Editing point '+(selected+1)+' of '+points.length+'. Arrow keys adjust; Enter selects the next point.':points.length===(plane?6:4)?'All points placed. Press Enter to select a point to edit.':'Cursor ready for point '+(points.length+1)+'. Arrow keys move; Enter places it.';
};b.onblur=()=>{$('#lens').hidden=true};paint()}}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function zoom(p){let l=$('#lens'),b=$('#board'),s=44*b.width/b.clientWidth;l.hidden=false;l.style.left=p[0]>b.width/2?'5px':'auto';let c=l.getContext('2d');c.fillStyle='#152c30';c.fillRect(0,0,110,110);c.drawImage(picture,p[0]-s/2,p[1]-s/2,s,s,0,0,110,110);c.fillStyle='#ffac53';c.fillRect(54,35,2,40);c.fillRect(35,54,40,2)}
function undoMeasurement(reset=false){
 if(reset)points=[];else points.pop();
 $('#board')?.resetKeyboard?.(reset?'All points cleared.':'Last point removed.');
 paint();
}
function paint(){let b=$('#board');if(!b)return;let c=b.getContext('2d'),s=b.width/b.clientWidth;c.drawImage(picture,0,0);points.forEach(([x,y],i)=>{c.beginPath();c.strokeStyle='#153234';c.lineWidth=5*s;if(i%2||plane&&i===2){c.moveTo(...points[i-1]);c.lineTo(x,y);if(plane&&i===3)c.lineTo(...points[0]);c.stroke()}c.strokeStyle=i<(plane?4:2)?'#ffb24d':'#71ffe7';c.lineWidth=3*s;c.stroke();c.beginPath();c.arc(x,y,7*s,0,7);c.stroke();c.fillStyle='#122c2d';c.fill()})
let scale=ref===4?Number(custom):refs[ref][1],ratio=points.length>=2?dist(...points)/s:0;lengthIn=null
let steps=['Tap start of '+refs[ref][0].split(' •')[0],'Tap other end of long edge',...(plane?['Tap next corner','Tap last corner']:[]),'Tap closed jaw','Tap '+([4,6].includes(current)?'center of tail fork':'tail endpoint')]
if(practice)steps=['Tap left orange dot','Tap right orange dot','Tap the nose dot','Tap the tail dot']
let msg=(points.length+1)+' / '+steps.length+' · '+steps[points.length],note=''
if(points.length===steps.length){
let r=plane?perspectiveEstimate(points,scale,[2.61,53.98/25.4,8.5][ref]):null,len=plane?r.length:dist(points[2],points[3])*scale/dist(...points)
if(plane&&!r.length)msg=r.warning
else if(!(scale>0&&Number.isFinite(len)))msg='Enter a valid reference length'
else if(ratio<12||len<.1)msg='Points too close. Use a larger reference.'
else{lengthIn=+len.toFixed(1);msg='≈ '+lengthIn+'″ · '+(len*2.54).toFixed(1)+' cm';note=r?.warning||(ratio<55?'Small reference. Expect larger errors. ':'')+'Verify on a ruler.'}
}

$('#step').textContent=msg;$('#tools').innerHTML=(points.length?btn('Undo','undoMeasurement()')+btn('Reset','undoMeasurement(true)','link'):'')+(lengthIn&&practice?'<div class=soft>Example length 16.0″ · Your difference '+Math.abs(16-lengthIn).toFixed(1)+'″. Drag any mark to refine.</div>':lengthIn?btn('Log estimate','entry()','solid')+'<div class=notice>Estimate only. '+note+' Drag a point to correct it.</div>':'')}
function studio(){stopPractice();modal.close();main.innerHTML='<div class="row between"><h2>3D studio</h2>'+btn('Back to measure','go(3)')+'</div><div id=studio></div>';if(typeof scanStudio==='function')scanStudio(shot,async data=>{scan=data;entry()});else $('#studio').textContent='Studio is loading.'}
let scan=null,editingLog=null,busySaving=false,replaced=false,methodChanged=false
const db=new Promise((resolve,reject)=>{let req=indexedDB.open('reelbook-log',1);req.onupgradeneeded=()=>req.result.createObjectStore('trips',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
async function access(method,...args){let conn=await db;return new Promise((res,rej)=>{let tx=conn.transaction('trips',method==='getAll'?'readonly':'readwrite'),q=tx.objectStore('trips')[method](...args);tx.oncomplete=()=>res(q.result);tx.onabort=()=>rej(tx.error)})}
let localOK=true
async function refresh(){try{logs=(await access('getAll')).reverse()}catch{localOK=false}}
const stamp=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
function entry(blank=false,prior=null,visitSpot=place,continuation=null){let resumed=!prior&&!blank&&editingLog;if(resumed){prior=logs.find(l=>l.id===editingLog);if(prior)prior={...prior,spot:place,species:current,photo:shot,estimate:lengthIn||((methodChanged||replaced)?null:prior.estimate),scan:scan||(replaced?null:prior.scan),inches:methodChanged?'':prior.inches}}pop(`<h2>${blank?'Log a visit':'Log catch'}</h2><p class=sub>${stamp(prior?.date||!blank&&draft||Date.now())} · This browser only</p>
${!prior&&!blank&&(scan||shot)?'<img class=photo style="max-height:160px" alt="Catch preview" src="'+(scan?.preview||shot)+'">':''}
<form id=record><label>Result<select name=result>${options(['Caught fish','Bites only','No bites','Scouted'],blank?3:0)}</select></label>
<label>Species<select name=species>${blank?'<option value="-1">Unknown fish</option>'+options(fish.map(f=>f.name),-1):chooseFish()}</select></label>
<label>Other fish or wildlife name · optional<input name=speciesLabel maxlength=120 placeholder="If outside the illustrated guide; identification unverified"></label>
<label>Fishing spot<select name=spot><option value="-1">No location</option>${options(spots.map(s=>s.name),visitSpot)}</select></label>
<label>Other anglers nearby<select name=crowd><option value="-1">Unknown</option>${options(['None','1–3','4 or more'],-1)}</select></label>
<div id=changed role=status></div><label>Ruler length in inches · optional<input type=number step=any min=0.01 max=500 name=inches placeholder="${!blank&&lengthIn?'Photo estimate '+lengthIn+'″':'Unmeasured'}"></label>
<label>Notes · optional<input name=note maxlength=450 placeholder="Bait, depth, time, conditions"></label>
<button class=solid style="width:100%">Save to logbook</button><div id=error role=alert></div></form>`)
if(prior){let fields=$('#record').elements;for(let k of ['result','species','speciesLabel','spot','crowd','inches','note'])fields.namedItem(k).value=prior[k]??'';$('#record button').textContent='Update entry';$('.inside h2').textContent='Edit entry'}
let formFields=$('#record').elements,formSpecies=prior?.species??(blank?-1:current),discardEstimate=false
function measureWarning(){let input=formFields.namedItem('inches');input.value='';input.placeholder='Remeasure';$('#changed').innerHTML='<div class=notice>Length method changed. Check the new tail endpoint and remeasure.</div>'}
if(resumed&&methodChanged&&!lengthIn)measureWarning()
formFields.namedItem('species').onchange=e=>{let n=+e.target.value;if(fork(formSpecies)!==fork(n)){discardEstimate=true;measureWarning()}formSpecies=n}
$('#record').onsubmit=async e=>{e.preventDefault();let form=e.target,v=Object.fromEntries(new FormData(form));form.querySelector('button').disabled=true;try{await access('put',{id:prior?.id||Date.now(),date:prior?.date||!blank&&draft||new Date().toISOString(),species:+v.species,speciesLabel:+v.species===-1?String(v.speciesLabel||'').trim().slice(0,120):'',result:+v.result,spot:+v.spot,crowd:+v.crowd,note:v.note,report:blank?'':prior&&!resumed?prior.report:savedEvidence()||(!replaced&&prior?.report)||'',inches:v.inches,estimate:discardEstimate?null:prior?prior.estimate:blank?null:lengthIn,photo:prior?prior.photo:blank?null:shot,scan:prior?prior.scan:blank?null:scan});await refresh();if(!blank&&(!prior||resumed))clearDraft();if(continuation){modal.close();continuation()}else go(4);toast('Saved on this device')}catch(err){$('#error').textContent='Unable to save locally. Check browser storage. Your photo is still here.';form.querySelector('button').disabled=false}}}
const outcomes=['Caught fish','Bites only','No bites','Scouted'],crowds=['None','1–3','4+']
const nameOf=l=>l.result===0?fish[l.species]?.name||l.speciesLabel||'Unknown catch':l.speciesLabel?l.speciesLabel+' · '+outcomes[l.result]:outcomes[l.result]
function journal(){main.innerHTML=`<div class="row between"><h2>Logbook</h2><div class=row>${btn('Log visit','entry(true)')}${btn('Catch','go(2)','solid','plus')}</div></div><p class=sub>Saved in this browser only. Clearing site data removes your entries.</p>${btn('Backup & restore','tripBackup()','link')}${!localOK?'<div class=notice>Browser storage is unavailable.</div>':''}${logs.length?'<div class="row wrap section"><b>'+logs.filter(l=>!l.result).length+' catches · '+new Set(logs.filter(l=>!l.result&&(l.species>=0||l.speciesLabel)).map(l=>fish[l.species]?.name||l.speciesLabel.toLowerCase())).size+' recorded names</b>'+btn('Export CSV','exportLog()','link')+'</div><div class=grid>'+logs.map((l,i)=>`<article class=card><button style="display:block;text-align:left;width:100%" onclick="review(${i})">${l.scan?.preview||l.photo?'<img class=photo src="'+(l.scan?.preview||l.photo)+'" alt="Record">':l.species>=0?art(l.species):''}<div class=copy><h3>${esc(nameOf(l))}</h3>${spots[l.spot]?.name||'No location'}<div class=sub>${stamp(l.date)} ${l.inches?l.inches+'″':l.estimate?'≈ '+l.estimate+'″':''}</div></div></button></article>`).join('')+'</div>':'<div class=panel><h3>Your first trip starts here</h3><p>Record a catch, a slow morning or a scouting walk. Log nearby anglers to compare spots over time.</p>'+btn('Find a bank','go(1)','solid','map')+'</div>'}`;drawFish()}
function download(url,name){let a=document.createElement('a');a.download=name;a.href=url;a.click()}
function review(i){let l=logs[i];pop('<h2>'+esc(nameOf(l))+'</h2><p>'+stamp(l.date)+'</p>'+(l.photo?'<img class=photo alt="Catch" src="'+l.photo+'">'+btn('Save photo','download(logs['+i+'].photo,\'catch.jpg\')','link'):'')+(l.scan?'<div id=savedScan><img class=photo alt="3D preview" src="'+l.scan.preview+'"></div>'+btn('Watch it swim','replayCatch(logs['+i+'].scan.glb,nameOf(logs['+i+']))','solid')+btn('Download 3D file','getModel('+i+')'):'')+'<p>'+(spots[l.spot]?.name||'No location')+' · Anglers nearby: '+(crowds[l.crowd]||'Unknown')+'</p><p>'+(l.inches?l.inches+'″ ruler':l.estimate?'≈ '+l.estimate+'″ photo estimate':'')+'</p><p>'+esc(l.note)+'</p>'+(l.report?'<details><summary>Photo ID report</summary><p style="white-space:pre-line">'+esc(String(l.report))+'</p></details>':'')+'<div class="row wrap">'+(l.species>=0?btn('Fish guide','detail('+l.species+')','solid'):'')+(l.photo?btn('Identify or measure','resume('+l.id+')'):'')+btn('Edit details','entry(false,logs['+i+'])')+btn('Delete entry','removeEntry('+i+')')+'</div>');if(l.scan?.glb&&window.scanViewer)scanViewer($('#savedScan'),l.scan.glb)}
function getModel(i){let u=URL.createObjectURL(logs[i].scan.glb);download(u,'Reelbook-'+logs[i].id+'.glb');setTimeout(()=>URL.revokeObjectURL(u),30000)}
async function removeEntry(i){if(!confirm('Delete this entry and its local photo?'))return;if(logs[i].id===editingLog)clearDraft();await access('delete',logs[i].id);await refresh();go(4)}
function exportLog(){let rows=[['Date','Result','Species','Place','Anglers','Ruler inches','Estimate inches','Notes'],...logs.map(l=>[l.date,outcomes[l.result],fish[l.species]?.name||l.speciesLabel,spots[l.spot]?.name,crowds[l.crowd],l.inches,l.estimate,l.note])];let url=URL.createObjectURL(new Blob([rows.map(r=>r.map(c=>'"'+String(c??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n')],{type:'text/csv'}));download(url,'reelbook.csv');setTimeout(()=>URL.revokeObjectURL(url),3000)}
spots.splice(6,0,...scout)
// Visual estimates from USGS ImageryOnly, December 2026 review. These
// locate physical features only. Posted restrictions govern access.
const shorePoints=[
 [26.36275,-80.07130,'West seawall'],
 [26.37330,-80.23723,'Bank south of ramp'],
 [26.48112,-80.08261,'West shore structure'],
 [26.49831,-80.08128,'Lake west bank'],
 [26.33438,-80.07226,'Sand south of jetty'],
 null,null,[26.45801,-80.21839,'Lakeside path'],
 [26.53323,-80.04626,'Beach crossover'],
 [26.50489,-80.05132,'Park beach edge'],
 [26.61610,-80.07688,'North bank'],
 [26.36686,-80.07568,'Kayak launch','https://publicaccessoutdoors.com/state/fl/ramp/fl-pb00070aa'],
 [26.316425,-80.075506,'Pier entrance','https://www.saltchef.com/catch_fish/FL/Broward/fishing_piers.html']
]
shorePoints.forEach((p,i)=>{
 if(!p)return
 const [lat,lng,pin,origin]=p,s=spots[i]
 Object.assign(s,{lat,lng,pin,origin})
 s.access=s.access.replace(/The pin is near the Sunset Lake ramp\.|Pin near (?:the front of the park|public boat ramp|boat ramp)\./g,'')
})
function pinName(i){const s=spots[i];return s.pin?(s.origin?'':'Est. ')+s.pin:'Approx. park area'}
function pinGuide(i){
 const s=spots[i]
 return '<div class="pinGuide"><strong>'+pinName(i)+'</strong><br>'+(!s.pin?'Find a permitted bank on site.':i===11?'Launch only. Follow park signs to the fishing pier.':(s.origin?'Listed landmark':'USGS aerial estimate')+' · Check posted access.')+
 (s.pin?'<br>'+link('https://www.google.com/maps/search/?api=1&query='+s.lat+','+s.lng,'View '+s.lat.toFixed(5)+', '+s.lng.toFixed(5)):'')+(s.origin?' · '+link(s.origin,'Source'):'')+'</div>'
}
let spotMode=0,active=0,magnify=0,showPiers=true
const targetIDs=[1,10,9,10,4,-1,8,9,4,3,10,1,4],quiet=[1,6,8,10],known=[2,3,6,7,10]
const explanations=[
['An easy-to-reach seawall can concentrate anglers. A parent on r/BocaRaton mentioned busy weekends. Try opening time midweek.','The city lists fishing here. The shadow and current seam are a habitat hypothesis. Check for boardwalk work.'],
['This large park gives you places to walk away from launches. Events can change that quickly.','County-listed bank fishing. Use weed gaps as a test for small sunfish. No site-specific catch count.'],
['Frequently recommended in local discussions. Expect more company by the ramp and docks.','FWC reports bass and peacocks in the chain, and fish attractors in the lakes. The shiner report came from a kayak. Neither proves fish are within casting distance.'],
['Small managed lake. Feeders can concentrate anglers and fish. Try before sports practices.','County reports stocking and feeders. Check the special harvest rules before fishing.'],
['Shared with beachgoers. Sunrise offers a chance to beat the crowds.','County lists beach fishing outside guarded water. The trough is a surf-fishing hypothesis.'],
['No on-site parking may discourage some visitors. The small footprint can fill quickly.','City lists fishing. Scout access first, as it may be a fishing deck. Species and salinity are unverified.']]
function visits(i){return logs.filter(l=>l.spot===i)}
function distance(i){let s=spots[i];return gps?Math.hypot((s.lat-gps.latitude)*69,(s.lng-gps.longitude)*62):0}
function getGPS(){if(!navigator.geolocation)return toast('Location unavailable. Browse the list instead.');navigator.geolocation.getCurrentPosition(r=>{gps=r.coords;panTo=null;magnify=0;if(page===1){active=visible()[0];atlas()}},()=>toast('Location unavailable. All spots are still here.'),{timeout:8500})}
function visible(){return spots.map((_,i)=>i).filter(i=>i<11||showPiers).filter(i=>[true,quiet.includes(i),known.includes(i),spots[i].water==='Freshwater',spots[i].water==='Saltwater',!!visits(i).length][spotMode]).sort((a,b)=>distance(a)-distance(b))}
function spotFilter(i){if(modal.open)modal.close();panTo=null;spotMode=i;active=visible()[0];magnify=0;atlas()}
function atlas(){
 window.leaveChart?.()
 const insightsButton=()=>btn('Shore insights','openFishingInsights()','insightsEntry');
 document.body.className='mapping'
 let ids=visible();if(!ids.includes(active))active=ids[0]
 if(ids.length&&window.coastMap){window.coastMap(ids,active);main.insertAdjacentHTML('afterbegin',insightsButton());return}
 main.innerHTML=insightsButton()+`<div class=atlasTools><div id=layers></div>${btn('Filters','spotTools()','tools')}</div>
 ${ids.length?`<div class="split atlas"><div><div id=map></div><div class=sheet><button class=sheetHead onclick="expandBank()"><span><small>${spots[active].water} · ${pinName(active)}</small><strong>${spots[active].name}</strong><span>${spots[active].target} ${gps?' · '+distance(active).toFixed(1)+' mi':''}</span></span>${ic('arrow')}</button>
 <div class=externalMap>${link('https://www.google.com/maps/@?api=1&map_action=map&center='+spots[active].lat+','+spots[active].lng+'&zoom=17&basemap=satellite','Open satellite map')} ${link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(spots[active].name+' Florida'),'Directions')}</div><div class=sheetActions>${btn('Zoom here','centerBank()','solid')}${btn('List · '+ids.length,'spotList()')}${btn('My gear','tripKit()')}</div></div></div><div id=plan></div></div>`:'<p>No places match. Change the filters to see more.</p>'}`
 if(ids.length){drawMap();plan()}
}
function expandBank(){if(innerWidth<951){document.body.className='mapping expandedPlan';$('#plan').scrollTop=0}else $('#plan').scrollIntoView({block:'nearest'})}
function spotList(){pop('<h2>Shore guide</h2>'+btn('Nearest to me','modal.close();getGPS()','outline','pin')+visible().map(i=>`<button class=place onclick="modal.close();selectSpot(${i});centerBank()">${ic('pin')}<span>${spots[i].name}<br><small>${gps?distance(i).toFixed(1)+' mi · ':''}${spots[i].target} · ${spots[i].water}</small></span>${ic('arrow')}</button>`).join(''))}
function spotTools(){pop('<h2>Where to fish</h2><div class="filters wrap">'+filters(['All spots','Room to roam','Local evidence','Freshwater','Saltwater','Visited'],spotMode,'spotFilter')+'</div><label><input type=checkbox onchange="showPiers=this.checked;modal.close();atlas()" '+(showPiers?'checked':'')+'> Include piers</label><div class="row wrap">'+btn('Scout report','intel()')+btn('Near me','modal.close();getGPS()')+'</div><p>Room to roam estimates space from park layout, not live crowds. Local evidence includes agency data or angler reports. Pins are approximate park locations. Check public boundaries and signs.</p><p>Satellite is a 2024 Sentinel composite. Aerial offers closer detail. Neither shows current water or access.</p>')}
function selectSpot(i){active=i;if(magnify)panTo=spots[i];atlas()}
let mapType=0,panTo=null
function setLayer(i){mapType=i;if(i===1)magnify=Math.min(magnify,4);drawMap()}
function mapZoom(delta){magnify=Math.max(0,Math.min(mapType===1?4:6,magnify+delta));drawMap()}
function centerBank(){if(window.coastMap)return requestAnimationFrame(()=>window.focusBank?.(active));panTo=spots[active];magnify=mapType===1?4:6;drawMap()}
function mapURL(layer,z,x,y){
 return layer===1?'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/'+z+'/'+y+'/'+x+'.jpg':'https://basemap.nationalmap.gov/arcgis/rest/services/'+(layer===0?'USGSImageryOnly':'USGSTopo')+'/MapServer/tile/'+z+'/'+y+'/'+x
}
function unproject(x,y,z){let size=256*2**z;return {lng:x/size*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*y/size)))*180/Math.PI}}
function tileStatus(tile,timeout=false){
 const geo=tile.closest('.geo')
 if(!geo?.isConnected)return
 const group=[...geo.querySelectorAll('img.tile')]
 const missing=group.some(t=>t.hidden||timeout&&(!t.complete||!t.naturalWidth))
 const complete=group.every(t=>t.complete&&t.naturalWidth>0)
 const map=geo.closest('#map')
 map.querySelector('.tileFault').hidden=!missing
 geo.querySelector('.underlay').hidden=complete
 if(missing&&group.every(t=>!t.naturalWidth&&(timeout||t.hidden))&&magnify>1){
   magnify=0;panTo=null;drawMap()
 }
}
function drawMap(){
 let el=$('#map');if(!el||!spots[active])return
 let w=el.clientWidth,h=el.clientHeight,z=10+magnify,n=2**z
 const xy=(lat,lon)=>[(lon+180)/360*n*256,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n*256]
 let center=panTo||(magnify?spots[active]:{lat:26.46,lng:-80.138}),[cx,cy]=xy(center.lat,center.lng),x0=cx-w/2,y0=cy-h/2
 let html='<div class=geo><div class=underlay>'+shoreChart(xy,x0,y0,w,h)+'</div>'
 for(let x=Math.floor(x0/256);x<(x0+w)/256;x++)for(let y=Math.floor(y0/256);y<(y0+h)/256;y++)html+='<img draggable=false class=tile alt="" onerror="this.hidden=true;tileStatus(this)" onload="tileStatus(this)" style="left:'+Math.round(x*256-x0)+'px;top:'+Math.round(y*256-y0)+'px" src="'+mapURL(mapType,z,x,y)+'">'
 let used=[]
 for(let i of [active,...visible().filter(i=>i!==active)]){
  let s=spots[i],[a,b]=xy(s.lat,s.lng);a-=x0;b-=y0
  if(a<0||b<0||a>w||b>h)continue
  let x=a,y=b,j=0
  while((used.some(q=>dist(q,[x,y])<46)||x<23||x>w-23||y<23||y>h-35||x>w-68&&y<172)&&j<180){j++;x=a+Math.cos(j*2.4)*31*Math.sqrt(j);y=b+Math.sin(j*2.4)*31*Math.sqrt(j)}
  if(j>=180)continue
  used.push([x,y])
  if(j)html+='<i class=leader style="left:'+a+'px;top:'+b+'px;width:'+dist([a,b],[x,y])+'px;transform:rotate('+Math.atan2(y-b,x-a)+'rad)"></i>'
  html+='<button class="pin '+(active===i?'on':'')+'" style="left:'+x+'px;top:'+y+'px" aria-label="'+s.name+'" onclick="selectSpot('+i+')">'+ic('pin')+'</button>'
 }
 const credit=mapType===1?'<a href="https://maps.eox.at/" target="_blank">EOX</a> · <a href="https://cloudless.eox.at/#license" target="_blank">Modified Copernicus Sentinel 2024</a>':'<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map" target="_blank">USGS · The National Map</a>'
 const mpp=156543.03392*Math.cos(center.lat*Math.PI/180)/n
 const length=[10,20,50,100,200,500,1000,2000,5000,10000].filter(v=>v/mpp<80).pop()||10
 el.innerHTML=html+'</div><div class=zoomKeys>'+btn('+','mapZoom(1)')+btn('−','mapZoom(-1)')+'<button aria-label="Show all" onclick="panTo=null;magnify=0;drawMap()">⤢</button></div><span class=scale style="width:'+(length/mpp)+'px">'+(length>=1000?length/1000+' km':length+' m')+'</span><small class=credit>'+credit+'</small><div hidden class=tileFault>Approximate chart · '+btn('Retry','drawMap()','link')+'</div>'
 let layers=$('#layers');if(layers)layers.innerHTML=filters(['Aerial','Satellite','Topo'],mapType,'setLayer')
 const layerRoot=el.querySelector?.('.geo')
 if(layerRoot)setTimeout(()=>tileStatus(layerRoot,true),9000)
 let drag
 el.onpointerdown=e=>{if(e.target.closest('button,a')||!e.isPrimary)return;el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
 el.onpointermove=e=>{if(drag&&e.isPrimary)el.querySelector('.geo').style.transform='translate('+(e.clientX-drag[0])+'px,'+(e.clientY-drag[1])+'px)'}
 el.onpointerup=e=>{if(!drag||!e.isPrimary)return;let c=unproject(cx-e.clientX+drag[0],cy-e.clientY+drag[1],z);drag=null;panTo={lat:Math.max(24,Math.min(31,c.lat)),lng:Math.max(-88,Math.min(-79,c.lng))};drawMap()}
 el.onpointercancel=()=>{drag=null;drawMap()}
}
window.addEventListener('resize',()=>{if(page===1&&!window.coastMap)drawMap()})
function plan(){let i=active,s=spots[i],v=visits(i),a=v.filter(l=>l.crowd>=0),t=targetIDs[i],e=explanations[i]||[];$('#plan').innerHTML=`<section class=panel style="margin:0"><button class=backMap onclick="document.body.classList.remove('expandedPlan')">↓ Back to map</button><div class=tag style="color:#207265">${s.water} · ${pinName(i)}</div><h2 style="margin:8px 0">${s.name}</h2>${t>=0?btn(s.target,'detail('+t+','+i+')','link','guide'):s.target}
<div class="row wrap">${btn('Fish here','startHere('+i+')','solid','cam')}${btn('Log visit','entry(true,null,'+i+')','outline','plus')}${link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name+' Florida'),'Directions')} ${link('https://www.google.com/maps/@?api=1&map_action=map&center='+s.lat+','+s.lng+'&zoom=17&basemap=satellite','Satellite')}</div>
${pinGuide(i)}<div id=conditions></div><div class=eyebrow>First cast</div>${s.where}
<div class=eyebrow>Setup</div><p>${s.rig}</p>${rigFigure(spotRigs[i])}<details><summary>What else works</summary>${s.fallback}</details>
<div class=eyebrow>Access & rules</div>${s.access}<details><summary>Local evidence & reports</summary>${scoutTools(i)}
<div class=eyebrow>Pressure estimate · unverified</div>${s.pressure||e[0]||'Pier access concentrates anglers. Check for open space first.'}
<div class=eyebrow>Evidence</div>${s.evidence||e[1]||'Public pier listing. The tactic is a suggestion.'}<p>${link(s.source,'Access')} &nbsp; ${s.report?link(s.report,'Further reading'):''}</p>
</details>${v.length?'<div class=soft><b>Your observations</b><br>'+v.length+' entries · '+v.filter(l=>l.result===0).length+' catch entries · '+a.filter(l=>!l.crowd).length+' of '+a.length+' crowd reports with nobody else nearby</div>':''}
${s.water==='Saltwater'?link('https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=8722816','NOAA Lake Boca tide reference'):'Stay back from edges and wildlife. Never feed alligators.'}
${btn('Back to spots',"document.body.classList.remove('expandedPlan');document.querySelector('#chartHost,#map')?.scrollIntoView()",'link','map')}</section>`;if(window.conditions)conditions($('#conditions'),s)}
go(2);if(location.hash==='#insights')openFishingInsights();refresh().then(()=>{if(page===4)journal()})
function guideUpdateNotice(){
 if($('#guideUpdateNotice'))return;
 const notice=document.createElement('aside');notice.id='guideUpdateNotice';notice.setAttribute('role','status');
 notice.textContent='Guide updated. This open page may use earlier content. Finish or save your work, then reopen Reelbook. Consumption guidance remains unverified.';
 const dismiss=document.createElement('button');dismiss.textContent='Dismiss';dismiss.onclick=()=>notice.remove();notice.append(dismiss);document.body.append(notice);
}
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='reelbook-guide-updated')guideUpdateNotice()});
 // Never reload automatically: a photo, measurement or form may be unsaved.
 navigator.serviceWorker.addEventListener('controllerchange',guideUpdateNotice);
}
if(location.protocol==='https:'&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('./offline.js').catch(()=>{})
}
