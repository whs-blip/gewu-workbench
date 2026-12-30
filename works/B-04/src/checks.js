import {testCompliance,compileSkill} from './compliance.js';
import {testPatterns} from './pattern-test.js';
import {readSkill} from '../../../portal/composer.js';
import {makePool} from './instances.js';
import {population} from './parts.js';
import {Timeline,defaults,preset} from './timeline.js';
function check(ok,label){if(!ok)throw Error(label)}
function saved(p){
 const t=new Timeline(p);
 t.seek(43);t.input('breezeStrength',1.22);
 t.seek(82);t.input('tileDensity',.84);t.input('bambooLeaves',12500);
 t.seek(190);t.input('windowPattern',8);t.input('breezeStrength',.34);
 t.seek(240);
 return t
}
export function runProbes(defs,live){
 const p=preset(defs,defaults(defs)),t=saved(p),copy=new Timeline(p),pool=makePool();
 try{
   copy.load(JSON.parse(JSON.stringify(t.tape)),defs);
   while(copy.s.tick<t.s.tick)copy.step();
   const compare=()=>JSON.stringify([copy.s,copy.values])===JSON.stringify([t.s,t.values]);
   check(compare(),'P1 输入往返偏差');
   const matrices=u=>{
     pool.update(u.s,u.values);
     return pool.batches.map(({mesh})=>mesh.instanceMatrix.array.slice(0,mesh.count*16))
   };
   const original=matrices(t);
   copy.seek(12);matrices(copy);copy.seek(240);
   const again=matrices(copy);
   const P1={elements:0,maxError:0,tick:t.s.tick,replay:compare()};
   for(let i=0;i<again.length;i++){
    check(again[i].length===original[i].length,'P1 实例数量偏差');
    const a=again[i],b=original[i];P1.elements+=a.length;
    for(let j=0;j<a.length;j++)P1.maxError=Math.max(P1.maxError,Math.abs(a[j]-b[j]))
   }
   check(P1.replay&&P1.maxError===0,'P1 矩阵未复现');
   copy.seek(0);pool.update(copy.s,p.knobs);pool.loose();
   const loose=pool.stats().loose;pool.inject();
   const actual=pool.looseLayer.children;
   const independent=['geometry','material'].every(key=>new Set(actual.map(o=>o[key])).size===actual.length);
   const allocations=actual.map(o=>o.geometry);
   const expectedBytes=allocations.reduce((n,g)=>n+(g.index?.array.byteLength||0)+Object.values(g.attributes).reduce((a,v)=>a+v.array.byteLength,0),0);
   const leaked=pool.leaks;
   check(actual.every(o=>o.isMesh&&!o.isInstancedMesh)&&independent&&loose===2400&&leaked===600,'P2 散件不独立');
   const P2={loose,leaked,independent,expectedBytes,...pool.batch()};
   check(P2.geometries===3000&&P2.materials===3000&&!P2.remaining&&P2.bytes===expectedBytes&&expectedBytes>0,'P2 释放失配');
   const P3=[];
   for(const [tileDensity,bambooLeaves] of [[.3,4000],[1.2,24000],[1,24000]]){
     pool.update(copy.s,{...p.knobs,tileDensity,bambooLeaves});
     const expected=population(tileDensity,bambooLeaves),meshes=pool.layer.children;
     const total=meshes.reduce((sum,o)=>sum+o.count,0);
     for(const [name,n] of Object.entries(expected)){
       const hits=meshes.filter(o=>o.name==='Parts_'+name&&o.isInstancedMesh);
       check(hits.length===1&&hits[0].count===n,'P3 合批错误 '+name)
     }
     check(total===pool.stats().instances&&total===Object.values(expected).reduce((a,b)=>a+b,0),'P3 总数错误');
     P3.push({tileDensity,bambooLeaves,instances:total,masters:meshes.length})
   }
   const P4=testPatterns(),P5=testCompliance();
   const context=live??{scene:{label:'离线结构核对',model:{source:'母件阵列'}},tape:copy,state:{quality:'离线'}};
   const {skill,knobs}=compileSkill(context,defs);
   const doc=readSkill('B-04',skill,knobs),P6={name:doc.name,sections:skill.split(/^## .+$/gm).slice(1).filter(v=>v.trim()).length,knobs:doc.definitions.size};
   check(P6.name==='bridge-and-package'&&P6.sections===5&&P6.knobs===16,'P6 重用契约不完整');
   return {P1,P2,P3,P4,P5,P6}
 } finally {pool.dispose()}
}
