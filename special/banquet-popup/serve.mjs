import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
const port=Number(process.argv[2])||4184
const types={".pdf":"application/pdf",".woff2":"font/woff2",'.md':'text/plain; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm','.csv':'text/csv; charset=utf-8','.zip':'application/zip'}
http.createServer((req,res)=>{
 try{
 let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 if(url==='/'){res.writeHead(302,{Location:'/special/banquet-popup/'});return res.end()}
 if(url==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(url.endsWith('/'))url+='index.html'
 let f=fs.realpathSync(path.join(root,url))
 if(!['special/banquet-popup','labs/paper-fold'].some(d=>f.startsWith(path.join(root,d) + path.sep))||!fs.statSync(f).isFile())throw Error()
 res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream')
 fs.createReadStream(f).pipe(res)
 }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('一拉就开席 · http://127.0.0.1:'+port+'/special/banquet-popup/'))
