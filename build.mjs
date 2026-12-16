import {copyFileSync,mkdirSync,readdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for (const name of readdirSync('.')) {
  if (/^[a-z0-9-]+\.(js|html|webmanifest|png|svg|css)$/.test(name)||name==='_headers') copyFileSync(name,'dist/'+name)
}
