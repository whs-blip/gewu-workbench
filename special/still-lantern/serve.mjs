import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,extname,sep} from 'node:path'
const base=fileURLToPath(new URL('../../',import.meta.url))
const roots=['special/still-lantern','labs/time-cone'].map(s=>resolve(base,s)+sep)
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.md':'text/plain','.txt':'text/plain'}
const port=Number(process.argv[2]||8371)
createServer(async(req,res)=>{
 try{
  let path=decodeURIComponent(req.url.split('?')[0])
  if(path==='/'||roots.some(r=>'/'+r.slice(base.length,-1)===path)){
   res.writeHead(302,{Location:(path==='/'?'/special/still-lantern/':path+'/')+req.url.slice(req.url.split('?')[0].length)});res.end();return
  }
  if(path.endsWith('/')) path+='index.html'
  const f=await realpath(resolve(base,'.'+path))
  if(!roots.some(r=>f.startsWith(r)))throw Error()
  const data=await readFile(f)
  const type=mime[extname(f)]||'application/octet-stream'
  res.writeHead(200,{'Content-Type':type+(type.startsWith('text')?'; charset=utf-8':''),
    'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'",
    'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'})
  res.end(data)
 }catch{res.writeHead(404);res.end('404')}
}).listen(port,'127.0.0.1',()=>console.log('刹那风灯  '+['http:','','127.0.0.1:'+port,''].join('/')))
