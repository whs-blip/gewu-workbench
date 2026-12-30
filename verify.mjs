import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {start} from './serve.mjs';
import {launch,record,instrument,openWork,capture,digest} from './shared/verify-harness.mjs';
import {controls,layout,remounts} from './tests/controls.mjs';
import {portalTest} from './tests/portal-ui.mjs';
import {backendTest} from './tests/backend.mjs';

const args=process.argv.slice(2);
for(const arg of args)assert(['--unit','--quick','--software','--capture-only'].includes(arg),'未知选项 '+arg);
const software=args.includes('--software'),unit=args.includes('--unit'),quick=args.includes('--quick'),only=args.includes('--capture-only');
const root=new URL('.',import.meta.url);
const report={when:new Date().toISOString(),args,node:process.version,platform:process.platform,arch:process.arch,
  checks:[],warnings:[],errors:[],untested:[],manual:['作者、授权与出版批准','声音空间感、设备音量与审美','不同实体显卡和操作系统的性能']};
async function check(name,fn){
  console.log('开始',name);
  const item={name};report.checks.push(item);
  try{const r=await fn();item.actual=r;item.status='通过';return r}
  catch(e){item.status='失败';item.message=e.stack||String(e);process.exitCode=1;console.error(name,item.message);return null}
}
function suite(path,...args){
  return execFileSync(process.execPath,[fileURLToPath(new URL(path,root)),...args],{encoding:'utf8',cwd:root}).trim()
}
function localTests(url){
  return Promise.all([
    check('时钟、接触、配方及回放',()=>suite('tests/replay.mjs')),
    check('签发、冲突与受控故障',()=>suite('tests/gate.mjs')),
    check('全目录基准与独立摘要',()=>suite('portal/manifest.mjs','--check')),
    check('资产清单与二进制',async()=>{
      const m=JSON.parse(await readFile(new URL('assets/asset-manifest.json',root)));
      for(const entry of m.files){
        const data=await readFile(new URL('assets/'+entry.path,root));
        assert.equal(data.length,entry.bytes);assert.equal(digest(data),entry.sha256,entry.path)
      }
      return {files:m.files.length,glb:m.files.find(e=>e.path==='bell.glb')}
    }),
    check('只读静态服务',async()=>{
      const trace=[];
      for(const [method,path,expected] of [['GET','/',200],['HEAD','/assets/bell.glb',200],['GET','/portal/',200],['GET','/missing',404],['POST','/',405],['HEAD','/node_modules/test',403],['GET','/..%2foutside.txt',403]]){
        const r=await fetch(url+path,{method});assert.equal(r.status,expected,path);
        if(method==='HEAD')assert.equal((await r.arrayBuffer()).byteLength,0);else await r.body?.cancel();
        trace.push({method,path,status:r.status})
      }
      return trace
    })
  ])
}
async function experiment(page,url){
  await page.goto(url);
  const rows={};
  for(const condition of ['8','2']){
    await page.locator('#condition').selectOption(condition);
    await page.locator('[name=guess][value=same]').check();
    await page.locator('#lab button').click();
    await page.locator('#results').waitFor({state:'visible'});
    rows[condition]=await page.locator('#rows tr').allInnerTexts();
    assert.equal(rows[condition].length,2);
    assert(rows[condition].every(row=>row.split('\t')[1]===(condition==='8'?'34':'未触碰')))
  }
  return rows
}
const {server,url}=await start();
let browser;
try{
  await localTests(url);
  if(unit)report.untested.push('浏览器交互、后端、资源释放与 4K 截帧');
  else{
    browser=await launch(software);
    report.browser=browser.version();report.playwright=createRequire(import.meta.url)('playwright/package.json').version;
    async function testPage(name,fn,w,h){
      return check(name,async()=>{
        const p=await instrument(browser,url,report,w,h);
        try{return await fn(p)}finally{await p.close()}
      })
    }
    if(!only){
      await testPage('门户扫描与组合导出',p=>portalTest(p,url),1340,820);
      let explainer=url+'/explainer.html';
      await testPage('工作台控件、两种布局和卸载',async p=>{
        const start=await openWork(p,url,'webgl');assert.match(start.asset,/GLB/);
        const events=await controls(p);explainer=events.explainer;
        const sizes=await layout(p);
        await p.setViewportSize({width:390,height:480});
        const mounts=await remounts(p,quick?1:10);
        return {start,events,sizes,mounts}
      });
      await testPage('原理长文的两组课堂实验',p=>experiment(p,explainer),390,844);
      let probes;
      for(const kind of quick?['webgl']:['webgl','webgpu','nodes']){
        await testPage('通道与世界坐标探针 · '+kind,async p=>{
          const info=await openWork(p,url,kind);
          const expected={webgpu:'WebGPU · TSL',webgl:'WebGL2 · GLSL',nodes:'WebGL2 · TSL'}[kind];
          assert.equal(info.backend,expected,'请求的渲染路径未启用，实际为 '+info.backend);
          const result=await backendTest(p);
          if(probes)assert.deepEqual(result.probes,probes);else probes=result.probes;
          return {info,result}
        })
      }
      await testPage('程序化网格与真实帧间隔',async p=>{
        const info=await openWork(p,url,'webgl',true);assert.match(info.asset,/程序化/);
        const measurements=await p.evaluate(async quick=>{
          const {root}=shell.scene.model, {canvas}=shell.scene;
          let triangles=0,meshes=0;
          root.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3}});
          const warmup=quick?1:3,n=quick?3:12,samples=[];
          const next=()=>new Promise(requestAnimationFrame);
          for(const quality of ['high','medium','low']){
            shell.state.quality=quality;shell.suspend(false);
            for(let i=0;i<warmup;i++)await next();
            shell.stats.frames.length=0;
            const counts=[];
            for(let i=0;i<n;i++){await next();counts.push({...shell.metrics})}
            shell.suspend(true);
            const ms=[...shell.stats.frames],sorted=ms.slice().sort((a,b)=>a-b);
            const at=q=>sorted[Math.ceil(sorted.length*q)-1];
            samples.push({quality,width:canvas.width,height:canvas.height,warmup,ms,counts,p50:at(.5),p95:at(.95)})
          }
          return {meshes,triangles,samples}
        },quick);
        assert(measurements.samples.every(s=>s.ms.length&&s.ms.every(v=>v>0)));
        assert.equal(measurements.triangles,JSON.parse(await readFile(new URL('assets/asset-manifest.json',root))).triangles);
        return {info,measurements}
      },480,580)
    }
    if(quick)report.untested.push('WebGPU、TSL 回退、十次卸载及 4K 清样');
    else await testPage('同一步同机位三张原生 4K 清样',async p=>{
      const info=await openWork(p,url,'auto');return {info,capture:await capture(p)}
    });
    if(only)report.untested.push('完整浏览器控件、门户、跨后端、原理页与卸载循环');
    await check('浏览器控制台及网络异常',()=>{assert.equal(report.errors.length,0,JSON.stringify(report.errors));return report.errors})
  }
}catch(e){report.errors.push(e.stack||String(e));process.exitCode=1;console.error(e.message)}
finally{
  await browser?.close();server.close();
  report.outcome=process.exitCode?'存在失败或缺项，请查看记录':'所选自动检查通过，人工项目另审';
  const name=unit?'unit.json':quick?'quick.json':only?'capture-run.json':'report.json';
  await record(name,report);console.log(report.outcome,'evidence/'+name)
}
