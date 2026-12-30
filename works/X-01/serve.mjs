import {createServer} from 'node:http'
import {readFile,realpath,stat} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,sep,extname} from 'node:path'
import {spawn} from 'node:child_process'
const here=fileURLToPath(new URL('.',import.meta.url)),root=resolve(here,'../..')
const types={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.glb':'model/gltf-binary','.wav':'audio/wav','.woff':'font/woff'}
export async function start(port=0){
 const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost')
 let p=decodeURIComponent(u.pathname)
 if(['/','/live.html','/works/X-01/'].includes(p)){res.writeHead(302,{Location:'/works/X-01/live.html'+u.search}).end();return}
 if(p==='/favicon.ico'){res.writeHead(204).end();return}
 if(p==='/mark.svg'&&!await stat(resolve(root,'mark.svg')).catch(()=>false))p='/works/X-01/mark.svg'
 if(p!='/mark.svg'&&!['/works/X-01/','/portal/','/vendor/'].some(x=>p.startsWith(x))||p.split('/').includes('..'))throw Error()
 let f=resolve(root,'.'+p)
 if(p.startsWith('/vendor/')&&!await stat(resolve(root,'vendor/three/three.module.js')).catch(()=>false))f=resolve(here,'runtime',p.slice(8))
 if(p==='/portal/index.html'&&!await stat(f).catch(()=>false)){res.writeHead(302,{Location:'/works/X-01/explainer.html'}).end();return}
 const real=await realpath(f)
 if(real!==resolve(root,'mark.svg')&&![resolve(here),resolve(root,'vendor'),resolve(root,'portal')].some(x=>real.startsWith(x+sep)))throw Error()
 let buf=await readFile(real)
 res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(buf)
 }catch{res.writeHead(404).end('Not found')}})
 await new Promise((ok,bad)=>server.once('error',bad).listen(port,'127.0.0.1',ok))
 return {server,url:'http://127.0.0.1:'+server.address().port+'/works/X-01/live.html'}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let {url}=await start(Number(process.env.PORT||process.argv.find(a=>/^\d+$/.test(a))||0));console.log(url)
 if(process.argv.includes('--open'))spawn(process.platform==='win32'?'explorer':process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore'}).on('error',()=>{})
}
