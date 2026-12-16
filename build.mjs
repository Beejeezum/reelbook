import {copyFileSync,mkdirSync,readdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for (const name of readdirSync('.')) {
  if (/^[a-z0-9-]+\.(js|html|webmanifest|png|svg|css)$/.test(name)||name==='_headers') copyFileSync(name,'dist/'+name)
}
import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
await build({entryPoints:['coast.jsx'],bundle:true,mainFields:["main","module"],outfile:'dist/coast.js',minify:true,loader:{'.png':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
mkdirSync('functions-generated',{recursive:true})
copyFileSync('identify.mjs','functions-generated/identify.mjs')
writeFileSync('dist/index.html',readFileSync('index.html','utf8').replace('</html>','<link rel="stylesheet" href="/coast.css"><script src="/coast.js"></script></html>'))
