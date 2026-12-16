let worker=null,jobNumber=0,workerUrl='',expiry,modelRunning=false,latestImage=null,cacheResult=null,cropBox=null,localGuess=null
let cloudReady=false,labCode=''
try{labCode=sessionStorage.getItem('lab')||''}catch{}
if(location.protocol==='https:'&&typeof fetch==='function')fetch('/api/identify',{signal:AbortSignal.timeout(6000)}).then(r=>r.json()).then(v=>{
 cloudReady=v.ready===true
 if(cloudReady&&document.querySelector('#cloud'))cloudButton()
}).catch(()=>{})
function cloudButton(){
 const mount=$('#cloud')
 if(!mount||!cloudReady)return
 mount.innerHTML=btn('Verify with OpenAI','unlockRead()','solid wide')+'<p class=fine>Four reads · Shares this frame and crops with OpenAI through Netlify. Uses project credits.</p>'
}
function unlockRead(){
 if(!labCode){
  const code=prompt('Enter your Reelbook access code for this session. Never enter an API key.')
  if(!code||code.startsWith('sk-'))return
  labCode=code.trim()
 }
 askOpenAI()
}
const remoteEnabled=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&document.querySelector('meta[name="local-vision"]')?.content==='enabled'
// Keep illustrated-profile indexes stable; broader suggestions never inherit their rules.
const extraCandidates=[
 ['saltwater catfish with whiskers','Catfish'],['pufferfish','Pufferfish'],['shark','Shark'],['tarpon','Tarpon'],['striped mullet','Striped mullet'],['tilapia','Tilapia'],['black drum fish','Black drum'],['permit fish','Permit'],['ladyfish','Ladyfish'],['lizardfish','Lizardfish'],
 ['lionfish with striped fan shaped fins','Lionfish'],['scorpionfish','Scorpionfish'],['stingray','Rays'],['clown knifefish','Clown Knifefish'],['snakehead fish','Snakehead'],['oscar cichlid fish','Oscar'],['Florida gar fish','Florida Gar'],['bowfin fish','Bowfin'],['yellowtail snapper fish','Yellowtail Snapper'],['hogfish','Hogfish'],['grouper fish','Grouper'],['Spanish mackerel fish','Spanish Mackerel'],['dolphinfish mahi mahi fish','Dolphinfish'],
 ['a manatee','Manatee'],['a bottlenose dolphin','Bottlenose dolphin'],['a sea turtle','Sea turtle'],['a jellyfish','Jellyfish'],['a Portuguese man of war floating animal','Portuguese man-of-war'],['a crab','Crabs'],['a shrimp','Shrimp'],['a spiny lobster','Spiny lobster'],['a marine conch snail','Conchs'],['an octopus','Octopus'],['a reef squid','Squid'],['an American crocodile','American crocodile']
];
const originalFishLabels=['common snook fish','mangrove gray snapper fish','sheepshead fish with vertical black stripes','crevalle jack fish','Florida pompano fish','red drum redfish','great barracuda fish','spotted seatrout fish','largemouth bass fish','butterfly peacock bass fish','bluegill sunfish','Mayan cichlid fish','saltwater catfish with whiskers','pufferfish','shark','tarpon','striped mullet','tilapia','black drum fish','permit fish','ladyfish','lizardfish','a person without a fish','a landscape without a fish','an unrelated object'];
let waterlifeVision=false,labels=originalFishLabels,extras=extraCandidates.slice(0,10).map(c=>c[1]);
function selectVisionCatalog(broad){
 waterlifeVision=!!broad;
 labels=waterlifeVision?[...originalFishLabels.slice(0,12),...extraCandidates.map(c=>c[0]),...originalFishLabels.slice(-3)]:originalFishLabels;
 extras=(waterlifeVision?extraCandidates:extraCandidates.slice(0,10)).map(c=>c[1]);
}
function setVisionMode(broad){
 selectVisionCatalog(broad);cacheResult=null;deepResult=null;stopVision();identify();
}
function visionModeButtons(){return '<div class="filters photoCatalog">'+btn('Fish photo','setVisionMode(false)',waterlifeVision?'outline':'on')+btn('Other waterlife · experimental','setVisionMode(true)',waterlifeVision?'on':'outline')+'</div>'+(waterlifeVision?'<p class=fine>Experimental comparison with a limited label set. Accuracy is unvalidated; use the checklist and official references to compare features.</p>':'');}
function clipRunner(){
 let model,Raw
 self.onmessage=async({data:d})=>{
  let phase='library';let send=msg=>self.postMessage({...msg,id:d.id})
  try{
   if(!model)model=(async()=>{
    let lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
    lib.env.allowLocalModels=false
    lib.env.backends.onnx.wasm.numThreads=1
    phase='weights';Raw=lib.RawImage
    return lib.pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{device:'wasm',dtype:'q8',progress_callback:e=>{
     if(e.status==='progress'&&e.file?.endsWith('.onnx'))send({progress:Math.round(e.progress||0)})
    }})
   })()
   const classify=await model
   phase='inference';send({ready:true})
   const input=new Raw(d.pixels,d.size,d.size,4)
   const result=await classify(input,d.labels,{hypothesis_template:'a photograph of {}.'})
   if(d.detail){
    send({checking:true})
    const second=await classify(new Raw(d.detail,d.size,d.size,4),d.labels,{hypothesis_template:'a photograph of {}.'})
    send({result,second})
   }else send({result})
  }catch(e){send({error:true,phase})}
 }
}
function stopVision(){
 document.body.classList?.remove('scanning');deepJob?.abort();deepJob=null
 jobNumber++;clearTimeout(expiry)
 if(modelRunning)disposeModel()
}
function disposeModel(){worker?.terminate();worker=null;if(workerUrl)URL.revokeObjectURL(workerUrl);workerUrl='';modelRunning=false}
function viewOfPhoto(limit=800){
 const c=document.createElement('canvas'),g=c.getContext('2d')
 let [x,y,w,h]=cropBox||[0,0,picture.width,picture.height]
 const scale=Math.min(1,limit/Math.max(w,h))
 c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
 g.drawImage(picture,x,y,w,h,0,0,c.width,c.height)
 return c
}
function tracePhoto(canvas){
 const raw=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
 for(const t of [42,65,26]){
  const v=window.traceOutline(raw,t)
  if(v.error||v.warning)continue
  const ranked=rankProfiles(profile(v),guideOutlines,water)
  if(!ranked.length)continue
  const c=canvas.getContext('2d');c.beginPath()
  for(let x=v.left;x<=v.right;x++)c.lineTo(x,v.top[x])
  for(let x=v.right;x>=v.left;x--)c.lineTo(x,v.bottom[x])
  c.closePath();c.strokeStyle='#072733';c.lineWidth=5;c.stroke();c.strokeStyle='#ffd266';c.lineWidth=2;c.stroke()
  const cut=document.createElement('canvas'),ctx=cut.getContext('2d')
  const y=Math.min(...v.top),h=Math.max(...v.bottom)-y+1
  cut.width=v.right-v.left+1;cut.height=h
  contrastPixels(raw.data)
  for(let x=v.left;x<=v.right;x++)for(let row=0;row<raw.height;row++){
   const j=row*raw.width+x
   if(!v.mask[j]&&(row<v.top[x]||row>v.bottom[x]))raw.data[j*4+3]=0
  }
  ctx.putImageData(raw,-v.left,-y)
  return {cut,type:"shape",ids:ranked.map(v=>v.id),trace:canvas.toDataURL('image/jpeg',.86)}
 }
 return null
}
function pickResult(rows){
 const sorted=rows.map(r=>({id:labels.indexOf(r.label),score:r.score})).filter(r=>r.id>=0&&Number.isFinite(r.score)).sort((a,b)=>b.score-a.score)
 if(!sorted.length||sorted[0].id>=12+extras.length||sorted[0].score<.14)return {type:'unknown'}
 let lead=sorted[0]
 if(lead.id>=12)return {type:'other',other:extras[lead.id-12]}
 let ids=sorted.filter(r=>r.id<12&&r.score>=lead.score*.31).slice(0,3).map(r=>r.id)
 return {type:'model',ids,score:lead.score}
}
function showMatch(r){
 const out=$('#answer');if(!out)return
 if(r.type==='split'){
  const row=(label,read)=>'<div class=splitRead><small>'+label+'</small><h3>'+esc(read.other||fish[read.ids[0]].name)+'</h3>'+(read.ids?btn('Check marks','inspectCatch('+read.ids[0]+',0)','link'):'')+'</div>'
  out.innerHTML='<h2>Views disagree</h2><p>Uncertain ID. Compare the markings or try a closer photo.</p>'+row('Full photo',r.first)+row('Cutout',r.second)
  return
 }
 if(r.type==='shape'){
  out.innerHTML='<h2>Outline only</h2><p>A silhouette cannot confirm a species. Compare the markings or retry with a clearer side view.</p>'+btn('Compare markings','manualID()','solid wide')+'<details><summary>Inspect outline</summary><img class=photo src="'+r.trace+'" alt="Detected edge in gold"></details>'
  return
 }
 if(r.type==='model'){
  const f=fish[r.ids[0]],i=r.ids[0]
  out.innerHTML='<div class=eyebrow>Top match · '+Math.round(r.score*100)+'% model score</div><h2>'+f.name+'</h2>'+
  catchFacts(i)+'<details class=scoreNote><summary>'+(r.agree?'Full photo and cutout agree':'How to read the score')+'</summary>Relative to '+labels.length+' candidate labels in the full photo. This is not a probability of correct identification. Other species may be missing.</details>'+
  '<div class=markList><small>Check these marks on your fish</small>'+f.marks.map((m,j)=>'<button onclick="inspectCatch('+i+','+j+')"><b>0'+(j+1)+'</b>'+m+' ↗</button>').join('')+'</div>'+
  btn('Compare photo & rules','detail('+i+')','solid wide','guide')+
  (r.ids.length>1?'<div class=others>Also compare '+r.ids.slice(1).map(id=>btn(fish[id].name,'detail('+id+')','link')).join('')+'</div>':'')+
  '<p class=fine>Do not keep or eat a fish based on a suggestion.</p>'
 }else if(r.type==='other')out.innerHTML='<h2>Possibly '+esc(r.other.toLowerCase())+'</h2><p>A suggestion from a limited set of candidate labels. Photo accuracy has not been validated for these additional animals. Compare visible features with official references. No species, handling, collection or consumption decision is verified.</p>'+btn('Compare in waterlife',"waterlifeQuery="+esc(JSON.stringify(r.other))+";openWaterlife()",'solid')
 else out.innerHTML='<h2>'+(r.type==='unknown'?'No reliable match':'No clear outline')+'</h2><p>'+(r.type==='unknown'?'The image model couldn’t narrow this down.':'The fish blends into its surroundings.')+' Crop close to the fish, keeping the head and tail in view. You can use this same photo.</p>'
}
function inspectCatch(i,j){
 const f=fish[i]
 pop('<div class=eyebrow>Guide illustration · '+f.name+'</div><h2>'+f.marks[j]+'</h2><div class=markPlate>'+art(i)+'<span></span></div><small>Approximate feature location. Check against your original below.</small><img class=photo src="'+shot+'" alt="Original photo">'+btn('Compare all marks','detail('+i+')','solid wide'))
 const [x,y]=guidesAt[i][j],dot=$('.markPlate span'),[, ,w,h]=rects[i]
 dot.style.left=x*100+'%';dot.style.top=(.5+y*w/h)*100+'%'
}
function localReadout(canvas){
 const g=canvas.getContext('2d'),frame=g.getImageData(0,0,canvas.width,canvas.height)
 const p=frame.data
 let dark=0,bright=0,count=0
 for(let i=0;i<p.length;i+=20){
  let l=(p[i]*3+p[i+1]*6+p[i+2])/10
  if(l<35)dark++
  if(l>224)bright++
  count++
 }
 let note=dark>count*.55?'Mostly shadow':bright>count*.7?'Mostly bright':'Exposure checked'
 const node=$('#pixelRead')
 if(node){
  const copy=document.createElement('canvas')
  copy.width=canvas.width;copy.height=canvas.height
  contrastPixels(p);copy.getContext('2d').putImageData(frame,0,0)
  node.innerHTML='<details><summary>Photo read · '+canvas.width+' × '+canvas.height+' · '+note+'</summary><img style="width:100%" alt="Contrast adjusted copy" src="'+copy.toDataURL('image/jpeg',.9)+'"><p class=fine>Contrast adjusted on this device. Check the original for markings. This step alone cannot confirm a species.</p></details>'
 }
}
function visionUI(force=false){
 if(!picture||!shot||!$('#answer'))return
 cloudButton()
 stopVision()
 if(latestImage!==picture){cropBox=null;cacheResult=null;latestImage=picture}
 if(deepResult&&deepResult.picture!==picture)deepResult=null
 if($('#pixelRead'))try{localReadout(viewOfPhoto())}catch{$('#pixelRead').textContent='Preview unavailable. Trying identification separately.'}
 if(deepResult&&!force)return reportView()
 if(remoteEnabled&&!force)return deepHome()
 if(cacheResult&&!force){showMatch(cacheResult);return}
 let id=jobNumber
 const state=$('#scanState')
 function update(s){if(jobNumber===id)state.innerHTML=s}
 function finish(r){if(jobNumber!==id)return;document.body.classList?.remove('scanning');clearTimeout(expiry);modelRunning=false;cacheResult=r;showMatch(r);update('')}
 function fail(reason=''){
  if(id!==jobNumber)return
  document.body.classList?.remove('scanning');clearTimeout(expiry);disposeModel()
  showMatch(localGuess||{type:'missing'})
  update('<b>Image model unavailable.</b> '+(typeof reason==='string'&&reason?reason:'Check your connection or try another browser.')+' '+btn('Retry photo ID','visionUI(true)','link'))
 }
 update('Checking the photo…')
 requestAnimationFrame(()=>{
  if(id!==jobNumber)return
  localGuess=null
  try{
   const canvas=viewOfPhoto(),size=320,square=document.createElement('canvas');square.width=square.height=size
   const g=square.getContext('2d'),s=size/Math.max(canvas.width,canvas.height),w=s*canvas.width,h=s*canvas.height
   g.fillStyle='#7e837d';g.fillRect(0,0,size,size);g.drawImage(canvas,(size-w)/2,(size-h)/2,w,h)
   const pixels=g.getImageData(0,0,size,size).data
   try{localGuess=tracePhoto(canvas)}catch{localGuess=null}
   let detail
   const box=$('.catchView .lightbox')
   box.querySelector('.isolated')?.remove()
   if(localGuess){
    const cut=localGuess.cut,k=size/Math.max(cut.width,cut.height)
    g.fillStyle='#7e837d';g.fillRect(0,0,size,size)
    g.fillStyle='#f6f6f3';g.fillRect((size-cut.width*k)/2,(size-cut.height*k)/2,cut.width*k,cut.height*k)
    g.drawImage(cut,(size-cut.width*k)/2,(size-cut.height*k)/2,cut.width*k,cut.height*k)
    detail=g.getImageData(0,0,size,size).data
    cut.className='isolated';box.append(cut)
    $('#pixelRead details').insertAdjacentHTML('beforeend','<img class=photo alt="Enhanced cutout" src="'+cut.toDataURL()+'">')
   }
   $('#answer').innerHTML=detail?'<p class=fine>Outline found · Contrast enhanced</p>':'<p class=fine>Using the full frame. No clear outline.</p>'
   if(navigator.onLine===false)return fail('You are offline.')
   if(!force&&navigator.connection?.saveData){showMatch(localGuess||{type:'missing'});update('Data Saver is on. '+btn('Load image model · 154 MB','visionUI(true)','link'));return}
   if(!worker){
    workerUrl=URL.createObjectURL(new Blob(['('+clipRunner.toString()+')()'],{type:'text/javascript'}))
    worker=new Worker(workerUrl,{type:'module'})
   }
   modelRunning=true
   let progress=-1
   function loading(s){document.body.classList?.add('scanning');update('<span>'+s+'</span>'+btn('Stop','cancelID()','link'))}
   loading('Loading fish ID…')
   worker.onerror=fail
   worker.onmessage=({data:m})=>{
    if(id!==jobNumber||m.id!==id)return
    if(m.error)return fail(m.phase==='library'?'Could not load the image reader.':m.phase==='weights'?'The model download or startup failed.':'The model could not process this photo.')
    if(m.ready){clearTimeout(expiry);expiry=setTimeout(()=>fail('Comparison timed out.'),90000);return loading('Comparing the full photo…')}
    if(m.checking)return loading('Checking the cutout…')
    if(m.result){
     const r=pickResult(m.result)
     if(m.second&&(r.type==='model'||r.type==='other')){
      const check=pickResult(m.second)
      if(check.type===r.type&&(r.type==='model'?check.ids[0]===r.ids[0]:check.other===r.other))r.agree=true
      else if(check.type==='model'||check.type==='other')return finish({type:'split',first:r,second:check})
     }
     finish(r);return
    }
    if(Number.isFinite(m.progress)&&m.progress!==progress){clearTimeout(expiry);expiry=setTimeout(()=>fail('Download stalled.'),120000);progress=m.progress;loading('Loading fish ID · '+progress+'%')}
   }
   expiry=setTimeout(()=>fail('Model download timed out.'),120000)
   worker.postMessage({id,labels,pixels,size,detail},[pixels.buffer])
  }catch{fail()}
 })
}
function cancelID(){
 stopVision()
 $('#scanState').innerHTML='Photo ID stopped. '+btn('Retry','visionUI(true)','link')
 showMatch(localGuess||{type:'missing'})
}
let deepJob=null,deepResult=null
function deepHome(){
 const s=$('#scanState');document.body.classList?.remove('scanning');if(cloudReady){s.innerHTML='';cloudButton();return}
 s.innerHTML=btn('Identify with OpenAI','askOpenAI()','solid wide')+'<p class=fine>4 image reads · Sends this frame and crops to OpenAI. API charges apply.</p>'+btn('Use device only','visionUI(true)','link')
}
function focusRect(l,w,h){
 const [x,y,r,b]=[l.left,l.top,l.right,l.bottom]
 if(![x,y,r,b].every(t=>t>=0&&t<=1)||r-x<.035||b-y<.035)return null
 const left=Math.max(0,x-.05),top=Math.max(0,y-.05)
 return [left*w,top*h,(Math.min(1,r+.05)-left)*w,(Math.min(1,b+.05)-top)*h].map(Math.round)
}
function contrastPixels(p){
 for(let i=0;i<p.length;i+=4){
  const l=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]
  const delta=12*Math.sin(l*Math.PI/255)+.12*(l-128)
  for(let j=0;j<3;j++)p[i+j]+=delta
 }
 return p
}
function evidenceText(d){
 const v=d.review
 return [d.rating+' evidence · '+d.model,d.rating==='Inconclusive'?'No verified match':v.common+' ('+v.scientific+')','Image quality: '+d.quality,...d.reads.map((r,i)=>(i?'Crop':'Full frame')+': '+r.common+' / '+r.scientific+' — '+r.traits.join(', ')+'. Hidden: '+r.hidden),'Confirmed: '+v.confirmed.join(' • '),'Conflict: '+v.conflict,'Compare: '+v.lookalike+'. '+v.difference,'Next: '+v.next,'Evidence rating only. Agreement between runs of the same model is not measured accuracy. Never use this to decide harvest or food safety.'].join('\n\n')
}
function savedEvidence(){return deepResult?.picture===picture&&deepResult?.data?evidenceText(deepResult.data):''}
function reportView(){
 const d=deepResult.data,v=d.review,uncertain=d.rating==='Inconclusive'
 const i=fish.findIndex(f=>f.scientific.toLowerCase()===v.scientific.trim().toLowerCase())
 $('#scanState').textContent=''
 $('#answer').innerHTML='<div class=eyebrow>'+d.rating+' evidence · '+(d.same?'Both reads agree':'No agreement')+'</div><h2>'+(uncertain?'No reliable ID':esc(v.common))+'</h2>'+(!uncertain?'<i>'+esc(v.scientific)+'</i>':'')+
 '<p>'+v.confirmed.map(esc).join(' • ')+'</p><b>Compare with '+esc(v.lookalike)+'</b><p>'+esc(v.difference)+'</p><p class=notice>'+esc(v.next)+'</p>'+
 (!uncertain&&i>=0?btn('Compare with guide','detail('+i+')','solid wide'):'')+
 '<details><summary>Inspect the evidence</summary><img class=photo alt="Unedited crop" src="'+deepResult.raw+'"><img class=photo alt="Contrast adjusted" src="'+deepResult.enhanced+'"><p style="white-space:pre-line">'+esc(evidenceText(d))+'</p></details><p class=fine>Evidence strength, not a probability. Verify before keeping or eating.</p>'+btn('Download report',"download('data:text/plain;charset=utf-8,'+encodeURIComponent(savedEvidence()),'Reelbook-ID.txt')",'link')
}
async function askOpenAI(){
 if(!(remoteEnabled||cloudReady)||!shot||deepJob)return
 stopVision()
 const id=jobNumber,ctrl=deepJob=new AbortController(),state=$('#scanState'),out=$('#answer')
 function status(n,text){document.body.classList?.add('scanning');if($('#cloud'))$('#cloud').innerHTML='';state.innerHTML='<div class=eyebrow>Photo lab · '+n+' / 4</div><h3>'+text+'</h3><progress max=4 value='+parseInt(n)+'></progress>'+btn('Stop','stopVision();deepHome()','link')}
 async function post(path,obj){
  const r=await fetch(cloudReady?'/api/identify':'/'+path,{method:'POST',headers:{'content-type':'application/json',...(cloudReady?{'x-reelbook':labCode}:{})},body:JSON.stringify({...obj,stage:path}),signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(60000)])})
  if(r.status===401&&cloudReady){labCode='';try{sessionStorage.removeItem('lab')}catch{};throw Error('Access code rejected. Tap Verify to try again.')}
  if(r.ok&&cloudReady)try{sessionStorage.setItem('lab',labCode)}catch{}
  if(!r.ok)throw Error(({401:'Check the API key.',409:'Session expired. Start again.',424:'Check model access.',429:'Check API limits or retry later.',504:'The model timed out.'})[r.status]||'Could not complete the photo read. Check the server and connection.')
  const a=await r.json();if(jobNumber!==id)throw Error();return a
 }
 try{
  out.innerHTML='';status(1,'Finding the fish')
  const frame=viewOfPhoto(1200),photo=frame.toDataURL('image/jpeg',.9)
  const {loc,token}=await post('locate',{photo,habitat:['Unknown','Saltwater','Freshwater'][water]})
  const box=focusRect(loc,frame.width,frame.height)
  if(loc.subject!=='one'||!box){deepHome();out.textContent=(loc.subject==='multiple'?'Crop to one fish. ':'No clear single fish. ')+loc.advice;return}
  const c=document.createElement('canvas');c.width=box[2];c.height=box[3]
  const g=c.getContext('2d');g.drawImage(frame,...box,0,0,c.width,c.height)
  const raw=c.toDataURL('image/jpeg',.94),p=g.getImageData(0,0,c.width,c.height)
  contrastPixels(p.data);g.putImageData(p,0,0)
  const enhanced=c.toDataURL('image/jpeg',.94)
  out.innerHTML='<img class=photo src="'+raw+'" alt="Automatic crop"><p class=fine>Automatic crop · Missing fins? Choose Crop & retry.</p>'
  status('2–3','Reading the full frame and details')
  const assessed=await post('inspect',{token,photo,detail:raw,enhanced})
  status(4,'Checking lookalikes')
  const data=await post('review',{token:assessed.token||token,photo,detail:raw})
  deepResult={picture,raw,enhanced,data};reportView()
 }catch(e){if(id===jobNumber){deepHome();out.textContent=e.message||'Unable to complete this read.'}}
 finally{if(deepJob===ctrl){deepJob=null;document.body.classList?.remove('scanning')}}
}
function cropPhoto(){
 if(deepJob){stopVision();deepHome();$('#answer').textContent='Read stopped.'}
 pop('<h2>Frame the fish</h2><p>Drag a box around the whole fish. Keep the fins in.</p><canvas id=focusBox aria-label="Select photo area"></canvas><div class="row between">'+btn('Use full image','applyBox(null)')+'<button id=applyCrop class=solid disabled>Try crop</button></div>')
 let c=$('#focusBox'),g=c.getContext('2d'),k=Math.min(1,900/Math.max(picture.width,picture.height))
 c.width=Math.round(picture.width*k);c.height=Math.round(picture.height*k)
 let a=null,rect=null
 function point(e){let b=c.getBoundingClientRect();return [Math.min(c.width,Math.max(0,(e.clientX-b.left)*c.width/b.width)),Math.min(c.height,Math.max(0,(e.clientY-b.top)*c.height/b.height))]}
 function redraw(){g.drawImage(picture,0,0,c.width,c.height);if(!rect)return;g.fillStyle='#001923aa';g.fillRect(0,0,c.width,c.height);g.drawImage(picture,...rect.map(n=>n/k),...rect);g.lineWidth=4;g.strokeStyle='#ffbe53';g.strokeRect(...rect)}
 c.onpointerdown=e=>{a=point(e);c.setPointerCapture(e.pointerId);rect=null;$('#applyCrop').disabled=true;redraw()}
 c.onpointermove=e=>{if(!a)return;let b=point(e);rect=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1])];redraw();$('#applyCrop').disabled=Math.min(rect[2],rect[3])<24}
 c.onpointerup=c.onpointercancel=()=>a=null
 $('#applyCrop').onclick=()=>applyBox(rect.map(n=>n/k));redraw()
}
function applyBox(r){modal.close();deepResult=null;cropBox=r;cacheResult=null;identify()}

function exampleReport(){
 const f=fish[0]
 pop('<div class=eyebrow>Photo lab / Example only</div><h2>Common Snook</h2><i>'+esc(f.scientific)+'</i><div class=illustrated>'+art(0)+'</div><p class=fine>Illustrated sample. No photo was analyzed.</p><div class=evidenceBand><strong>Tentative</strong>Both reads agree · Partial view</div><h3>Why snook?</h3><p>The lower jaw projects forward. A dark line runs along the side into the tail. The two dorsal fins are separate.</p><h3>What might fool us?</h3><p>Other snook also have that dark line. This angle doesn’t resolve the fin proportions well enough to exclude a fat snook.</p><details><summary>How the rating works</summary><p>Two separate reads of the same photo must agree on the scientific name. A reviewer checks the original for distinct features and contradictions. A poor view or disagreement gives an inconclusive result. Agreement can still be wrong.</p></details><p>Illustration only. Verify species and rules independently.</p>'+btn('Compare to guide','detail(0)','solid wide'))
}
