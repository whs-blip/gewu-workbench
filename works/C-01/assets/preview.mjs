import fs from 'node:fs'
import {createHash} from 'node:crypto'
const p=new URL('./',import.meta.url),data=JSON.parse(fs.readFileSync(new URL('asset-manifest.json',p)))
data.files={}
for(let name of fs.readdirSync(p).filter(n=>/\.(webp|glb|blend|wav|bin|hdr|png)$/.test(n)).concat(['game','dissolve','xray','world','duck','lamp','silk','opera','bowl'].map(n=>'previews/'+n+'.webp'))){
 const url=new URL(name,p)
 if(fs.existsSync(url)){let b=fs.readFileSync(url);data.files[name]={size:b.length,sha256:createHash('sha256').update(b).digest('hex')}}
}
fs.writeFileSync(new URL('asset-manifest.json',p),JSON.stringify(data,null,2))
