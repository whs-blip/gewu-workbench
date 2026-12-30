import {createServer} from 'node:http'
import {stat,readFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url)),mime={js:'text/javascript',mjs:'text/javascript',html:'text/html',css:'text/css',webp:'image/webp',png:'image/png',mp4:'video/mp4',woff:'font/woff',woff2:'font/woff2',json:'application/json',md:'text/plain',txt:'text/plain'}
export async function start(port=4173){
 const s=createServer(async(req,res)=>{
 try{
 let a=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 if(a==='/'){res.writeHead(302,{Location:'/special/cat-express/'});return res.end()}
 if(a==='/favicon.ico'){res.writeHead(204);return res.end()}
 let f=resolve(root,'.'+a)
 if(!['special/cat-express/','labs/diorama-cinema/'].some(x=>(f+sep).startsWith(root+x)))throw Error()
 if((await stat(f)).isDirectory()){
 if(!a.endsWith('/')){res.writeHead(302,{Location:a+'/'});return res.end()}
 f=resolve(f,'index.html')}
 const body=await readFile(f),type=mime[extname(f).slice(1)]||'application/octet-stream'
 res.writeHead(200,{'Content-Type':type+(type.startsWith('text/')?'; charset=utf-8':''),'Content-Length':body.length});res.end(body)
 }catch{res.writeHead(404);res.end('Missing')}
 });return new Promise((r,j)=>s.once('error',j).listen(port,'127.0.0.1',()=>r(s)))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const s=await start(+process.argv[2]||4173);console.log('http://127.0.0.1:'+s.address().port+'/special/cat-express/')}
