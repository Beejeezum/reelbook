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
function Chart({ids,initial}){
 const host=useRef(),map=useRef(),markers=useRef({}),[selected,pick]=useState(initial),[layer,skin]=useState(lastLayer),[failed,error]=useState(false),[reload,retry]=useState(0)
 const spot=spots[selected],point=i=>[spots[i].lat,spots[i].lng]
 function focus(i){map.current?.flyTo(point(i),16,{duration:.6,animate:!matchMedia('(prefers-reduced-motion: reduce)').matches})}
 function fit(){map.current.fitBounds(ids.map(point),{padding:[44,52],maxZoom:15,animate:false})}
 function choose(i){active=i;pick(i);plan()}
 useEffect(()=>{
  const m=map.current=L.map(host.current,{zoomControl:false,minZoom:8,maxZoom:19,attributionControl:true})
  m.attributionControl.setPrefix(false)
  const group=L.markerClusterGroup({maxClusterRadius:38,showCoverageOnHover:false,disableClusteringAtZoom:16,iconCreateFunction:c=>L.divIcon({className:'school',html:'<b>'+c.getChildCount()+'</b>',iconSize:[44,44]})})
  ids.forEach(i=>{
    const marker=L.marker(point(i),{title:spots[i].name,alt:spots[i].name,icon:L.divIcon({className:'buoy',html:'<b>'+(i+1)+'</b>',iconSize:[44,44]})})
    markers.current[i]=marker
    marker.on('click',()=>{choose(i);m.panTo(point(i))})
    group.addLayer(marker)
  })
  m.addLayer(group);fit()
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
  <div className="atlasTools"><div id="layers">{skins.map((label,i)=><button key={label} aria-pressed={layer===i} className={layer===i?'on':''} onClick={()=>skin(i)}>{label}</button>)}</div><button className="tools" onClick={()=>spotTools()}>Filters</button></div>
  <div className="seaMap"><div ref={host} className="seaCanvas" aria-label="Fishing access near Boca Raton"/>
   <button className="fit" aria-label="Show all places" onClick={fit}>⤢</button>
   {failed&&<div className="fault">Imagery unavailable <button onClick={()=>skin(layer===3?0:3)}>Switch layer</button><button onClick={()=>retry(reload+1)}>Retry</button></div>}
  </div>
  <motion.div className="bank" key={selected} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
   <button className="bankName" onClick={expandBank}><span><small>№ {String(selected+1).padStart(2,'0')} · {spot.water} · Approx. park pin</small><strong>{spot.name}</strong><em>{spot.target} {gps?' · '+distance(selected).toFixed(1)+' mi':''}</em></span><b>↗</b></button>
   <div className="bankBar"><button onClick={()=>focus(selected)}>Zoom in</button><button onClick={()=>spotList()}>All {ids.length}</button><button onClick={()=>tripKit()}>Gear</button><a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(spot.name+' Florida')}>Directions</a></div>
  </motion.div>
 </section></MotionConfig>
}
window.leaveChart=()=>{root?.unmount();root=null}
window.coastMap=(ids,initial)=>{
 main.innerHTML='<div class="split atlas"><div id="chartHost"></div><div id="plan"></div></div>'
 root=createRoot(document.getElementById('chartHost'))
 root.render(<Chart ids={ids} initial={initial}/>)
 plan()
}
