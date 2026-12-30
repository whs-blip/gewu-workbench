import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {serve} from './serve.mjs';
import {unit} from './unit.mjs';

const {values:opt}=parseArgs({options:{
  unit:{type:'boolean'},backend:{type:'string'},cycles:{type:'string'},report:{type:'string'}
}});
const cycles=Number(opt.cycles??10);
assert(Number.isSafeInteger(cycles)&&cycles>0,'--cycles 需要正整数');
if(opt.backend)assert(['webgl','webgpu'].includes(opt.backend),'--backend 仅支持 webgl 或 webgpu');
const viewport={width:320,height:180};
const sw=process.env.SWIFTSHADER==='1'||/\/browser\/chromium$/.test(process.env.CHROME_PATH??'');
const args=['--disable-dev-shm-usage'];
if(sw)args.push('--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--use-angle=swiftshader',
  '--use-gl=angle','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface');

// Read the frame actually rendered by live.html before releasing that exact mount.
async function cycle(index){
  const a=window.shell;
  if(!window.__READY__||!a?.hosted)throw Error('未挂载公共底座');
  const {books,pmrem,visibleTriangles}=a.stage.inspect();
  const {calls,tri}=a.getStats();
  const frame={cycle:index+1,renderer:a.back,tick:a.model.s.tick,width:a.canvas.width,height:a.canvas.height,
    drawCalls:calls,triangles:tri,visibleTriangles,books,pmrem};
  if(!index)frame.audit=a.stage.audit();
  const release=await window.remount();
  if(!window.__READY__||window.shell===a)throw Error(document.querySelector('#wait')?.textContent||'重挂失败');
  return {...frame,...release,remaining:release.released.remaining,objects:release.released.objects};
}

async function remount(browser,url,backend){
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  const report={backend,chromium:browser.version(),swiftShaderRequested:sw,rows:[],errors:[],warnings:[]};
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>report.errors.push(e.stack||String(e)));
  page.on('console',m=>{
    if(m.type()==='error')report.errors.push(m.text());
    if(m.type()==='warning'&&!report.warnings.includes(m.text()))report.warnings.push(m.text());
  });
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())});
  page.on('request',r=>{
    if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.errors.push(r.url());
  });
  try{
    await page.goto(url+'live.html?manual=1&pure=1&backend='+backend,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__READY__||document.querySelector('#wait')?.textContent.includes('未能'));
    for(let index=0;index<cycles;index++){
      const row=await page.evaluate(cycle,index);
      report.rows.push(row);
      console.error(backend,row.cycle+'/'+cycles,'calls',row.drawCalls,'remaining',row.remaining,'memory',JSON.stringify(row.after));
    }
    await page.evaluate(()=>window.shell.dispose());
  }catch(e){report.errors.push(e.stack||String(e))}
  finally{await page.close()}
  return report;
}

const evidence={unit:await unit(),backends:[]};
if(!opt.unit){
  const {chromium}=await import('playwright-core');
  const {server,url}=await serve();
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args});
    for(const backend of opt.backend?[opt.backend]:['webgl','webgpu']){
      evidence.backends.push(await remount(browser,url,backend));
    }
  }finally{await browser?.close();server.close()}
}
const output=opt.unit?evidence.unit:opt.backend?{...evidence.backends[0],unit:evidence.unit}:evidence;
const encoded=JSON.stringify(output,null,2)+'\n';
if(opt.report){mkdirSync(dirname(opt.report),{recursive:true});writeFileSync(opt.report,encoded)}
else process.stdout.write(encoded);

for(const r of evidence.backends){
  assert.deepEqual(r.errors,[],r.backend+' 浏览器异常 '+r.errors.join('\n'));
  assert.equal(r.rows.length,cycles);
  for(const row of r.rows){
    assert.equal(row.renderer,r.backend==='webgpu'?'WebGPU · TSL':'WebGL2 · GLSL','实际后端不符');
    assert(row.width>0&&row.height>0&&row.drawCalls>0&&row.triangles>0,'画布没有有效提交');
    assert(row.books>=2000&&row.visibleTriangles>0&&row.pmrem,'缺少书册、网格或环境贴图');
    assert(row.objects>0&&row.aborted===true,'未释放对象或未注销监听');
    for(const key of ['canvases','remaining','children','audio'])assert.equal(row[key],0,key+' 未清空');
    for(const key of ['geometries','textures','total'])if(key!=='total'||key in row.after)
      assert.equal(row.after[key],0,'渲染器残留 '+key);
  }
}
if(!opt.unit&&!opt.backend)execFileSync(process.execPath,[fileURLToPath(new URL('capture.mjs',import.meta.url))],
  {cwd:fileURLToPath(new URL('.',import.meta.url)),stdio:'inherit'});
