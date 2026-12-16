const silver=new Image()
silver.src='silver.png'
let specimen=0,haltLagoon=()=>{},restWater=false
const guidesAt=[
 [[.59,0],[.035,.03],[.43,-.116]],[[.48,0],[.14,-.03],[.93,-.05]],[[.38,0],[.025,.05],[.51,-.22]],
 [[.225,0],[.305,.04],[.14,-.075]],[[.42,.08],[.54,-.125],[.47,-.13]],[[.45,0],[.8,-.04],[.09,.078]],
 [[.1,0],[.03,.016],[.61,.033]],[[.74,0],[.065,.03],[.38,-.04]],[[.19,.047],[.54,0],[.35,.045]],
 [[.85,0],[.42,-.02],[.62,.051]],[[.29,-.005],[.65,-.16],[.44,.07]],[[.86,0],[.5,0],[.25,.09]]
]
function changeSpecimen(dir){specimen=(specimen+dir+fish.length)%fish.length;lagoon()}
function waterScreen(region){
 main.innerHTML=`<div class=lagoon>
 <canvas id=shoal aria-hidden=true></canvas>
 <div class=waterStage><div class=airControls>${region||'<span>South Florida</span>'}<button class=motion aria-label="Pause motion" onclick="pauseLagoon()"></button></div>
 <div id=specimenSpace></div>
 <div class=speciesRow><button class=flip aria-label="Previous fish" onclick="changeSpecimen(-1)">${ic('arrow')}</button>
 <div id=names aria-live=polite></div>
 <button class=flip aria-label="Next fish" onclick="changeSpecimen(1)">${ic('arrow')}</button></div>
 <div id=clue aria-live=polite></div></div>
 <div class=cameraDock>
 <div class=actions><button onclick="pick()" class=side>${ic('image')}Choose photo</button>
 <button class=expose onclick="capture()" aria-label="Take photo"><span>${ic('cam')}</span>Identify fish</button>
 <button onclick="manualID()" class=side>${ic('guide')}By markings</button></div>
 <div id=loadNote aria-live=polite>${remoteEnabled?'OpenAI photo lab · Tap to approve each photo':'On-device ID · 154 MB on first use'}</div>
 <button class=sampleRead onclick="exampleReport()">Preview an ID report ↗</button></div></div>`
 if(typeof document.createElement('canvas').getBoundingClientRect==='function')requestAnimationFrame(()=>{if(page===2&&!shot)lagoon()})
}
function pauseLagoon(){restWater=!restWater;lagoon()}
function lagoon(){
 haltLagoon()
 const mount=$('#specimenSpace'),n=specimen,f=fish[n]
 if(!mount||shot||page!==2)return
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,still=restWater||reduced
 $('.motion').innerHTML=still?'▶':'Ⅱ';$('.motion').setAttribute('aria-label',still?'Resume motion':'Pause motion')
 if(reduced)$('.motion').style.display='none'
 mount.innerHTML='<canvas id=animal tabindex=0 aria-label="Illustrated '+f.name+'. Drag to rotate or use arrow keys."></canvas><div id=marks></div>'
 $('#names').innerHTML='<div class=serial>'+String(n+1).padStart(2,'0')+' / 12 &nbsp; · &nbsp; '+f.water+'</div><button onclick="detail('+n+')" class=speciesName>'+f.name+'<span>↗</span></button>'
 $('#clue').textContent='Drag to turn · Tap a dot to inspect'
 const canvas=$('#animal'),marks=$('#marks'),shoal=$('#shoal')
 const bg=shoal.getContext('2d')
 const bounds=mount.getBoundingClientRect()
 if(bounds.width<1)return
 let pitch=0,yaw=0,ty=0,tp=0,drag=null,chose=-1,last=0,frame,disposed=false,renderer,mesh,behind=false,elapsed=0
 let prevTime=performance.now()
 let dpi=Math.min(devicePixelRatio||1,2),W,H
 function resize(){
  const r=mount.getBoundingClientRect();W=r.width;H=r.height
  canvas.width=Math.max(1,Math.round(W*dpi));canvas.height=Math.max(1,Math.round(H*dpi))
  shoal.width=Math.round(shoal.clientWidth);shoal.height=Math.round(shoal.clientHeight)
  if(mesh)positionMarks()
 }
 resize()
 const particles=Array.from({length:84},(_,i)=>[Math.random(),Math.random(),.32+Math.random()*1.4,Math.random()*8])
 const bait=Array.from({length:18},(_,i)=>[Math.random()*.18,Math.random()*.09,.55+Math.random()*.7])
 function ambient(t){
  let w=shoal.width,h=shoal.height
  if(!w||!h)return
  bg.clearRect(0,0,w,h)
  for(let [x,y,r,v] of particles){
   bg.fillStyle='rgba(226,255,236,'+(.13+.13*Math.sin(t*.6+v))+')'
   bg.beginPath();bg.arc(x*w+6*Math.sin(t*.35+v),((y-t*.008*r)%1+1)%1*h,r,0,Math.PI*2);bg.fill()
  }
  for(let [x,y,s] of bait){
   let cx=(((x+t*.024+0.63)%1.36)-.16)*w,cy=(.44+y+.025*Math.sin(6*x+3*y+t*.65))*h
   bg.save();bg.translate(cx,cy);bg.rotate(.11*Math.cos(t*.7+6*x));bg.scale(s,s)
   bg.fillStyle='rgba(0,31,39,.32)';bg.beginPath();bg.moveTo(10,0);bg.quadraticCurveTo(5,-4,-6,0);bg.lineTo(-10,-2);bg.lineTo(-9+Math.sin(7*t+20*y),2);bg.lineTo(-6,0);bg.quadraticCurveTo(4,4,10,0);bg.fill();bg.restore()
  }
 }
 function inspect(i){
  chose=i;ty=tp=0
  $('#clue').innerHTML='<strong>0'+(i+1)+'</strong> '+f.marks[i]
  for(let b of marks.children)b.classList.toggle('chosen',+b.dataset.k===i)
 }
 function positionMarks(){
  let xmin=1,xmax=-1,ymin=1,ymax=-1
  for(let i=0;i<mesh.xyz.length;i+=3){let x=mesh.xyz[i],y=mesh.xyz[i+1];xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
  let ratio=Math.min(W*.84/(xmax-xmin),H*.78/(ymax-ymin))
  marks.innerHTML=''
  for(let [j,[x,y]] of guidesAt[n].entries()){
   let b=document.createElement('button');b.dataset.k=j;b.setAttribute('aria-label','Show feature '+(j+1));b.onclick=()=>inspect(j)
   b.style.left=(W*.5+(x-.5)*ratio)+'px';b.style.top=(H*.5+y*ratio)+'px';marks.appendChild(b)
  }
 }
 function draw(time){
  if(disposed)return
  if(time-last>=(behind?80:30)&&!document.hidden&&!modal.open&&!document.querySelector('.rbCamera')){
   last=time
   const dt=Math.max(0,Math.min(60,time-prevTime));prevTime=time
   if(!still)elapsed+=dt*.001
   yaw+=(ty-yaw)*(still?1:.19);pitch+=(tp-pitch)*(still?1:.19)
   let side=Math.abs(Math.sin(yaw))<.13&&Math.cos(yaw)>0&&Math.abs(pitch)<.11&&!drag
   marks.style.opacity=side?'1':'0';marks.style.pointerEvents=side?'auto':'none'
   let angle=yaw+(chose===-1&&!still?.085*Math.sin(elapsed*.69):0)
   if(renderer)renderer.draw(elapsed,angle,pitch,still||chose!==-1?0:.86)
   else if(mesh&&window.paintStudy)window.paintStudy(mesh,canvas,angle,pitch,true)
   ambient(elapsed)
  }
  if(!still||drag)frame=requestAnimationFrame(draw)
 }
 function wake(){if(still){last=-1e5;cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}}
 function make(){
  if(disposed)return
  try{
   let [x,y,w,h]=rects[n],p=document.createElement('canvas'),hero=n===0&&silver.naturalWidth>0
   if(hero){w=960;h=320}
   p.width=w;p.height=h
   let g=p.getContext('2d');if(hero)g.drawImage(silver,0,0,w,h);else g.drawImage(plate,x,y,w,h,0,0,w,h)
   mesh=window.buildStudy(g.getImageData(0,0,w,h),[.12,.155,.16,.135,.11,.145,.08,.105,.15,.155,.14,.16][n],hero)
   try{renderer=window.swimmingFish(canvas,mesh)}catch{}
   if(!renderer){behind=true;
    let other=document.createElement('canvas');other.id='alternate';other.width=Math.min(800,W*1.6);other.height=other.width*H/W
    canvas.style.opacity='0';mount.prepend(other)
    renderer={draw:(t,y,p)=>window.paintStudy(mesh,other,y,p,true),destroy:()=>other.remove()}
   }
   positionMarks()
   if(!still)mount.animate?.([{opacity:0,transform:'translateX(6%)'},{opacity:1,transform:'translateX(0)'}],{duration:420,easing:'ease-out'})
   last=-1e5;frame=requestAnimationFrame(draw)
  }catch{mount.innerHTML=art(n);drawFish();$('#clue').textContent='Tap the species name for details.'}
 }
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,ty,tp];canvas.setPointerCapture(e.pointerId);chose=-1;wake()}
 canvas.onpointermove=e=>{if(!drag)return;ty=drag[2]+(e.clientX-drag[0])*5.7/W;tp=Math.max(-1.1,Math.min(1.1,drag[3]+(e.clientY-drag[1])*2.5/H))}
 function settle(){if(!drag)return;drag=null;ty=Math.round(ty/(2*Math.PI))*2*Math.PI;tp=0;$('#clue').textContent='Drag to turn · Tap a dot to inspect';wake()}
 canvas.onpointerup=canvas.onpointercancel=settle
 canvas.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();ty+=e.key==='ArrowLeft'?-.45:.45;wake()}if(e.key==='Home'){ty=tp=0;wake()}}
 function resizeAll(){resize();wake()}
 window.addEventListener('resize',resizeAll)
 haltLagoon=()=>{disposed=true;cancelAnimationFrame(frame);renderer?.destroy();window.removeEventListener('resize',resizeAll);plate.removeEventListener('load',make);silver.removeEventListener('load',make);silver.removeEventListener('error',make)}
 if(n===0&&silver.complete===false){silver.addEventListener('load',make,{once:true});silver.addEventListener('error',make,{once:true})}else if(n===0&&silver.naturalWidth||plate.naturalWidth)make();else plate.addEventListener('load',make,{once:true})
}
async function replayCatch(glb,title){
 let mesh
 try{mesh=await window.openStudy(glb)}catch{toast('Could not read the model. Try rebuilding the two views.');return}
 const stage=document.createElement('dialog');stage.className='replay'
 stage.innerHTML='<button class=finishReplay>Done</button><div><small>REELBOOK   /   3D STUDIO</small><h2>'+esc(title)+'</h2></div><canvas aria-label="Your swimming model. Drag to turn."></canvas><div><p>Drag to turn your model</p><button class=motionToggle>Pause swimming</button></div>'
 document.body.append(stage)
 const canvas=stage.querySelector('canvas'),toggle=stage.querySelector('.motionToggle')
 stage.showModal()
 const dpr=Math.min(2,devicePixelRatio||1)
 function size(){canvas.width=Math.round(canvas.clientWidth*dpr);canvas.height=Math.round(canvas.clientHeight*dpr)}
 size()
 let engine
 try{engine=window.swimmingFish(canvas,mesh)}catch{stage.close();stage.remove();toast('Swimming playback needs WebGL. Use the standard 3D view.');return}
 let phase=0,rot=-.18,pitch=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,hand,frame,last=0
 function play(t){
  if(!stage.open)return
  if(!document.hidden&&t-last>30){
   if(!paused)phase+=Math.min(60,t-last)/1000
   last=t;engine.draw(phase,rot,pitch,paused?0:1)
  }
  if(!paused)frame=requestAnimationFrame(play)
 }
 function restart(){cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(play);toggle.textContent=paused?'Play swimming':'Pause swimming'}
 toggle.onclick=()=>{paused=!paused;restart()}
 canvas.onpointerdown=e=>{hand=[e.clientX,e.clientY,rot,pitch];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(!hand)return;rot=hand[2]+(e.clientX-hand[0])/canvas.clientWidth*6.28;pitch=Math.max(-1.25,Math.min(1.25,hand[3]+(e.clientY-hand[1])/canvas.clientHeight*3));if(paused)restart()}
 canvas.onpointerup=canvas.onpointercancel=()=>hand=null
 const resize=()=>{size();restart()};window.addEventListener('resize',resize)
 stage.querySelector('.finishReplay').onclick=()=>stage.close()
 stage.onclose=()=>{window.removeEventListener('resize',resize);cancelAnimationFrame(frame);engine.destroy();stage.remove()}
 restart()
}
