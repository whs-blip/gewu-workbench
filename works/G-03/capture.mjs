import {measure} from './mechanics.mjs';
import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {serve} from './serve.mjs';

const {values:opt}=parseArgs({options:{backend:{type:'string',default:'webgl'},report:{type:'string'}}});
const {backend}=opt;
assert(['webgl','webgpu'].includes(backend),'--backend 仅支持 webgl 或 webgpu');
const local=file=>fileURLToPath(new URL(file,import.meta.url));
const digest=buf=>createHash('sha256').update(buf).digest('hex');
const timeout=300000,viewport={width:3840,height:2160};
const sw=process.env.SWIFTSHADER==='1'||/\/browser\/chromium$/.test(process.env.CHROME_PATH??'');
const args=['--disable-dev-shm-usage'];
if(sw)args.push('--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader',
  '--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface');

async function bounded(task,label){
  let id;
  try{
    return await Promise.race([task,new Promise((_,reject)=>{
      id=setTimeout(()=>reject(Error(label+' 超出 300 秒')),timeout);
    })]);
  }finally{clearTimeout(id)}
}

async function previewPNG(file){
  const response=await fetch(file,{cache:'no-store'});
  if(!response.ok)throw Error('无法读取截图 '+file);
  const src=await createImageBitmap(await response.blob());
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

async function shot(page,mode,first){
  const meta=await bounded(page.evaluate(async mode=>{
    const v=await window.chapter.capture(mode,900);
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return v;
  },mode),mode+' 视口');
  assert.equal(meta.backend,backend);
  assert.equal(meta.mode,mode);
  assert.equal(meta.tick,900);
  assert.equal(meta.width,viewport.width);
  assert.equal(meta.height,viewport.height);
  assert(meta.drawCalls>0&&meta.triangles>0,'画面缺少绘制记录');
  if(first){
    assert.deepEqual(meta.eye,first.eye,'三态机位不同');
    assert.deepEqual(meta.target,first.target,'三态焦点不同');
  }
  const file='evidence/'+mode+'.png',preview='assets/previews/'+mode+'.webp';
  const png=await page.screenshot({type:'png',path:local(file),scale:'device',timeout});
  assert.equal(png.readUInt32BE(16),viewport.width);
  assert.equal(png.readUInt32BE(20),viewport.height);
  const webp=Buffer.from(await bounded(page.evaluate(previewPNG,file),mode+' 预览'),'base64');
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  writeFileSync(local(preview),webp);
  return {...meta,file,preview,sha256:digest(png),previewSha256:digest(webp),bytes:png.length,previewBytes:webp.length};
}

mkdirSync(local('assets/previews'),{recursive:true});
mkdirSync(local('evidence'),{recursive:true});
const report={backend,environment:{...viewport,deviceScaleFactor:1,swiftShaderRequested:sw},frames:[],errors:[],warnings:[]};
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
  await page.waitForFunction(()=>window.bootError||window.chapter,null,{timeout});
  const bootError=await page.evaluate(()=>window.bootError?String(window.bootError.stack||window.bootError):'');
  if(bootError)throw Error(bootError);
  ready=true;
  for(const mode of ['game','dissolve','xray']){
    const frame=await shot(page,mode,report.frames[0]);
    report.frames.push(frame);
    console.log(frame.file,frame.bytes,'bytes',frame.drawCalls,'calls',frame.triangles,'triangles');
  }
  report.audit=await page.evaluate(measure);
  const a=report.audit;
  assert(a.minimumClearance>=.001999 && a.seatError<1e-6 && a.mechanicalError<1e-6);
  assert(a.headMotion>0 && a.headError===0 && a.replayError===0);
  assert(a.unlock<a.firstMotion && a.firstMotion<a.firstOpen && a.firstOpen<a.fullyOpen);
  assert(report.frames.every(f=>f.drawCalls<=140 && f.pmrem && f.asset.includes("Draco")));
  assert.equal(new Set(report.frames.map(f=>f.sha256)).size,3,'三态存在重复截图');
}catch(e){report.errors.push(e.stack||String(e))}
finally{
  if(ready){
    try{report.release=await bounded(page.evaluate(()=>window.chapter.dispose()),'工作台销毁')}
    catch(e){report.errors.push(e.stack||String(e))}
  }
  await browser?.close();
  server.close();
  const data=JSON.stringify(report,null,2)+'\n';
  if(opt.report)writeFileSync(opt.report,data);
  else process.stdout.write(data);
}
assert.deepEqual(report.errors,[],report.errors.join('\n'));
