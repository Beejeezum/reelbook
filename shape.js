// Experimental shape comparison. Features describe depth along the body, not a probability.
function profile(view){
 let {top,bottom,left,right}=view,span=right-left
 return Array.from({length:24},(_,j)=>{
  let lo=Math.floor(left+span*j/24),hi=Math.ceil(left+span*(j+1)/24),depth=[]
  for(let k=lo;k<hi;k++)depth.push((bottom[k]-top[k]+1)/span)
  return +depth.sort((a,b)=>a-b)[Math.floor(depth.length/2)].toFixed(4)
 })
}
function rankProfiles(vec,refs,water=0){
 let scores=[]
 let reversed=[...vec].reverse()
 for(let [id,ref] of refs.entries()){
  if(water===1&&id>=8||water===2&&id<8)continue
  const error=v=>Math.sqrt(v.reduce((s,n,j)=>s+Math.min(.25,Math.abs(ref[j]-n))**2,0)/ref.length)
  scores.push({id,diff:Math.min(error(vec),error(reversed))})
 }
 scores.sort((a,b)=>a.diff-b.diff)
 return scores.filter(s=>s.diff<.078&&s.diff<scores[0].diff+.045).slice(0,3)
}
function comparePhoto(){
 const status=$('#aiStatus')
 if(!status||!picture)return
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true})
 const factor=Math.min(1,720/Math.max(picture.width,picture.height))
 canvas.width=Math.round(factor*picture.width);canvas.height=Math.round(factor*picture.height)
 c.drawImage(picture,0,0,canvas.width,canvas.height)
 const raw=c.getImageData(0,0,canvas.width,canvas.height)
 const view=window.traceOutline(raw,42)
 const uncertain='I couldn’t isolate a clear side view. Compare markings below. Never delay a release for another photo.'
 if(view.error||view.warning){status.textContent=uncertain;return}
 const results=rankProfiles(profile(view),guideOutlines,water)
 if(!results.length){status.textContent='No close outline in this guide. Try the markings below.';return}
 const stroke=color=>{c.strokeStyle=color;c.stroke()}
 c.beginPath()
 for(let x=view.left;x<=view.right;x++)c.lineTo(x,view.top[x])
 for(let x=view.right;x>=view.left;x--)c.lineTo(x,view.bottom[x])
 c.closePath();c.lineWidth=5;stroke('#112f31');c.lineWidth=2;stroke('#ffcf67')
 status.innerHTML='<div class=soft><b>Does this line follow the fish?</b><img class=photo src="'+canvas.toDataURL('image/jpeg',.86)+'" alt="Detected profile outlined in gold"><p>If the edge is wrong, ignore these results. Only the shape is compared with illustrated profiles. Other species can look similar.</p><strong>Similar outlines</strong>'+results.map(({id})=>'<button class=place onclick="detail('+id+')">'+art(id)+'<span>'+fish[id].name+'<br><small>'+fish[id].marks[0]+'</small></span></button>').join('')+btn('Dismiss',"document.getElementById(\'aiStatus\').textContent=\'\'",'link')+'</div>'
 drawFish()
}
