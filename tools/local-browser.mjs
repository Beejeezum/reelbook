// Uses the existing Chrome and Node installations. No packages or downloads.
import {createServer} from 'node:http'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {extname,resolve,sep,join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
export async function openBrowser({width=393,height=852,dpr=2,reduced=false,rootDir='.'}={}){
 const root=resolve(rootDir),profile=await mkdtemp(join(tmpdir(),'reelbook-browser-'))
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
 const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname.replace(/\/$/,'/index.html')));if(!path.startsWith(root+sep))throw Error();res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path))}catch{res.writeHead(404);res.end()}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const chrome=spawn(process.env.REELBOOK_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless',...(process.env.CI&&process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),'--no-first-run','--no-default-browser-check','--disable-background-networking','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']})
 let chromeError='';chrome.stderr.on('data',chunk=>{chromeError=(chromeError+chunk).slice(-3000)});
 let socket
 try{
  let port
  for(let i=0;i<250;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}catch{await new Promise(r=>setTimeout(r,100))}}
  if(!port)throw Error('Existing Chrome did not start: '+chromeError)
  const target=await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json()
  socket=new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j})
  let id=0;const pending=new Map(),errors=[]
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const q=pending.get(m.id);if(q){pending.delete(m.id);m.error?q.reject(Error(JSON.stringify(m.error))):q.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)}
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket.send(JSON.stringify({id:n,method,params}))})
  await send('Runtime.enable');await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:width<720})
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]})
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`})
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
  const until=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100))}throw Error('Timed out: '+expression)}
  await until("document.readyState==='complete' && typeof go==='function' && plate.naturalWidth>0")
  return {send,evaluate,until,errors,async screenshot(path){const {data}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});const {writeFile}=await import('node:fs/promises');await writeFile(path,Buffer.from(data,'base64'))},async close(){socket.close();chrome.kill();await new Promise(r=>chrome.once('exit',r));await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150})}}
 }catch(e){socket?.close();chrome.kill();server.close();await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:150});throw e}
}
