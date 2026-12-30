import http from 'node:http';
import {createReadStream} from 'node:fs';
import {realpath,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import path from 'node:path';

const base=await realpath(fileURLToPath(new URL('.',import.meta.url)));
const mime={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',md:'text/plain',txt:'text/plain',csv:'text/csv',ino:'text/plain',pdf:'application/pdf',zip:'application/zip',svg:'image/svg+xml',wasm:'application/wasm',glb:'model/gltf-binary',bin:'application/octet-stream',hdr:'application/octet-stream',webp:'image/webp',png:'image/png',jpg:'image/jpeg',mp3:'audio/mpeg',wav:'audio/wav',mp4:'video/mp4',webm:'video/webm',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',ico:'image/x-icon'};
function inside(p){
  const r=path.relative(base,p);
  return !path.isAbsolute(r)&&!r.split(path.sep).some(n=>n.startsWith('.')||n==='node_modules'||n.includes(':'));
}
export async function start(port=0){
  const server=http.createServer(async(req,res)=>{
    const abort=(status)=>{res.writeHead(status);res.end()};
    if(!['GET','HEAD'].includes(req.method))return abort(405);
    if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host??''))return abort(403);
    try{
      const raw=decodeURIComponent(req.url.split('?')[0]);
      if(!raw.startsWith('/')||raw.includes('\\')||raw.split('/').includes('..'))return abort(403);
      const target=raw==='/'?'/live.html':raw==='/favicon.ico'?'/mark.svg':raw.endsWith('/')?raw+'index.html':raw;
      const p=path.resolve(base,'.'+target);
      if(!inside(p))return abort(403);
      const f=await realpath(p);
      if(!inside(f))return abort(403);
      const st=await stat(f);if(!st.isFile())return abort(404);
      const ext=path.extname(f).slice(1).toLowerCase();
      const baseHeaders={'Content-Type':(mime[ext]||'application/octet-stream')+(['html','css','js','json','md','txt','csv','mjs'].includes(ext)?'; charset=utf-8':''),'Accept-Ranges':'bytes','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; object-src 'none'; frame-ancestors 'self'; base-uri 'none'"};
      const range=req.headers.range;
      if(range&&/^bytes=\d*-\d*$/.test(range)&&st.size>0){
        const [a,b]=range.slice(6).split('-');
        const start=a===''?Math.max(0,st.size-Number(b)):Number(a);
        const end=b===''?st.size-1:Math.min(st.size-1,Number(b));
        if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||start<0||start>=st.size){
          res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end();
        }
        res.writeHead(206,{...baseHeaders,'Content-Range':`bytes ${start}-${end}/${st.size}`,'Content-Length':end-start+1});
        if(req.method==='HEAD')res.end();else createReadStream(f,{start,end}).on('error',()=>res.destroy()).pipe(res);
      }else{
        res.writeHead(200,{...baseHeaders,'Content-Length':st.size});
        if(req.method==='HEAD')res.end();else createReadStream(f).on('error',()=>res.destroy()).pipe(res);
      }
    }catch{abort(404)}
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  return {server,url:'http://127.0.0.1:'+server.address().port};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const port=Number(process.env.PORT??4173);
  const {url}=await start(port).catch(e=>{if(e.code==='EADDRINUSE')return start(0);throw e});
  console.log('听瓷工作台  '+url+'/live.html\n课程门户    '+url+'/portal/\n按 Ctrl+C 停止本机只读服务。');
  if(process.argv.includes('--open')){
    const app=process.platform==='win32'?['rundll32','url.dll,FileProtocolHandler']:process.platform==='darwin'?['open']:['xdg-open'];
    spawn(app[0],[...app.slice(1),url+'/portal/'],{stdio:'ignore'}).on('error',()=>console.log('请复制上面的网址到浏览器。')).unref();
  }
}
