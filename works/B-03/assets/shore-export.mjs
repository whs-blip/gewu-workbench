// Runs inside a temporary directory created by shore_scene.py.
import * as T from 'three';
import {plinth} from '../src/studio.js';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {bank,buildShore} from '../src/shore.js';
import {stones,ribbons} from '../src/bed-geometry.js';

const dir=process.argv[2], shore=await buildShore(true);
const list=[], blocks=[];
let cursor=0;
function append(array,Type=Float32Array){
 const bytes=Buffer.from(new Type(array).buffer);
 blocks.push(bytes);
 const at=cursor;cursor+=bytes.length;return at
}
function record(group,name,label,g,props){
 const {position,normal,uv,color}=g.attributes;
 if(!position||!normal||!uv||!color||!g.index)throw Error('incomplete geometry '+name);
 if(list.some(o=>o.name===name))throw Error('duplicate '+name);
 list.push({group,name,label,props,count:position.count,faces:g.index.count/3,
   p:append(position.array),n:append(normal.array),uv:append(uv.array),
   shade:append(color.array),f:append(g.index.array,Uint32Array)})
}
for(const child of shore.children){
 const mat=child.material;
 if(mat.userData.tile==='pine'){
   writeFileSync(join(dir,'needles.rgba'),Buffer.from(mat.map.image.data))
 }
 record('01 · Snow bank',child.name,child.userData.label,child.geometry,
  {...mat.userData,normal:mat.normalScale.x,roughness:mat.roughness})
}
const grass=ribbons(bank),current=1.6;
grass.update(0,{dx:.05,cx:0,cy:0,w:8,h:8,u:new Float32Array(64).fill(current),inflowSpeed:current});
record('02 · River bed','GravelAndDriftwood','卵石、沉木与礁根',stones(bank),{normal:.56,roughness:.59,tile:'slate',relief:'slate'});
record('02 · River bed','RibbonWeed','沉水草',grass.g,{normal:.49,roughness:.53,tile:'reed',relief:'reed'});
const base=await plinth(true);
base.updateMatrixWorld(true);
record('03 · Plinth',base.name,base.userData.label,base.geometry.applyMatrix4(base.matrixWorld),{tile:'slate',relief:'slate',roughness:1,normal:1.3});
const tip=new T.Vector3(-3.05,-.035,.2).applyAxisAngle(new T.Vector3(0,1,0),.13).add(new T.Vector3(2.28,0,-1.45));
const path=new T.CatmullRomCurve3([[0,.035,0],[.24,-.59,5.4],[.33,-1.42,6.48]].map(p=>new T.Vector3(...p).add(tip)));
const trace=new T.TubeGeometry(path,44,.009,5,false);
const sink=new T.LatheGeometry([[.001,-.103],[.034,-.092],[.047,-.051],[.043,-.001],[.019,.049],[.011,.071],[.002,.081]].map(a=>new T.Vector2(...a)),20);
sink.scale(1.17,1.18,1.17);sink.translate(tip.x+.33,tip.y-1.49,tip.z+6.48);
for(const [label,name,g,metal] of [['钓丝','Leader',trace,.03],['铅坠','Sinker',sink,.83]]){
 const color=new Float32Array(g.attributes.position.count*3);
 for(let i=0;i<color.length;i+=3)color.set([.32,.395,.44],i);
 g.setAttribute('color',new T.BufferAttribute(color,3));
 record('02 · River bed',name,label,g,{normal:.23,roughness:.36,tile:'rice',relief:'rice',metal})
}
const shoreLine=Array.from({length:131},(_,i)=>{
 const z=12.2*i/130-6.1;
 return [bank(z),z]
});
writeFileSync(join(dir,'bank.json'),JSON.stringify({list,shoreLine}));
writeFileSync(join(dir,'bank.bin'),Buffer.concat(blocks));
