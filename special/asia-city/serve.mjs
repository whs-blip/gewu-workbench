// Local-only preview. Only serve public-facing files from this package.
import http from 'node:http'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const port=Number(process.argv[2]||4173)
const movie='/film/ASIA-CITY_R2.2_35s.mp4'
const paths=['/index.html','/original/Asia-City.html',movie]
const server=http.createServer((request,response)=>{
 function fail(status){response.writeHead(status);response.end()}
 if(!['HEAD','GET'].includes(request.method))return fail(405)
 let p=request.url.split('?')[0]
 if(p==='/')p='/index.html'
 if(!paths.includes(p))return fail(404)
 const f=fileURLToPath(new URL('.'+p,import.meta.url))
 if(!fs.existsSync(f))return fail(404)
 const total=fs.statSync(f).size
 let start=0,end=total-1,range=request.headers.range
 const hdr={'Content-Type':p===movie?'video/mp4':'text/html; charset=utf-8','Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!m||(!m[1]&&!m[2]))return fail(416)
  start=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]))
  end=m[2]&&m[1]?Math.min(end,Number(m[2])):end
  if(!Number.isSafeInteger(start)||end<start){response.setHeader('Content-Range','bytes */'+total);return fail(416)}
  hdr['Content-Range']='bytes '+start+'-'+end+'/'+total
 }
 response.writeHead(range?206:200,{...hdr,'Content-Length':end-start+1})
 if(request.method==='HEAD')return response.end()
 const data=fs.createReadStream(f,{start,end})
 response.on('close',()=>data.destroy());data.on('error',()=>response.destroy());data.pipe(response)
})
server.listen(port,'127.0.0.1',()=>console.log('ASIA CITY   http://127.0.0.1:'+server.address().port+'/'))
