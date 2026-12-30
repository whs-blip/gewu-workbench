import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const types={pdf:'application/pdf',ply:'application/octet-stream',jpg:'image/jpeg',md:'text/plain',txt:'text/plain',html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',mp4:'video/mp4',woff:'font/woff',woff2:'font/woff2'}
export function start(port=4173){
return createServer(async(req,res)=>{
 try {
 let p=decodeURIComponent(req.url.split('?')[0])
 if(p=='/'){res.writeHead(302,{Location:'/special/hotel-1999/'});return res.end()}
 let f=resolve(root,'.'+p)
 if(!['special/hotel-1999','labs/impasto-hotel'].some(d=>(f+sep).startsWith(resolve(root,d)+sep)))throw Error()
 if((await stat(f)).isDirectory()){if(!p.endsWith('/')){res.writeHead(302,{Location:p+'/'});return res.end()}f+='/index.html'}
 if(extname(f)==='.mp4'){
   const {createReadStream}=await import('node:fs')
   const size=(await stat(f)).size,part=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
   let start=0,end=size-1
   if(part){
     if(part[1]){start=Number(part[1]);if(part[2])end=Math.min(end,Number(part[2]))}
     else if(part[2]) start=Math.max(0,size-Number(part[2]))
     if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
     res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
   }
   res.writeHead(part?206:200,{'Accept-Ranges':'bytes','Content-Type':'video/mp4','Content-Length':end-start+1})
   if(req.method==='HEAD')return res.end()
   const file=createReadStream(f,{start,end})
   res.on('close',()=>file.destroy());file.on('error',()=>res.destroy());file.pipe(res);return
  }
  const b=await readFile(f)
 res.writeHead(200,{'Content-Type':(types[extname(f).slice(1)]||'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-cache'});res.end(b)
 }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1')}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){start(Number(process.argv[2]||4173));console.log('Hôtel · 127.0.0.1:'+(process.argv[2]||4173))}
