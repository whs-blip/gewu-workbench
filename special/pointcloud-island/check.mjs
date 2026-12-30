// Quick checks without DOM, GPU or third-party packages. Run with Node 20+.
import {PRESETS,buildVolumetricIsland} from './src/depth-engine.js';
import {shade} from './src/renderer.js';
import {buildColoredPLY,buildLayeredAcrylicSVG,buildWatertightSTL} from './src/exporters.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
assert(!/<(?:link|img|script)[^>]+(?:href|src)="(?!data:)/i.test(html));
new Function(html.split('<script>')[1].split('</script>')[0]);
const demo=new Uint8ClampedArray(112*64*4);
for(let i=0;i<demo.length;i+=4){
 demo[i]=Math.round((i/4%112)/111*255);
 demo[i+1]=Math.round(i/demo.length*255);
 demo[i+2]=i/4%112<47?11:248;demo[i+3]=255;
}
function checkSTL(stl){
 const view=new DataView(stl.buffer),n=view.getUint32(80,true),edges=new Map(),vertices=new Map();
 assert.equal(stl.length,84+n*50);
 const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
 function vertex(i){
    const pt=[0,4,8].map(b=>view.getFloat32(i+b,true));
    const key=pt.join(',');
    if(!vertices.has(key)){
       vertices.set(key,vertices.size);
       for(let j=0;j<3;j++){low[j]=Math.min(low[j],pt[j]);high[j]=Math.max(high[j],pt[j]);}
    }
    return vertices.get(key);
 }
 for(let i=84;i<stl.length;i+=50){
   const v=[12,24,36].map(offset=>vertex(i+offset));
   assert.equal(new Set(v).size,3);
   for(let j=0;j<3;j++){
     const a=v[j],b=v[(j+1)%3];
     const key=Math.min(a,b)*1000000+Math.max(a,b);
     const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);
   }
 }
 for(const [count,orient]of edges.values()){assert.equal(count,2);assert.equal(orient,0)}
 assert.equal(vertices.size-edges.size+n,2);
 assert.deepEqual(low,[-50,-50,0]);assert.equal(high[0],50);assert.equal(high[1],50);
 return [n,high[2].toFixed(2)];
}
for(const p of [...PRESETS,{id:'custom',imageData:{width:112,height:64,data:demo},shape:'square'}]){
 const f=shade(buildVolumetricIsland(p,{islandShape:p.shape}));
 for(const a of [f.particleColors,f.shaded,f.wash,f.targetPositions,f.particlePhases,f.relief.heights])assert(a.every(Number.isFinite));
 assert(f.particlePhases.every(t=>t>=0&&t<=1));
 if(p.walk){
    const [x,z]=p.walk;
    const cell=Math.round((z+.96)/f.spacing)*f.gridSize+Math.round((x+.96)/f.spacing);
    assert(f.mask[cell]>.8,p.id+' must start on the island');
 }
 const [n,z]=checkSTL(buildWatertightSTL(f));
 const ply=buildColoredPLY(f).split('end_header\n')[1].trim().split('\n');
 assert.equal(ply.length,f.particleCount);
 assert(ply.every(l=>{const [x,y,z,r,g,b]=l.split(' ').map(Number);return Math.max(Math.abs(x),Math.abs(y))<=50&&z>=0&&Math.min(r,g,b)>=0&&Math.max(r,g,b)<=255}));
 const svg=buildLayeredAcrylicSVG(f);
 assert.equal((svg.match(/id="Acrylic_Layer/g)||[]).length,5);
 assert.equal((svg.match(/r="1.5" fill="none"/g)||[]).length,20);
 assert(!svg.includes('NaN'));
 console.log(p.id,ply.length,'points;',n,'oriented triangles;',z,'mm; 5 SVG layers.');
}
