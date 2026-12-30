import {dirname} from 'node:path';
import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {serve} from './serve.mjs';
import {crc32} from 'node:zlib'
import {marks} from './src/score.js'
function annotate(png,tags){
  const data=Buffer.from('AIGC\x00\x00\x00\x00\x00'+JSON.stringify(tags))
  const chunk=Buffer.alloc(12+data.length)
  chunk.writeUInt32BE(data.length);chunk.write('iTXt',4);data.copy(chunk,8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4,-4)),chunk.length-4)
  return Buffer.concat([png.subarray(0,33),chunk,png.subarray(33)])
}

const {values:opt}=parseArgs({options:{backend:{type:'string',default:'webgl'},report:{type:'string'},details:{type:'boolean',default:false}}});
const {backend,details}=opt;
const shots=details?['slit','panel','joint','base','aisle','stress']:['game','dissolve','xray'];
assert(['webgl','webgpu'].includes(backend),'--backend 仅支持 webgl 或 webgpu');
const local=file=>fileURLToPath(new URL(file,import.meta.url));
const digest=buf=>createHash('sha256').update(buf).digest('hex');
const timeout=480000,viewport=details?{width:1600,height:900}:{width:3840,height:2160};
const sw=process.env.SWIFTSHADER==='1'||/\/browser\/chromium$/.test(process.env.CHROME_PATH??'');
const args=['--disable-dev-shm-usage'];
if(sw)args.push('--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader',
  '--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface');

async function bounded(task,label){
  let id;
  try{
    return await Promise.race([task,new Promise((_,reject)=>{
      id=setTimeout(()=>reject(Error(label+' 超出 480 秒')),timeout);
    })]);
  }finally{clearTimeout(id)}
}

async function previewPNG(file){
  const bytes=Uint8Array.from(atob(file),c=>c.charCodeAt(0));
  const src=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
  const canvas=document.createElement('canvas');
  canvas.width=1600;canvas.height=900;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(src,0,0,canvas.width,canvas.height);
  src.close();
  const url=canvas.toDataURL('image/webp',.94);
  if(!url.startsWith('data:image/webp;base64,'))throw Error('当前浏览器没有 WebP 编码器');
  return url.split(',')[1];
}

async function shot(page,key,first){
  const mode=details?'game':key,pose=details?key:'wide';
  const meta=await bounded(page.evaluate(async ({mode,pose})=>{
    const v=await window.desk.capture(mode,360,pose);
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return v;
  },{mode,pose}),key+' 视口');
  assert.equal(meta.backend,backend);
  assert.equal(meta.mode,mode);
  assert.equal(meta.tick,360);
  assert.equal(meta.width,viewport.width);
  assert.equal(meta.height,viewport.height);
  assert(meta.drawCalls>0&&meta.triangles>0,'画面缺少绘制记录');
  if(!details&&first){
    assert.deepEqual(meta.eye,first.eye,'三态机位不同');
    assert.deepEqual(meta.target,first.target,'三态焦点不同');
  }
  const file=details?'assets/details/'+pose+'.webp':'evidence/'+mode+'.png';
  const tags=marks('M04-'+key+'-'+meta.hash.slice(0,20))
  const png=annotate(await page.screenshot({type:'png',scale:'device',timeout}),tags)
  assert.equal(png.readUInt32BE(16),viewport.width);
  assert.equal(png.readUInt32BE(20),viewport.height);
  const webp=Buffer.from(await bounded(page.evaluate(previewPNG,png.toString('base64')),key+' 预览'),'base64');
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  if(details){
    writeFileSync(local(file),webp);
    return {...meta,pose,file,sha256:digest(webp),bytes:webp.length};
  }
  const preview='assets/previews/'+mode+'.webp';
  writeFileSync(local(file),png);
  writeFileSync(local(preview),webp);
  return {...meta,AIGC:tags,pose,file,preview,sha256:digest(png),previewSha256:digest(webp),bytes:png.length,previewBytes:webp.length};
}

for(const dir of details?['assets/details']:['assets/previews','evidence'])mkdirSync(local(dir),{recursive:true});
const report={backend,details,environment:{...viewport,deviceScaleFactor:1,swiftShaderRequested:sw},frames:[],errors:[],warnings:[]};
const {server,url}=await serve();
let browser,page,ready=false;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args,timeout});
  report.environment.chromium=browser.version();
  page=await browser.newPage({viewport,deviceScaleFactor:1});
  page.setDefaultTimeout(timeout);
  page.setDefaultNavigationTimeout(timeout);
  page.on('pageerror',e=>report.errors.push(e.stack||String(e)));
  page.on('console',m=>{
    if(m.type()==='error')report.errors.push(m.text());
    if(m.type()==='warning'&&!report.warnings.includes(m.text()))report.warnings.push(m.text());
  });
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())});
  page.on('request',r=>{
    if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.errors.push(r.url());
  });
  await page.goto(url+'live.html?manual=1&pure=1&defer=1&backend='+backend);
  await page.waitForFunction(()=>!!window.bootError||window.__READY__===true,null,{timeout});
  const bootError=await page.evaluate(()=>window.bootError?String(window.bootError.stack||window.bootError):'');
  if(bootError)throw Error(bootError);
  ready=true;
  for(const mode of shots){
    const frame=await shot(page,mode,report.frames[0]);
    report.frames.push(frame);
    console.log(frame.file,frame.bytes,'bytes',frame.drawCalls,'calls',frame.triangles,'triangles');
  }
  assert(report.frames.every(f=>f.pmrem&&f.visibleTriangles>0),'缺少柔光箱或可见模型');
  assert.equal(new Set(report.frames.map(f=>f.sha256)).size,shots.length,'存在重复截图');
}catch(e){report.errors.push(e.stack||String(e))}
finally{
  if(ready){
    try{report.release=await bounded(page.evaluate(()=>window.desk.dispose()),'工作台销毁')}
    catch(e){report.errors.push(e.stack||String(e))}
  }
  await browser?.close();
  server.close();
  const data=JSON.stringify(report,null,2)+'\n';
  if(opt.report){mkdirSync(dirname(opt.report),{recursive:true});writeFileSync(opt.report,data)}
  else process.stdout.write(data);
}
assert.deepEqual(report.errors,[],report.errors.join('\n'));
