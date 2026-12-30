import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat,realpath} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {extname,resolve,sep} from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url))
export function serve(port=0){
 return new Promise((ok,bad)=>{
  const s=createServer(async(req,res)=>{
   try{
    const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(!/^\/(works\/G-03|shared|portal|vendor|schemas|docs)\//.test(p)&&!['/mark.svg','/book_truth.json','/live.html'].includes(p)||!['GET','HEAD'].includes(req.method))throw Error()
    const f=await realpath(resolve(root,'.'+p))
    if(!f.startsWith(root))throw Error()
    const info=await stat(f)
    if(!info.isFile())throw Error()
    res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=UTF-8','.mjs':'text/javascript','.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}[extname(f)]||'application/octet-stream','Content-Length':info.size,'Last-Modified':info.mtime.toUTCString(),'ETag':'"'+info.mtimeMs+'-'+info.size+'"','Cache-Control':'no-cache'})
    if(req.method==='HEAD')res.end()
    else createReadStream(f).pipe(res)
   }catch{res.writeHead(404);res.end()}
  })
  s.on('error',bad).listen(port,'127.0.0.1',()=>ok({server:s,url:'http://127.0.0.1:'+s.address().port+'/works/G-03/'}))
 })
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log((await serve(8097)).url+'live.html')
