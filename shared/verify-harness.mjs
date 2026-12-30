import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const out=new URL('../evidence/',import.meta.url);
export async function record(name,value){
  await mkdir(out,{recursive:true});
  await writeFile(new URL(name,out),Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n')
}
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function launch(software){
  let chromium;
  try{({chromium}=createRequire(import.meta.url)('playwright'))}
  catch{throw Error('缺少验收工具，请运行 npm ci 和 npx playwright install chromium，或用 --unit 只测本机逻辑。')}
  const args=software?['--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--use-gl=angle','--use-angle=swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader']:[];
  return chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args,timeout:120000});
}
export async function instrument(browser,url,report,width=850,height=550){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,acceptDownloads:true});
  page.setDefaultTimeout(120000);
  page.on('console',msg=>{
    if(['error','warning'].includes(msg.type()))report[msg.type()==='error'?'errors':'warnings'].push(msg.text().slice(0,1400))
  });
  page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push([r.url(),r.status()])});
  page.on('requestfailed',r=>report.errors.push([r.url(),r.failure()]));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(url).origin)report.errors.push(['外部请求',r.url()])});
  return page
}
// 让正式启动逻辑完成首帧后，测试脚本接管绘制。单步时不等待慢设备的 RAF。
export async function openWork(page,url,kind,procedural=false){
  await page.goto(new URL('live.html?backend='+kind+(procedural?'&asset=procedural':''),url).href);
  await page.waitForFunction(()=>{
    if(document.querySelector('#loading').textContent.includes('未完成'))throw Error(document.querySelector('#loading').textContent);
    if(window.shell?.ready){window.shell.suspend(true);return true}
  },null,{timeout:180000,polling:25});
  return page.evaluate(()=>{
    const {scene,metrics}=shell,renderer=scene.device.renderer;
    return {backend:scene.label,asset:scene.model.source,metrics,size:[scene.canvas.width,scene.canvas.height],
      backendClass:renderer.backend?.constructor.name||renderer.constructor.name,userAgent:navigator.userAgent}
  })
}
export async function screenshot(page,name,width,height){
  const png=await page.screenshot({type:'png',timeout:240000});
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height]);
  await record(name+'.png',png);
  return {path:'evidence/'+name+'.png',width,height,sha256:digest(png),bytes:png.length}
}
export async function capture(page){
  await page.setViewportSize({width:3840,height:2160});
  const initial=await page.evaluate(()=>{
    shell.suspend(true);
    document.getElementById('reset').click();
    const p=shell.getPreset();
    for(const [key,descriptor] of Object.entries(window.KNOBS))p.knobs[key]=descriptor.default;
    Object.assign(p.knobs,{angle:8,damping:0,cx:.065,cy:.236,radius:.145});
    shell.loadPreset(p);shell.clock.rate=1;
    Object.assign(shell.state,{plane:false,capture:true,light:true,fog:true,quality:'high',channel:'pbr'});
    document.body.classList.add('clean');
    shell.applyInput({type:'mode',value:'game'});
    while(shell.tape.s.tick<120&&!shell.tape.s.hits)shell.step();
    return {state:shell.tape.s,preset:shell.getPreset(),backend:shell.scene.label,asset:shell.scene.model.source}
  });
  assert.equal(initial.state.hits,1);assert.equal(initial.state.last.tick,34);
  const frames=[];
  for(const id of ['game','dissolve','xray']){
    const data=await page.evaluate(name=>{
      if(name!=='game')shell.applyInput({type:'mode',value:name==='dissolve'?'dissolve':'scene'});
      shell.state.xray=name==='xray';
      const metrics=shell.render(),{canvas,view}=shell.scene;
      return {state:shell.tape.s,cam:view.snapshot(),matrixWorld:view.camera.matrixWorld.toArray(),projection:view.camera.projectionMatrix.toArray(),metrics,buffer:[canvas.width,canvas.height],pixelRatio:devicePixelRatio}
    },id);
    assert.deepEqual(data.state,initial.state);assert.deepEqual(data.buffer,[3840,2160]);assert.equal(data.pixelRatio,1);
    if(frames.length)assert.deepEqual(data.cam,frames[0].cam);
    const photo=await screenshot(page,id,3840,2160);
    assert(!frames.some(f=>f.sha256===photo.sha256),'视图切换后成图重复');
    frames.push({...photo,...data});console.log(id,photo.bytes,'bytes',data.metrics);
  }
  const replay=await page.evaluate(()=>shell.exportReplay());
  await record('replay.json',replay);await record('preset.json',initial.preset);
  const result={...initial,frames};
  await record('capture.json',result);return result
}
