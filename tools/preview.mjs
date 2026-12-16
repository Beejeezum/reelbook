// Loopback-only source preview. Uses installed Node; no build or dependencies.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
const root=resolve('.'),port=Number(process.env.REELBOOK_PREVIEW_PORT||4173)
createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname,name=path==='/'?'index.html':path.slice(1)
 if(!/^[a-z0-9-]+\.(html|js|css|png|svg|webmanifest)$/.test(name))throw Error('Not a public asset')
 res.setHeader('Content-Type',mime[extname(name)]);res.setHeader('Cache-Control','no-store');res.end(await readFile(resolve(root,name)))
}catch{res.writeHead(404);res.end('Not found')}}).listen(port,'127.0.0.1',()=>console.log(`Reelbook local source preview: http://127.0.0.1:${port}/\nShore pilot: http://127.0.0.1:${port}/#insights\nSource preview uses the native map fallback. Run npm run build for the bundled React/Leaflet map.`))
