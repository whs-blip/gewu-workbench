import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,extname,sep} from 'node:path'
const base = fileURLToPath(new URL('../../',import.meta.url))
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}
export async function serve(port=0){
 const dirs=await Promise.all(['special/blueprint-brief','labs/action-to-hardware'].map(d=>realpath(resolve(base,d))))
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost')
   if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
   let path=decodeURIComponent(url.pathname)
   // This server only mounts the archived prototypes, without the exhibition portal.
   if(path==='/portal/yanshou/exhibit.js')return res.writeHead(204,{'Content-Type':types['.js']}).end()
   if(path==='/')return res.writeHead(302,{location:'/special/blueprint-brief/'}).end()
   if(path.endsWith('/'))path+='index.html'
   const file=await realpath(resolve(base,'.'+path))
   if(!dirs.some(d=>file.startsWith(d+sep)))throw Error('outside')
   const data=await readFile(file)
   res.writeHead(200,{'Content-Type':types[extname(file)]||'text/plain; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'; object-src 'none'; base-uri 'none'"})
   res.end(req.method==='HEAD'?undefined:data)
  }catch{res.writeHead(404).end('404')}
 })
 await new Promise((yes,no)=>server.once('error',no).listen(port,'127.0.0.1',yes))
 return {server,origin:'http://127.0.0.1:'+server.address().port}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 let {origin}=await serve(Number(process.argv[2]||process.env.PORT||2013))
 console.log('格物工坊　'+origin+'/special/blueprint-brief/')
}
