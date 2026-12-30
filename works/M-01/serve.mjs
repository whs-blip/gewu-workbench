import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const dir=fileURLToPath(new URL('../../',import.meta.url))
export function serve(port=0){
 return new Promise((resolveServer,reject)=>{
  const server=createServer(async(req,res)=>{
   try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(!['GET','HEAD'].includes(req.method)||!/^\/(works\/M-01|vendor\/three|shared|portal)\//.test(path))throw Error()
    const file=await realpath(resolve(dir,'.'+path))
    if(!file.startsWith(dir))throw Error()
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html;charset=utf-8','.webp':'image/webp','.png':'image/png','.wasm':'application/wasm','.glb':'model/gltf-binary'}[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data)
   }catch{res.writeHead(404);res.end()}
  })
  server.on('error',reject).listen(port,'127.0.0.1',()=>resolveServer({server,url:'http://127.0.0.1:'+server.address().port+'/works/M-01/'}))
 })
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)console.log((await serve(8097)).url+'live.html')
