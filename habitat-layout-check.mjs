// Dependency-free browser regression for the Leaflet SVG sizing conflict.
// Uses an existing Chrome installation; never downloads a browser or packages.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'

const chrome=process.env.REELBOOK_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const css=readFileSync('index.html','utf8').match(/<style>([\s\S]*?)<\/style>/)[1]
const styles=css+'\n'+readFileSync('extra.css','utf8')+'\n'+readFileSync('coast.css','utf8')
const fixed='svg:not(:where(.leaflet-overlay-pane > svg)){width:20px;height:20px;flex:none}'
assert.ok(styles.includes(fixed),'Expected the scoped icon sizing rule')
const temp=mkdtempSync(join(tmpdir(),'reelbook-habitat-'))
function measure(style,viewport){
 // Leaflet sizes this root using width/height attributes. Its overlay pane is
 // positioned over the map. No tiles, geolocation, API calls or user data.
 const [width,height]=viewport
 const html=`<!doctype html><meta charset="utf-8"><style>${style}
 .leaflet-container{position:relative;width:${width}px;height:${height}px;overflow:hidden}
 .leaflet-overlay-pane,.leaflet-overlay-pane>svg{position:absolute;left:0;top:0}
 </style><button><svg id="icon" viewBox="0 0 24 24"></svg></button>
 <div class="rigScene"><svg id="rig" viewBox="0 0 106 120"></svg></div>
 <div class="leaflet-container"><div class="leaflet-overlay-pane">
 <svg class="leaflet-zoom-animated" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
 <g><path d="M40 50 L${width-40} ${height-50}" stroke="#042733" stroke-width="5" opacity=".7" fill="none"/>
 <path d="M40 50 L${width-40} ${height-50}" stroke="#ffdc8f" stroke-width="3" stroke-dasharray="5 7" fill="none"/>
 <circle cx="${width-40}" cy="${height-50}" r="17" stroke="#ffdc8f" fill="none"/></g></svg>
 </div></div><pre id="result"></pre><script>
 const rect=e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height}};
 document.querySelector('#result').textContent=JSON.stringify({
 overlay:rect(document.querySelector('.leaflet-overlay-pane>svg')),
 icon:rect(document.querySelector('#icon')),
 rig:rect(document.querySelector('#rig')),
 paths:[...document.querySelectorAll('path')].map(rect),
 ring:rect(document.querySelector('circle'))
 });</script>`
 const file=join(temp,'fixture.html')
 writeFileSync(file,html)
 const dom=execFileSync(chrome,['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--no-default-browser-check',`--user-data-dir=${join(temp,'profile')}`,'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:20000})
 return JSON.parse(dom.match(/<pre id="result">(.*?)<\/pre>/s)[1])
}
try{
 for(const viewport of [[360,480],[1000,600]]){
  const before=measure(styles.replace(fixed,'svg{width:20px;height:20px;flex:none}'),viewport)
  assert.deepEqual(before.overlay,{width:20,height:20},'Must reproduce the original clipped overlay')
  const after=measure(styles,viewport)
  assert.deepEqual(after.overlay,{width:viewport[0],height:viewport[1]})
  assert.deepEqual(after.icon,{width:20,height:20},'UI icons retain their size')
  assert.equal(after.rig.width,106,'Specific UI icon sizes keep their original precedence')
  for(const path of after.paths){
   assert.equal(path.width,viewport[0]-80)
   assert.equal(path.height,viewport[1]-100)
  }
  assert.equal(after.ring.width,34)
  console.log(`PASS ${viewport.join('×')}: reproduced 20×20 bug; fixed overlay, both line strokes, target ring and icon sizing`)
 }
}finally{rmSync(temp,{recursive:true,force:true})}
