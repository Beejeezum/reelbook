const silver=new Image()
silver.src='silver.png'
let specimen=0,haltLagoon=()=>{},restWater=false,navigateLagoon=null
const lagoonClock=performance.now()
const guidesAt=[
 [[.59,0],[.035,.03],[.43,-.116]],[[.48,0],[.14,-.03],[.93,-.05]],[[.38,0],[.025,.05],[.51,-.22]],
 [[.225,0],[.305,.04],[.14,-.075]],[[.42,.08],[.54,-.125],[.47,-.13]],[[.45,0],[.8,-.04],[.09,.078]],
 [[.1,0],[.03,.016],[.61,.033]],[[.74,0],[.065,.03],[.38,-.04]],[[.19,.047],[.54,0],[.35,.045]],
 [[.85,0],[.42,-.02],[.62,.051]],[[.29,-.005],[.65,-.16],[.44,.07]],[[.86,0],[.5,0],[.25,.09]]
]
function changeSpecimen(dir){
 if(navigateLagoon){navigateLagoon(dir);return}
 specimen=(specimen+dir+fish.length)%fish.length;lagoon()
}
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
</div></div>`
 if(typeof document.createElement('canvas').getBoundingClientRect==='function')requestAnimationFrame(()=>{if(page===2&&!shot)lagoon()})
}
function pauseLagoon(){restWater=!restWater;lagoon()}
function lagoon(arrival=0){
 haltLagoon()
 const mount=$('#specimenSpace'),n=specimen,f=fish[n]
 if(!mount||shot||page!==2)return
 const motionQuery=matchMedia('(prefers-reduced-motion: reduce)'),reduced=motionQuery.matches,still=restWater||reduced
 $('.motion').innerHTML=still?'▶':'Ⅱ';$('.motion').setAttribute('aria-label',still?'Resume motion':'Pause motion')
 $('.motion').style.display=reduced?'none':''
 mount.innerHTML='<canvas id=animal tabindex=0 aria-label="Illustrated '+f.name+'. Drag to rotate or use arrow keys."></canvas><div id=marks hidden></div><div id=finTip role=status hidden></div>'
 $('#names').innerHTML='<button onclick="detail('+n+')" class=speciesName>'+f.name+'<span>↗</span></button>'
 $('#clue').innerHTML='<span class=serial>'+f.water+'</span>'
 const canvas=$('#animal'),marks=$('#marks'),shoal=$('#shoal')
 const bg=shoal.getContext('2d')
 let ocean
 if(!still){
  const surface=document.createElement('canvas');surface.id='surface';surface.setAttribute('aria-hidden','true')
  try{ocean=window.oceanSurface(surface);if(ocean)document.body.prepend(surface)}catch{surface.remove()}
 }
 const bounds=mount.getBoundingClientRect()
 if(bounds.width<1)return
 let pitch=0,yaw=0,ty=0,tp=0,drag=null,chose=-1,last=0,frame,disposed=false,renderer,mesh,behind=false,elapsed=0
 const tip=$('#finTip'),touches=new Map()
 let exploring=false,zoom=1,ox=0,oy=0,pinch=null,moved=false,previousTap=-1000
 function hint(){
  $('#clue').innerHTML='<span class=serial>'+f.water+'</span>'+(exploring?'<button class="driftBack" onclick="lagoon()">Reset view</button>':'')
 }
 function anchor(){
  let b=marks.children[chose]
  if(!b||tip.hidden)return
  const x=parseFloat(b.style.left),y=parseFloat(b.style.top),w=tip.offsetWidth,h=tip.offsetHeight
  const left=Math.min(W-w-6,Math.max(6,x-w/2)),above=y>h+25
  tip.style.left=left+'px';tip.style.top=Math.max(3,Math.min(H-h-3,above?y-h-22:y+22))+'px'
  tip.style.setProperty('--at',Math.max(12,Math.min(w-12,x-left))+'px')
  tip.classList.toggle('under',!above)
 }
 let departure=null,arrivalStart=null
 navigateLagoon=dir=>{
  if(departure)return;
  if(still){specimen=(n+dir+fish.length)%fish.length;lagoon();return}
  explore();marks.hidden=true;departure={dir,start:performance.now()};
  mount.setAttribute('aria-busy','true');
  document.querySelectorAll('.speciesRow .flip').forEach(b=>b.disabled=true)
 }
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
  bg.save()
  bg.globalCompositeOperation='screen'
  const light=bg.createLinearGradient(0,0,0,h*.75)
  light.addColorStop(0,'#c2ffef');light.addColorStop(.5,'#6bd1ce83');light.addColorStop(1,'#46caba00')
  bg.fillStyle=light
  ocean?.draw(t)
  for(let i=0;i<(ocean?0:19);i++){
   const a=i*7.3,x=w*(.62+.34*Math.sin(a)+.04*Math.cos(.43*t+a)),end=x+h*(-.39+.19*Math.sin(a)+.065*Math.sin(t*.32+i))
   const spread=w*(.012+.022*(1+Math.cos(a-t*.48)))
   bg.globalAlpha=.025+.026*(1+Math.sin(t*.68+i))
   bg.beginPath();bg.moveTo(x,0);bg.lineTo(x+spread,0);bg.lineTo(end+spread*2,h*.75);bg.lineTo(end,h*.75);bg.fill()
  }
  bg.restore()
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
  tip.textContent=f.marks[i];tip.hidden=false;anchor();if(!still)tip.animate?.([{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'scale(1)'}],{duration:180})
  for(let b of marks.children)b.classList.toggle('chosen',+b.dataset.k===i)
 }
 function positionMarks(){
  let xmin=1,xmax=-1,ymin=1,ymax=-1
  for(let i=0;i<mesh.xyz.length;i+=3){let x=mesh.xyz[i],y=mesh.xyz[i+1];xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)}
  let ratio=Math.min(W*.84/(xmax-xmin),H*.78/(ymax-ymin))
  ratio*=zoom;marks.innerHTML=''
  for(let [j,[x,y]] of guidesAt[n].entries()){
   let b=document.createElement('button');b.dataset.k=j;b.setAttribute('aria-label','Show feature '+(j+1));b.onclick=()=>inspect(j)
   b.style.left=(W*.5+ox+(x-.5)*ratio)+'px';b.style.top=(H*.5+oy+y*ratio)+'px';marks.appendChild(b);b.classList.toggle("chosen",j===chose)
  }
 }
 function draw(time){
  if(disposed)return
  if(time-last>=(behind?60:15)&&!document.hidden&&!modal.open&&!document.querySelector('.rbCamera')){
   last=time
   const dt=Math.max(0,Math.min(60,time-prevTime));prevTime=time
   if(!still)elapsed+=dt*.001
   yaw+=(ty-yaw)*(still?1:.19);pitch+=(tp-pitch)*(still?1:.19)
   let side=Math.abs(Math.sin(yaw))<.13&&Math.cos(yaw)>0&&Math.abs(pitch)<.11&&!drag
   marks.hidden=!!departure||!!arrival||!exploring||!side
   const idle=!exploring&&!still
   let dx=idle?W*.045*Math.sin(elapsed*.66):ox,dy=idle?H*.04*Math.sin(elapsed*1.25):oy
   let size=zoom,fade=1,turn=0;
   const display=behind?$('#alternate'):canvas
   if(departure){
    const progress=Math.min(1,(time-departure.start)/620),ease=progress*progress;
    dx=-departure.dir*W*.65*ease;dy=-H*.16*ease;size=zoom*(1-.78*ease);fade=1-.85*ease;turn=(departure.dir>0?.65:-Math.PI)*ease;
    if(progress===1){specimen=(n+departure.dir+fish.length)%fish.length;lagoon(departure.dir);return}
   }else if(arrival&&!still){
    arrivalStart??=time;
    const progress=Math.min(1,(time-arrivalStart)/820),ease=1-Math.pow(1-progress,3);
    dx+=arrival*W*.52*(1-ease);dy+=H*.28*(1-ease);size*=.24+.76*ease;fade=ease;turn=(arrival>0?-.4:Math.PI)*(1-ease);
    if(progress===1)arrival=0;
   }
   if(display){display.style.transform='translate('+dx+'px,'+dy+'px) scale('+size+')';display.style.opacity=fade}
   let angle=yaw+turn+(idle?.27*Math.sin(elapsed*1.22):0)
   if(renderer)renderer.draw(elapsed,angle,pitch+(idle?.06*Math.sin(elapsed*.97):0),departure?1.5:idle?1.12:0)
   else if(mesh&&window.paintStudy)window.paintStudy(mesh,canvas,angle,pitch,true)
   ambient(still?0:(time-lagoonClock)*.001)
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
   try{renderer=window.swimmingFish(canvas,mesh)}catch(error){mount.dataset.renderError=String(error.message)}
   if(!renderer){behind=true;
    let other=document.createElement('canvas');other.id='alternate';other.width=Math.min(800,W*1.6);other.height=other.width*H/W
    canvas.style.opacity='0';mount.prepend(other)
    renderer={draw:(t,y,p)=>window.paintStudy(mesh,other,y,p,true),destroy:()=>other.remove()}
   }
   mount.dataset.renderer=renderer.type||'software';delete mount.dataset.renderFailure;
   positionMarks()
   mount.removeAttribute('aria-busy');document.querySelectorAll('.speciesRow .flip').forEach(b=>b.disabled=false)
   last=-1e5;frame=requestAnimationFrame(draw)
  }catch(error){
   renderer?.destroy();renderer=null;mount.innerHTML=art(n);drawFish();
   mount.dataset.renderer='illustration-fallback';mount.dataset.renderFailure=String(error.message);
   mount.removeAttribute('aria-busy');document.querySelectorAll('.speciesRow .flip').forEach(b=>b.disabled=false);
   navigateLagoon=null;hint();
  }
 }
 const limit=(v,d)=>Math.max(-d*(zoom-1)/2,Math.min(d*(zoom-1)/2,v))
 function scale(z,x,y){
  zoom=Math.max(1,Math.min(3,z));ox=limit(x,W);oy=limit(y,H)
  if(mesh)positionMarks();wake()
 }
 function pair(){
  const [[x,y],[u,v]]=[...touches.values()],r=mount.getBoundingClientRect()
  return {d:Math.max(1,Math.hypot(x-u,y-v)),x:(x+u)/2-r.left-W/2,y:(y+v)/2-r.top-H/2,zoom,ox,oy}
 }
 function explore(){
  if(!exploring){exploring=true;hint()}
  chose=-1;tip.hidden=true;for(const b of marks.children)b.classList.remove('chosen')
 }
 canvas.onpointerdown=e=>{
  explore();touches.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId)
  drag=[e.clientX,e.clientY,ty,tp,ox,oy];moved=touches.size>1
  if(moved)pinch=pair();wake()
 }
 canvas.onpointermove=e=>{
  if(!drag||!touches.has(e.pointerId))return
  touches.set(e.pointerId,[e.clientX,e.clientY])
  if(pinch&&touches.size>=2){
   const p=pair(),z=Math.min(3,Math.max(1,pinch.zoom*p.d/pinch.d))
   scale(z,p.x-(pinch.x-pinch.ox)*z/pinch.zoom,p.y-(pinch.y-pinch.oy)*z/pinch.zoom);return
  }
  let x=e.clientX-drag[0],y=e.clientY-drag[1]
  if(Math.hypot(x,y)<5&&!moved)return
  moved=true
  if(zoom>1.01)scale(zoom,drag[4]+x,drag[5]+y)
  else{ty=drag[2]+x*5.7/W;tp=Math.max(-1.1,Math.min(1.1,drag[3]+y*2.5/H))}
 }
 function settle(e){
  touches.delete(e.pointerId);if(!drag)return
  if(touches.size){pinch=null;drag=[...[...touches.values()][0],ty,tp,ox,oy];return}
  const now=performance.now()
  if(!moved&&e.type==='pointerup'&&now-previousTap<320){
   const r=mount.getBoundingClientRect()
   scale(zoom>1?1:2,W/2+r.left-e.clientX,H/2+r.top-e.clientY);previousTap=-1000
  }else previousTap=moved?-1000:now
  pinch=null;drag=null;ty=Math.round(ty/(2*Math.PI))*2*Math.PI;tp=0;wake()
 }
 canvas.onpointerup=canvas.onpointercancel=settle
 canvas.onkeydown=e=>{
  if(!['Enter',' ','ArrowLeft','ArrowRight','Home','+','-'].includes(e.key))return
  e.preventDefault();explore()
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')ty+=e.key==='ArrowLeft'?-.45:.45
  else{ty=tp=0;scale(e.key==='+'?zoom+.5:e.key==='-'?zoom-.5:1,0,0)}
  wake()
 }
 function resizeAll(){resize();anchor();wake()}
 const motionChanged=()=>{if(departure)specimen=(n+departure.dir+fish.length)%fish.length;lagoon()};
 motionQuery.addEventListener('change',motionChanged)
 window.addEventListener('resize',resizeAll)
 haltLagoon=()=>{motionQuery.removeEventListener('change',motionChanged);navigateLagoon=null;disposed=true;cancelAnimationFrame(frame);renderer?.destroy();ocean?.destroy();window.removeEventListener('resize',resizeAll);plate.removeEventListener('load',make);silver.removeEventListener('load',make);silver.removeEventListener('error',make)}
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
