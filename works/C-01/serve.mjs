import {createServer} from 'node:http'
import {readFile,stat,realpath} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,extname,sep} from 'node:path'
import {spawn} from 'node:child_process'
const here=fileURLToPath(new URL('.',import.meta.url)), root=resolve(here,'../..')
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.glb':'model/gltf-binary','.hdr':'application/octet-stream','.wasm':'application/wasm','.wav':'audio/wav','.svg':'image/svg+xml'}
export async function start(port=0){
 const server=createServer(async(req,res)=>{
 try{
 let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 if(['/','/live.html','/works/C-01/'].includes(p)){res.writeHead(302,{Location:'/works/C-01/live.html'+new URL(req.url,'http://localhost').search});res.end();return}
 if(p==='/mark.svg'&&!await stat(resolve(root,'mark.svg')).catch(()=>false))p='/works/C-01/mark.svg'
 if(p==='/favicon.ico'){res.writeHead(204).end();return}
 if(p!=='/mark.svg'&&!['/works/C-01/','/portal/','/vendor/'].some(x=>p.startsWith(x))||p.split('/').includes('..'))throw Error()
 let f=resolve(root,'.'+p)
 if(p.startsWith('/vendor/')&&!await stat(resolve(root,'vendor/three/three.module.js')).catch(()=>false))f=resolve(here,'runtime',p.slice(8))
 if(p==='/portal/index.html'&&!await stat(f).catch(()=>false)){res.writeHead(302,{Location:'/works/C-01/explainer.html'});res.end();return}
 let real=await realpath(f)
 if(real!==resolve(root,"mark.svg")&&![resolve(here),resolve(root,'vendor'),resolve(root,'portal')].some(x=>real.startsWith(x+sep)))throw Error()
 let buf=await readFile(real)
 res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(buf)
 }catch{res.writeHead(404).end('Not found')}
 })
 await new Promise((ok,bad)=>server.once('error',bad).listen(port,'127.0.0.1',ok))
 return {server,url:'http://127.0.0.1:'+server.address().port+'/works/C-01/live.html'}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let {url}=await start(Number(process.env.PORT||process.argv.find(a=>/^\d+$/.test(a))||0));console.log(url)
 if(process.argv.includes('--open'))spawn(process.platform==='win32'?'explorer':process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore'}).on('error',()=>{})
}
