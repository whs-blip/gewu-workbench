import {Vector3} from 'three';
import {MeshPhysicalNodeMaterial,MeshBasicNodeMaterial,LineBasicNodeMaterial} from 'three/webgpu';
import {uniform,positionWorld,mix,select} from 'three/tsl';
// Liquid surfaces are separate from the scanned solid mesh. Clip their fragments
// against the nominal sphere or plane so they never glaze the surveying grid.
export function scanWater(nodes,objects){
 const center=uniform(new Vector3()),axis=uniform(new Vector3()),radius=uniform(0),plane=uniform(0),enabled=uniform(0);
 const p=positionWorld.sub(center),d=mix(p.length().sub(radius),p.dot(axis),plane);
 const mask=select(enabled.equal(0),true,d.lessThan(0));
 const cache=new Map();
 for(const obj of objects){
   const source=obj.material;
   if(cache.has(source)){obj.material=cache.get(source);continue}
   let m=source;
   if(nodes){
     if(!m.isNodeMaterial){
       const Target=m.isLineBasicMaterial?LineBasicNodeMaterial:m.isMeshBasicMaterial?MeshBasicNodeMaterial:MeshPhysicalNodeMaterial;
       m=new Target();
       for(const key of ['color','map','opacity','transparent','depthWrite','side','toneMapped','roughness','metalness','normalMap','normalScale','vertexColors','clearcoat','envMapIntensity']){
         if(key in source)m[key]=source[key]
       }
       source.dispose()
     }
     m.maskNode=mask
   }else{
     m.onBeforeCompile=shader=>{
       Object.assign(shader.uniforms,{cutCenter:center,cutAxis:axis,cutRadius:radius,cutMode:plane,cutOn:enabled});
       shader.vertexShader='varying vec3 waterPosition;\n'+shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/,
        'void main(){waterPosition=(modelMatrix*vec4(position,1.)).xyz;');
       shader.fragmentShader='varying vec3 waterPosition;uniform vec3 cutCenter,cutAxis;uniform float cutRadius,cutMode,cutOn;\n'+
        shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/,
         'void main(){vec3 relWater=waterPosition-cutCenter;if(cutOn>.5&&mix(length(relWater)-cutRadius,dot(relWater,cutAxis),cutMode)>=0.)discard;')
     }
   }
   obj.material=m;cache.set(source,m)
 }
 return (k,scan,flat)=>{
   enabled.value=+scan;if(!scan)return;
   const a=k.azimuth*Math.PI/180,b=k.elevation*Math.PI/180;
   center.value.set(k.cx,k.cy,k.cz);radius.value=k.radius;plane.value=+flat;
   axis.value.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
 }
}
