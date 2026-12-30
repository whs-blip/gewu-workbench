import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,extname,sep} from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url))
const mime={'.mp4':'video/mp4','.mp3':'audio/mpeg','.woff':'font/woff','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.png':'image/png','.ttf':'font/ttf','.json':'application/json','.md':'text/plain'}
export function serve(port=4173){let server=createServer(async(req,res)=>{try{
let p=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)
if(p==='/'||p==='/special/steady-tray'||p==='/labs/tray-inertia'){res.writeHead(302,{Location:p==='/'?'/special/steady-tray/':p+'/'});return res.end()}
if(p.endsWith('/'))p+='index.html'
let f=resolve(root,'.'+p)
if(!['special/steady-tray/','labs/tray-inertia/'].some(t=>f.startsWith(resolve(root,t)+sep)))throw Error()
let b=await readFile(f);res.writeHead(200,{'Content-Type':(mime[extname(f)]||'application/octet-stream')+'; charset=utf-8','Content-Length':b.length});res.end(b)
}catch{res.writeHead(404);res.end()}})
return new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',()=>ok(server)))}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {const s=await serve(Number(process.argv[2]||4173));console.log('http://127.0.0.1:'+s.address().port+'/special/steady-tray/')}
