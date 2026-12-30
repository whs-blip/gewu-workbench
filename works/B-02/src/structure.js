import * as T from 'three';
// Half-metre surveying grid over the five courses. CPU clipping uses the shared
// scan field, so azimuth, edge noise and plane direction also affect the ticks.
export function structure(){
 const edges=[],ys=[.015,-.5,-.86,-1.31,-3.30,-4.22];
 const add=(a,b,bold=false)=>edges.push([a,b,bold]);
 for(const side of [-1,1]){
   for(let i=0;i<=26;i++){
    const a=12.66*(i/26-.5),b=12.26*(i/26-.5);
    add([a,-4.22,side*6.16],[a,.015,side*6.16]);
    add([side*6.36,-4.22,b],[side*6.36,.015,b]);
    if(side>0){
     add([a,.04,-6.15],[a,.04,6.15]);add([-6.35,.04,b],[6.35,.04,b])
    }
   }
   for(let j=0;j<5;j++){
    const n=Math.max(1,Math.round((ys[j]-ys[j+1])/.46));
    for(let i=0;i<=n;i++){
     const y=ys[j]+(ys[j+1]-ys[j])*i/n;
     add([-6.35,y,side*6.16],[6.35,y,side*6.16],!i||i===n);
     add([side*6.36,y,-6.15],[side*6.36,y,6.15],!i||i===n)
    }
   }
 }
 const xyz=new Float32Array(edges.length*6*42),colors=new Float32Array(xyz.length);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('color',new T.BufferAttribute(colors,3));
 const obj=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.67,depthWrite:false,toneMapped:false}));
 obj.renderOrder=5;obj.frustumCulled=false;
 return {obj,update(field){
   let n=0;
   for(const [a,b,bold] of edges){
    const N=Math.ceil(Math.hypot(...a.map((v,k)=>v-b[k]))/.32);
    const point=t=>a.map((v,k)=>v+(b[k]-v)*t);
    let start=-1;
    function segment(s,e){
     xyz.set(point(s/N),n);xyz.set(point(e/N),n+3);
     const color=bold?[.54,.88,.96]:[.12,.43,.54];colors.set(color,n);colors.set(color,n+3);n+=6
    }
    for(let i=0;i<N;i++){
     const inside=field(point((i+.5)/N))<0;
     if(start<0&&!inside)start=i;
     if(start>=0&&inside){segment(start,i);start=-1}
    }
    if(start>=0)segment(start,N)
   }
   g.setDrawRange(0,n/3);g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true
 }}
}
