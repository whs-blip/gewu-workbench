import assert from 'node:assert/strict';
import * as modules from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from './assets/resolver.mjs';
import {animateSurface} from './src/reed.js';

// Resolve the same local Three as the chapter import map, even without npm install.
const hooks=modules.registerHooks?.({resolve});
if(!hooks){
  if(!modules.register)throw Error('风动回归需要 Node.js 20.6 或更新版本');
  modules.register('./assets/resolver.mjs',import.meta.url)
}
const {surface}=await import('./src/surface.js').finally(()=>hooks?.deregister());

const distance=(a,i,b,j)=>Math.hypot(a.getX(i)-b.getX(j),a.getY(i)-b.getY(j),a.getZ(i)-b.getZ(j));
export function runWind(){
  const root=surface();
  try{
    const g=root.getObjectByName('IrisBlades').geometry,needle=root.getObjectByName('RainNeedle'),bucket=root.getObjectByName('TipBucket');
    const {position:p,normal,uv}=g.attributes,rest=p.clone(),uv0=uv.array.slice(),index0=g.index.array.slice();
    // JS source order: left margin, vein, right margin at each of the eight stations.
    const nodesPerBlade=8,bladesPerClump=16,stride=3*nodesPerBlade,blades=p.count/stride,clumps=blades/bladesPerClump;
    assert.equal(clumps,30);
    let states=0,segmentsChecked=0,maxRootDriftM=0,maxRelativeLengthError=0,maxDisplacementM=0;
    for(const windAngleDeg of [-35,0,35])for(const t of [0,1/120,2,15,897,900,1800]){
      const rainRateMmHr=windAngleDeg===0?44:220;
      assert.equal(animateSurface(root,t,{windAngleDeg,rainRateMmHr},t*rainRateMmHr/3600),blades);
      assert.equal(needle.position.x,.002*rainRateMmHr);
      assert(normal.array.every(Number.isFinite)&&p.array.every(Number.isFinite));
      for(let start=0;start<p.count;start+=stride){
        for(let k=start;k<start+3;k++)maxRootDriftM=Math.max(maxRootDriftM,distance(p,k,rest,k));
        for(let i=start+4;i<start+stride;i+=3){
          const length=distance(rest,i,rest,i-3);
          maxRelativeLengthError=Math.max(maxRelativeLengthError,Math.abs(distance(p,i,p,i-3)/length-1));
          maxDisplacementM=Math.max(maxDisplacementM,distance(p,i,rest,i));
          segmentsChecked++
        }
      }
      states++
    }
    assert.equal(maxRootDriftM,0);
    assert(maxRelativeLengthError<.00003&&maxDisplacementM>.02);
    const pose=p.array.slice(),normals=normal.array.slice();
    animateSurface(root,0,{windAngleDeg:0,rainRateMmHr:5},0);
    const initial=bucket.rotation.z,low=needle.position.x;
    animateSurface(root,21,{windAngleDeg:0,rainRateMmHr:200},.2);
    assert(initial>0&&bucket.rotation.z===-initial);
    animateSurface(root,21,{windAngleDeg:0,rainRateMmHr:5},.2);
    assert.equal(bucket.rotation.z,-initial);
    animateSurface(root,1800,{windAngleDeg:35,rainRateMmHr:220},110);
    assert.deepEqual(p.array,pose);assert.deepEqual(normal.array,normals);
    assert.deepEqual(uv.array,uv0);assert.deepEqual(g.index.array,index0);
    return {clumps,bladesPerClump,blades,nodesPerBlade,states,segmentsChecked,maxRootDriftM,
      maxRelativeLengthError,maxDisplacementM,replayExact:true,needleTravelM:needle.position.x-low,bucketStrokeRad:2*initial}
  }finally{
    root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
    root.clear()
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(runWind(),null,2));
