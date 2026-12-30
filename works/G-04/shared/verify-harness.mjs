import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const out=new URL('../../../evidence/G-04/',import.meta.url);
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
  await page.goto(new URL('works/G-04/live.html?backend='+kind+(procedural?'&asset=procedural':''),url).href);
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
  const width=3840,height=2160;
  await page.setViewportSize({width,height});
  await page.evaluate(async()=>{
    const p=await (await fetch('./examples/night.json')).json();
    shell.install(p);shell.suspend(true);shell.state.capture=true;document.body.classList.add('clean')
  });
  const frames=[];
  for(const [name,time,mode,shot,xray] of [
    ['game',23.2,'game','auto',false],['flight',94.2,'game','bird',false],
    ['portrait',105.4,'game','portrait',false],['dissolve',59,'dissolve','auto',false],
    ['xray',98.4,'game','auto',true]
  ]){
    console.log('4K',name);
    const metrics=await page.evaluate(({time,mode,shot,xray})=>{
      shell.mode(mode);shell.seek(Math.round(time*120));
      Object.assign(shell.state,{xray,shot});shell.render();
      const c=shell.scene.canvas;
      if(c.width!==3840||c.height!==2160)throw Error('作品视口尺寸错误');
      return {...shell.metrics,backend:shell.scene.label,shot,time,mode,xray}
    },{time,mode,shot,xray});
    const file=await screenshot(page,name,width,height);
    assert.ok(file.bytes>240000,'画面信息量过少');
    assert.ok(!frames.some(f=>f.sha256===file.sha256),'画面重复');
    frames.push({...file,...metrics});await record('capture.json',frames)
  }
  return frames
}
