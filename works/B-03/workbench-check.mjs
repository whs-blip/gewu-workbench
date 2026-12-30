import assert from 'node:assert/strict';
import {instrument,openWork} from '../../shared/verify-harness.mjs';
import {lessonCheck} from './lesson-check.mjs';

async function remountCheck(page,inspectBank=false){
  const info=await page.evaluate(async inspect=>{
    const old=window.shell,{scene,lesson,tape}=old;
    const renderer=scene.device.renderer,body=document.body;
    const maps=new Set(),disposed=new Set(),normals=[];
    if(inspect){
      scene.model.root.getObjectByName('WinterBank').traverse(node=>{
        const map=node.material?.normalMap;
        if(!map)return;
        normals.push({node:node.name,tile:node.material.userData.relief});
        maps.add(map)
      });
      for(const map of maps)map.addEventListener('dispose',()=>disposed.add(map))
    }
    await scene.audio.enable(true);
    const context=scene.audio.ctx,sheet=document.getElementById('survey');
    const before={...renderer.info.memory};
    const activeLayers=lesson.audio.layers.length;
    await window.remount();window.shell.suspend(true);
    return {
      before,after:{...renderer.info.memory},activeLayers,
      layers:lesson.audio.layers.length,filters:scene.audio.filters.size,closed:context.state==='closed',
      attached:document.querySelectorAll('#stage canvas').length,
      disconnected:!scene.canvas.isConnected&&!sheet.isConnected,
      gpuReleased:scene.model.fx.fluid.stats.disposed,
      aborted:old.controller.signal.aborted,oldChildren:scene.scene.children.length,
      oldReady:old.ready,ready:shell.ready,cache:tape.cache.size,lost:renderer.getContext().isContextLost(),
      ...(inspect?{oldBodyDetached:!body.isConnected,normalUsers:normals,normalMaps:maps.size,disposedMaps:disposed.size}:{}),
    }
  },inspectBank);
  console.log('重挂检查',JSON.stringify(info));
  assert.ok(info.gpuReleased&&info.lost&&info.closed&&info.aborted&&info.disconnected);
  assert.ok(!info.oldReady&&info.ready);
  assert.equal(info.attached,1);assert.equal(info.activeLayers,5);
  assert.equal(info.layers+info.filters+info.oldChildren+info.cache,0);
  assert.equal(info.after.geometries+info.after.textures,0);
  if(inspectBank){
    assert.ok(info.oldBodyDetached&&info.normalMaps>0);
    assert.ok(info.normalUsers.some(m=>m.tile==='shore-granite'));
    assert.equal(info.normalMaps,info.disposedMaps)
  }
  return info
}

// Use a new context to discard the first page's ES module and texture caches.
export async function checkFinalRelease(browser,url,report,count=10){
  const page=await instrument(browser,url,report,524,366);
  const oldErrors=report.errors.length;
  try{
    const config=await openWork(page,new URL('/works/B-03/',url),'webgl');
    assert.match(config.asset,/Draco/);assert.match(config.backend,/WebGL2/);
    console.log('冷启动',config.metrics);
    const cycles=[];
    for(let index=0;index<count;index++){
      const info=await remountCheck(page,true);
      if(index>0)assert.deepEqual(info.before,cycles[0].before);
      cycles.push(info)
    }
    await page.evaluate(()=>shell.dispose());
    assert.deepEqual(report.errors.slice(oldErrors),[]);
    return {config,...cycles.at(-1),cycles}
  }finally{await page.close()}
}

// Exercise the actual chapter, including decoding its scene and allocating the
// render targets. Keep this lifecycle regression separate from 4K capture.
export async function checkWorkbench(browser,url,report){
  const page=await instrument(browser,url,report,524,366);
  const oldErrors=report.errors.length;
  let config,lesson;
  const samples=[];
  try{
    config=await openWork(page,new URL('/works/B-03/',url),'webgl');
    assert.match(config.asset,/Draco/);assert.match(config.backend,/WebGL2/);
    console.log('工作台载入',config.asset,config.backend,config.metrics);
    lesson=await lessonCheck(page);
    console.log('教学状态检查',lesson.fault.reason,lesson.rollback);
    for(let cycle=1;cycle<=10;cycle++){
      const info=await remountCheck(page);
      if(samples.length>1)assert.deepEqual(info.before,samples[1].before);
      samples.push(info)
    }
    await page.evaluate(()=>shell.dispose());
    assert.deepEqual(report.errors.slice(oldErrors),[])
  }finally{await page.close()}
  const releaseFinal=await checkFinalRelease(browser,url,report);
  return {config,lesson,samples,releaseFinal}
}
