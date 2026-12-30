import {Fn,output,positionWorld,normalWorld,vec2,vec3,vec4,texture,smoothstep,fwidth,mix,select} from 'three/tsl';
import {createField} from '../../../shared/dissolve-shader.js';

// The shell owns the scan materials, normals and displacement. Retain its
// calibrated Simplex field and use a 250 mm masonry module for this chapter.
function plaster({uniforms:u,volume}){
 return Fn(()=>{
   const p=positionWorld,n=normalWorld,rel=p.sub(u.uCenter);
   const q=p.mul(2).add(u.uOffset).fract().mul(64),z=q.z.add(63.5);
   function read(i){
    const tile=vec2(i.mod(8),i.div(8).floor().mod(8));
    return texture(volume,tile.mul(66).add(q.xy).add(1).div(528)).level(0).r
   }
   const noise=mix(read(z.floor()),read(z.floor().add(1)),z.fract()).mul(2).sub(1);
   const sphere=select(u.uRadius.lessThanEqual(0),1,rel.length().sub(u.uRadius));
   const d=mix(sphere,rel.dot(u.uAxis),u.uPlane).add(noise.mul(u.uNoise));
   const grid=p.mul(4),fw=fwidth(grid).max(.0001);
   const edges=smoothstep(vec3(0),fw.mul(1.35),grid.add(.5).fract().sub(.5).abs())
     .oneMinus().mul(n.abs().oneMinus()).mul(smoothstep(vec3(.19),vec3(.61),fw).oneMinus());
   const line=edges.x.max(edges.y).max(edges.z);
   const a=n.dot(vec3(-.45,.8,.4)).mul(.5).add(.5);
   const ao=output.rgb.dot(vec3(.25,.65,.10)).max(.002).sqrt().min(1);
   const stone=mix(vec3(.16,.13,.092),vec3(.98,.895,.711),a)
     .mul(ao.mul(.76).add(.47)).mul(line.mul(.52).oneMinus());
   const glow=d.abs().mul(-15).exp();
   const body=mix(output.rgb,stone,smoothstep(-.008,.008,d));
   return vec4(body.add(vec3(1,.43,.044).mul(glow.mul(2.4))).add(vec3(4,2.3,1.28).mul(glow.pow(4))),output.a)
 })()
}
const warm=`
float d=scanDistance(p);
vec3 cells=p*4.0;
vec3 fw=max(fwidth(cells),vec3(.0001));
vec3 lattice=(1.0-smoothstep(vec3(0),fw*1.35,abs(fract(cells+.5)-.5)))*(1.-abs(n))*(1.-smoothstep(vec3(.19),vec3(.61),fw));
float weight=max(max(lattice.x,lattice.y),lattice.z);
float a=dot(n,vec3(-.45,.8,.4))*.5+.5;
float occl=min(1.,sqrt(max(.002,dot(base,vec3(.25,.65,.10)))));
vec3 stone=mix(vec3(.16,.13,.092),vec3(.98,.895,.711),a)*(.47+.76*occl)*(1.-.52*weight);
float glow=exp(-abs(d)*15.);
outgoingLight=mix(base,stone,smoothstep(-.008,.008,d))+vec3(1.,.43,.044)*(glow*2.4)+vec3(4,2.3,1.28)*pow(glow,4.);
`;
export function stonecut({model,channels,device}){
 const meshes=[],train=[],processed=new WeakSet(),local=device.nodes?createField():null;
 const outputNode=local?plaster(local):null;
 model.root.traverse(o=>{if(o.isMesh)meshes.push(o)});
 model.root.getObjectByName('Drive')?.traverse(o=>{if(o.isMesh)train.push(o)});
 const update=channels.update.bind(channels);
 channels.update=(opts)=>{
   update(opts);
   if(!opts.dissolve)return;
   local?.set(opts,0);
   for(const mesh of meshes){
     const m=mesh.material;
     if(processed.has(m)||m===channels.original(mesh))continue;
     processed.add(m);
     if(device.nodes){
       const original=m.outputNode;
       m.outputNode=select(local.uniforms.uScan.equal(1).and(local.uniforms.uChannel.equal(0)),outputNode,original)
     }else{
       const before=m.onBeforeCompile.bind(m);
       m.customProgramCacheKey=()=>'sundial-plaster-r1';
       m.onBeforeCompile=(sh,renderer)=>{
         before(sh,renderer);
         const a=sh.fragmentShader.indexOf('float d = scanDistance(p);'),b=sh.fragmentShader.indexOf('#include <opaque_fragment>',a);
         if(a<0||b<0)throw Error('底座溶解着色器版本不匹配');
         sh.fragmentShader=sh.fragmentShader.slice(0,a)+'if(uScan>0.5&&uChannel==0.){'+warm+'}else{outgoingLight=base;}\n'+sh.fragmentShader.slice(b)
       }
     }
     m.needsUpdate=true
   }
 };
 return {before(state){
   if(local&&!isCut(state))local.uniforms.uScan.value=0;
   if(!isCut(state))return;
   for(const o of train){o.userData.restoredMaterial=o.material;o.material=channels.original(o)}
 },after(){
   for(const o of train)if(o.userData.restoredMaterial){o.material=o.userData.restoredMaterial;delete o.userData.restoredMaterial}
 },dispose(){local?.volume.dispose()}}
}
function isCut(state){return state.mode==='dissolve'&&state.channel==='pbr'}
