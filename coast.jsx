import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,MotionConfig} from 'motion/react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import './coast.css'

const skins=['Aerial','Satellite','Topo','Streets']
const source=[
 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg',
 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}',
 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
]
const credit=['USGS National Map','<a href="https://maps.eox.at/">EOX</a> · <a href="https://cloudless.eox.at/#license">Modified Copernicus Sentinel 2024</a>','USGS National Map','<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>']
let lastLayer=0,root
const modes=[
 ['Shore','nwr[leisure=fishing];nwr[natural=beach];','Look for a break in the shoreline. Check bank access and swim zones.'],
 ['Boat','nwr[leisure=slipway];nwr[amenity=boat_ramp];','Launch candidate only. Check vessel limits, fees and ramp hours.'],
 ['Pier','nwr[man_made=pier];','Look for shaded pilings. Many docks are private. Check posted rules.']
]
function zonePin(e,mode,bounds){
 const t=e.tags||{},p=e.center||e
 if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||!bounds.contains([p.lat,p.lon])||!['node','way','relation'].includes(e.type)||!Number.isInteger(e.id))return
 if((t.access&&!['yes','public','permissive'].includes(t.access))||t.fishing==='no'||(mode===0&&t.man_made==='pier'))return
 const label=mode===1?'Launch':mode===2?'Pier':t.natural==='beach'?'Beach':'Fishing area'
 const body=document.createElement('div')
 body.className='zoneInfo'
 const title=document.createElement('strong'),source=document.createElement('a')
 title.textContent=(t.name||label).slice(0,60)
 source.href='https://www.openstreetmap.org/'+e.type+'/'+e.id
 source.target='_blank';source.rel='noreferrer';source.textContent='View mapped feature ↗'
 body.append(title,'Approx. center · Access unverified',document.createElement('br'),modes[mode][2],source)
 return L.marker([p.lat,p.lon],{title:label,icon:L.divIcon({className:'zonePin',html:'<b>'+label+'</b>',iconSize:[68,44]})}).bindPopup(body,{maxWidth:210})
}
function Zone({map,spot}){
 const [open,toggle]=useState(false),[status,show]=useState(''),[mode,set]=useState(-1)
 const pins=useRef(),pending=useRef()
 useEffect(()=>()=>{
   pending.current?.abort();pins.current?.remove()
 },[])
 function clear(){
  pending.current?.abort();pending.current=null
  pins.current?.remove();pins.current=null
  set(-1);show('')
 }
 async function search(k){
  clear()
  const m=map.current
  if(m.getZoom()<12)m.setView([spot.lat,spot.lng],13,{animate:false})
  const bounds=m.getBounds(),box=[bounds.getSouth(),bounds.getWest(),bounds.getNorth(),bounds.getEast()].map(n=>n.toFixed(4)).join(',')
  const ctrl=pending.current=new AbortController()
  set(k);show('Searching this area…')
  const local=spots.filter(s=>bounds.contains([s.lat,s.lng])&&(k===1?/ramp|launch/i.test(s.access):k===2?/pier/i.test(s.access):!/^Ocean pier|^Intracoastal pier/i.test(s.access)))
  function fallback(reason){
   if(pending.current!==ctrl)return
   if(!local.length){show(reason+' · No guide sites here');return}
   const near=local.sort((a,b)=>m.distance([a.lat,a.lng],m.getCenter())-m.distance([b.lat,b.lng],m.getCenter()))[0]
   show(reason+' · '+near.name)
   pins.current=L.featureGroup(local.map(s=>L.circleMarker([s.lat,s.lng],{radius:22,color:'#ffd273',weight:3,interactive:false}))).addTo(m)
  }
  const timer=setTimeout(()=>ctrl.abort(),15000)
  try{
   const query='[out:json][timeout:8];('+modes[k][1].replaceAll(';','('+box+');')+');out center 100;'
   let data
   for(const server of ['overpass-api.de','overpass.kumi.systems']){
    if(ctrl.signal.aborted)break
    try{
     const response=await fetch('https://'+server+'/api/interpreter?data='+encodeURIComponent(query),{signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(7000)]),referrerPolicy:'no-referrer'})
     if(!response.ok)continue
     const result=await response.json()
     if(!result.remark&&Array.isArray(result.elements)){data=result;break}
    }catch{}
   }
   if(pending.current!==ctrl)return
   if(!data)throw Error()
   const found=data.elements.map(e=>zonePin(e,k,bounds)).filter(Boolean)
   if(!found.length)return fallback("No OSM leads")
   pins.current=L.featureGroup(found,{attribution:credit[3]}).addTo(m)
   show(found.length?found.length+' leads · Check access':'No mapped leads. Try nearby water.')
  }catch{fallback('OSM unavailable')}
  finally{clearTimeout(timer)}
 }
 return <div className="zone">
  {!open?<button onClick={()=>toggle(true)}>Search this area</button>:<>
   <div>{modes.map(([name],k)=><button key={name} aria-pressed={mode===k} onClick={()=>search(k)}>{name}</button>)}<button aria-label="Clear search" onClick={()=>{clear();toggle(false)}}>×</button></div>
   <small role="status">{status||'Search visible area via OpenStreetMap'}</small>
  </>}
 </div>
}
function LightWindow({spot}){
 const [now,update]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>update(Date.now()),60000);return ()=>clearInterval(id)},[])
 const {solar,hm}=fieldWeather
 const [rise,set]=solar(spot.lat,spot.lng,now)
 const start=now>=set?solar(spot.lat,spot.lng,set+43200000)[0]:now<rise+3600000?rise:set-3600000
 function forecast(){
  pop('<h2>'+esc(spot.name)+'</h2><div id="quickWeather"></div><p>'+esc(spot.where)+'</p>')
  const node=document.getElementById('quickWeather')
  conditions(node,spot)
  node.querySelector('button').click()
 }
 return <button className="windowTime" onClick={forecast}>
  <span>{now>=set?'Tomorrow · ':''}Low light {hm(start)} – {hm(start+3600000)} ET</span><b>{fieldWeather.station(spot)?'Wind & tide':'Weather'} ↗</b>
 </button>
}
// FWC fish-attractor coordinates, page 7. Habitat markers are never
// used as road destinations or substitutes for public shore access.
const habitat=[
 [2,'Lake Ida',[[26.48837,-80.08116],[26.48711,-80.08109],[26.48070,-80.08260],[26.47763,-80.08511],[26.47609,-80.08498]]],
 [10,'Lake Osborne',[[26.61605,-80.07552],[26.61427,-80.07301],[26.61175,-80.07836],[26.61120,-80.07708],[26.60779,-80.07895],[26.60126,-80.07391],[26.60056,-80.07743],[26.59544,-80.07933],[26.58877,-80.07946]]],
 [3,'Caloosa',[[26.499169,-80.080867]]]
]
function addHabitat(m,ids,openTarget){
 const layer=L.layerGroup()
 for(const [owner,lake,points] of habitat){
  if(!ids.includes(owner))continue
  points.forEach((coords,index)=>{
   const label='FWC fish attractor · '+lake+' · '+(index+1)
   L.marker(coords,{title:label,zIndexOffset:-100,icon:L.divIcon({className:'habitat',html:'<span></span>',iconSize:[44,44]})})
    .on('click',()=>openTarget(owner,coords)).addTo(layer)
  })
 }
 function update(){if(m.getZoom()>=14)layer.addTo(m);else layer.remove()}
 m.on('zoomend',update);update()
}
function direction(from,to){
 const rad=Math.PI/180,d=(to[1]-from[1])*rad,a=from[0]*rad,b=to[0]*rad
 const angle=Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))/rad
 return ['N','NE','E','SE','S','SW','W','NW'][Math.round(angle/45+8)%8]
}
function HabitatPanel({map,owner,target,select,close}){
 const [,lake,points]=habitat.find(h=>h[0]===owner)
 const [custom,start]=useState(null),[placing,placePoint]=useState(false)
 const bank=[spots[owner].lat,spots[owner].lng],origin=custom||bank
 const ranked=points.slice().sort((a,b)=>map.current.distance(origin,a)-map.current.distance(origin,b))
 const index=ranked.indexOf(target),meters=map.current.distance(origin,target),yards=Math.round(meters/.9144)
 const range=yards>=1760?(yards/1760).toFixed(1)+' mi':yards+' yd'
 useEffect(()=>{
  const m=map.current,overlay=L.layerGroup().addTo(m)
  const endpoints=[custom||bank,target]
  m.stop();m.invalidateSize({pan:false})
  for(const style of [{color:'#042733',weight:5,opacity:.7},{color:'#ffdc8f',weight:3,dashArray:'5 7'}]){
   L.polyline(endpoints,{...style,interactive:false}).addTo(overlay)
  }
  L.circleMarker(target,{radius:17,color:'#ffdc8f',weight:3,fill:false,interactive:false}).addTo(overlay)
  if(custom)L.circleMarker(custom,{radius:7,color:'#052436',weight:3,fillColor:'#ffdc8f',fillOpacity:1,interactive:false}).addTo(overlay)
  m.fitBounds(endpoints,{maxZoom:18,paddingTopLeft:[44,58],paddingBottomRight:[70,42],animate:false})
  return ()=>overlay.remove()
 },[custom,target])
 useEffect(()=>{
  if(!placing)return
  const m=map.current
  const setOrigin=e=>{start([e.latlng.lat,e.latlng.lng]);placePoint(false)}
  m.on('click',setOrigin)
  return ()=>m.off('click',setOrigin)
 },[placing])
 const move=delta=>{placePoint(false);select(ranked[(index+delta+ranked.length)%ranked.length])}
 return <div className="bank rangePanel">
  <div className="rangeHeading"><small>{lake} · FWC habitat</small><button onClick={close}>Done</button></div>
  <div className="rangeRead" aria-live="polite">
   <div><strong>≈ {range} {yards>0?direction(origin,target):''}</strong><span>{custom?'From your point':'From estimated shore pin'}</span></div>
   {ranked.length>1&&<div className="rangeCycle"><button aria-label="Previous habitat" onClick={()=>move(-1)}>‹</button><span>{index+1} / {ranked.length}</span><button aria-label="Next habitat" onClick={()=>move(1)}>›</button></div>}
  </div>
  <div className="rangeTools">
   <button onClick={()=>placePoint(!placing)}>{placing?'Cancel':custom?'Move my point':'Set my point'}</button>
   {custom?<button onClick={()=>{start(null);placePoint(false)}}>Use bank</button>:ranked.length>1&&<button onClick={()=>move(-index)}>Nearest</button>}
   <a href="https://myfwc.com/media/3647/fw-fishattractorlist.pdf#page=7" target="_blank" rel="noreferrer">FWC ↗</a>
  </div>
  <small role="status">{placing?'Tap the map where you would stand.':'Straight line only · Check access and obstructions.'}</small>
 </div>
}
function symbol(i){
 const type=fieldTactics[i][1]
 const paths={pier:'M3 5h18M5 5v10M12 5v10M19 5v10M2 19q3-3 6 0t6 0t7 0',surf:'M2 13Q8 2 17 6Q10 6 14 12T22 13M2 18q3-3 6 0t6 0t7 0',bank:'M2 11h9L7 4zM6 11v4M14 14q2-5 7-6M2 19q3-3 6 0t6 0t7 0',seawall:'M3 4h9v11M3 9h9M3 14h9M2 19q3-3 6 0t6 0t7 0',ramp:'M3 4v8l9 4 9-4V4M3 19q3-3 6 0t6 0t7 0'}
 return '<b><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+(i===11?paths.ramp:paths[type]||paths.bank)+'"/></svg></b>'
}
function Chart({ids,initial}){
 const host=useRef(),map=useRef(),markers=useRef({}),[selected,pick]=useState(initial),[layer,skin]=useState(lastLayer),[failed,error]=useState(false),[reload,retry]=useState(0)
 const [target,select]=useState(null)
 const spot=spots[selected],point=i=>[spots[i].lat,spots[i].lng]
 function focus(i){map.current?.flyTo(point(i),i===3?17:16,{duration:.6,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches})}
 function fit(){select(null);map.current.fitBounds(ids.map(point),{padding:[44,52],maxZoom:15,animate:false})}
 function choose(i){select(null);active=i;pick(i);plan()}
 function showTarget(i,coords){
  if(active!==i){active=i;pick(i);plan()}
  map.current.closePopup();select(coords)
 }
 useEffect(()=>{
  const m=map.current=L.map(host.current,{zoomControl:false,minZoom:8,maxZoom:19,attributionControl:true})
  m.attributionControl.setPrefix(false)
  const group=L.markerClusterGroup({maxClusterRadius:38,showCoverageOnHover:false,disableClusteringAtZoom:16,iconCreateFunction:c=>L.divIcon({className:'school',html:'<b>'+c.getChildCount()+'</b>',iconSize:[44,44]})})
  ids.forEach(i=>{
    const marker=L.marker(point(i),{title:spots[i].name,alt:spots[i].name,icon:L.divIcon({className:'buoy',html:symbol(i),iconSize:[44,50],iconAnchor:[22,49]})})
    markers.current[i]=marker
    marker.on('click',()=>{choose(i);focus(i)})
    group.addLayer(marker)
  })
  m.addLayer(group);fit();addHabitat(m,ids,showTarget)
  if(gps)L.circleMarker([gps.latitude,gps.longitude],{radius:7,weight:3,color:'#fff',fillColor:'#1280ff',fillOpacity:1}).addTo(m)
  L.control.scale({imperial:true,metric:false}).addTo(m)
  L.control.zoom({position:'topright'}).addTo(m)
  const observer=new ResizeObserver(()=>m.invalidateSize({pan:false}));observer.observe(host.current)
  window.focusBank=focus
  return ()=>{observer.disconnect();m.remove();window.focusBank=null}
 },[])
 useEffect(()=>{
  const update=()=>ids.forEach(i=>markers.current[i]?.getElement()?.classList.toggle('chosen',i===selected))
  update();map.current.on('moveend zoomend layeradd',update)
  return ()=>map.current?.off('moveend zoomend layeradd',update)
 },[selected])
 useEffect(()=>{
  let done=false,success=0
  const m=map.current
  lastLayer=layer;error(false)
  const tiles=L.tileLayer(source[layer],{maxNativeZoom:[16,14,16,19][layer],maxZoom:19,attribution:credit[layer],keepBuffer:1})
  const timeout=setTimeout(()=>{if(!done&&!success)error(true)},9500)
  tiles.on('tileload',()=>{success++;error(false)}).on('tileerror',()=>{if(!success)error(true)}).addTo(m)
  return ()=>{done=true;clearTimeout(timeout);tiles.remove();tiles.off()}
 },[layer,reload])
 return <MotionConfig reducedMotion="user"><section className="chart">
  <div className="atlasTools"><div id="layers">{skins.map((label,i)=><button key={label} aria-pressed={layer===i} className={layer===i?'on':''} onClick={()=>skin(i)}>{label}</button>)}</div><button className="tools" onClick={()=>window.openFishingInsights()}>Shore insights</button><button className="tools" onClick={()=>spotTools()}>Filters</button></div>
  <div className="seaMap"><div ref={host} className="seaCanvas" aria-label="Fishing access near Boca Raton"/>
   {!target&&<Zone spot={spot} map={map}/>}<button className="fit" aria-label="Show all places" onClick={fit}>⤢</button>
   {failed&&<div className="fault">Imagery unavailable <button onClick={()=>skin(layer===3?0:3)}>Switch layer</button><button onClick={()=>retry(reload+1)}>Retry</button></div>}
  </div>
  {target?<HabitatPanel key={selected} map={map} owner={selected} target={target} select={select} close={()=>{select(null);focus(selected)}}/>:<motion.div className="bank"  key={selected} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
   <button className="bankName" onClick={expandBank}><span><small>{spot.water} · {pinName(selected)}</small><strong>{spot.name}</strong><em>{spot.target} {gps?' · '+distance(selected).toFixed(1)+' mi':''}</em></span><b>↗</b></button>
   {habitat.some(h=>h[0]===selected)&&<button className="findHabitat" onClick={()=>{
    const points=habitat.find(h=>h[0]===selected)[2],dist=p=>map.current.distance(point(selected),p)
    showTarget(selected,points.reduce((a,b)=>dist(a)<=dist(b)?a:b))
   }}>◎ Show FWC fish attractors</button>}
   <LightWindow spot={spot}/>
   <div className="bankBar"><button onClick={()=>focus(selected)}>Zoom in</button><button onClick={()=>spotList()}>All {ids.length}</button><button onClick={()=>pop('<h2>'+esc(spot.name)+'</h2>'+rigFigure(spotRigs[selected],true)+'<p>'+esc(spot.rig)+'</p><details><summary>What else works</summary>'+esc(spot.fallback)+'</details>'+btn('Browse other setups','tripKit()','link'))}>Gear</button><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(spot.name+' Florida')}>Directions</a></div>
  </motion.div>}
 </section></MotionConfig>
}
window.leaveChart=()=>{root?.unmount();root=null}
window.coastMap=(ids,initial)=>{
 main.innerHTML='<div class="split atlas"><div id="chartHost"></div><div id="plan"></div></div>'
 root=createRoot(document.getElementById('chartHost'))
 root.render(<Chart ids={ids} initial={initial}/>)
 plan()
}
