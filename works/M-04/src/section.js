export async function cutaway(T,nodeMode){
 const I={center:new T.Vector3(),normal:new T.Vector3(),mode:0,width:.017,shift:.002,noise:.017,radius:4.2}
 const N=nodeMode?await import('three/tsl'):null
 const u=Object.fromEntries(Object.entries(I).map(([k,x])=>[k,N?N.uniform(x):{value:x}]))
 const replacements=new Map(),originals=new WeakMap()
 const outline=(c,a)=>new T.MeshBasicMaterial({color:c,wireframe:true,transparent:true,opacity:a,depthWrite:false,toneMapped:false})
 const warm=outline(0x76bde8,.11),cold=outline(0x9bbacf,.049),bright=outline(0x89e0ff,.11),thin=outline(0x819caf,.024)
 function convert(m){
  if(replacements.has(m))return replacements.get(m)
  let mat
  if(N){
   const {vec3,vec4,output,positionWorld:p,abs,dot,sin,smoothstep,mix,float,normalWorld}=N
   mat=new T.MeshStandardNodeMaterial()
   for(const prop of ['name','alphaTest','transparent','vertexColors','map','metalnessMap','roughnessMap','normalMap','emissiveMap','normalScale','color','opacity','side','roughness','metalness','emissive','emissiveIntensity','depthWrite'])
    if(m[prop]!==undefined)mat[prop]=m[prop]
   if(m.emissiveNode)mat.emissiveNode=m.emissiveNode
   if(m.colorNode)mat.colorNode=m.colorNode
   const local=N.positionLocal
   const vp=N.modelWorldMatrix.mul(vec4(N.positionLocal,1)).xyz.sub(u.center)
   const vd=u.mode.greaterThan(1.5).select(dot(vp,u.normal),vp.length().sub(u.radius))
   const delta=u.shift.mul(float(1).sub(smoothstep(0,.062,abs(vd))))
   mat.positionNode=local.add(N.normalLocal.normalize().mul(delta))
   const off=p.sub(u.center)
   const eq=u.mode.greaterThan(1.5).select(dot(off,u.normal),off.length().sub(u.radius))
   const d=eq.add(sin(p.x.mul(15)).mul(sin(p.z.mul(20))).mul(sin(p.y.mul(43))).mul(u.noise))
   const ruled=abs(p.y.mul(4).fract().sub(.5))
   const module=abs(p.x.fract().sub(.5))
   const dash=smoothstep(.42,.47,abs(p.y.mul(10).fract().sub(.5)))
   const h=smoothstep(.47,.493,ruled).mul(.71).max(smoothstep(.493,.499,module).mul(dash))
   const wood=vec3(.887,.933,.985).mul(normalWorld.y.mul(.51).add(.76)).mul(normalWorld.x.mul(.27).add(1))
   const shade=output.rgb.dot(vec3(.2126,.7152,.0722)).max(0).sqrt().min(1).mul(.55).add(.53)
   const white=mix(wood.mul(shade),vec3(.073,.102,.14),h)
   const rim=mix(vec3(1.25,4.1,5.5),vec3(7,7,7),float(1).sub(smoothstep(0,u.width,abs(d))))
   mat.outputNode=vec4(mix(rim,mix(output.rgb,white,smoothstep(-.009,.009,d)),smoothstep(u.width.mul(.27),u.width.mul(2.85),abs(d))),output.a)
  }else{
   mat=m.isMeshBasicMaterial?new T.MeshStandardMaterial({map:m.map,emissiveMap:m.map,emissive:0xffffff,emissiveIntensity:1.1,color:0x000000}):m.clone()
   mat.onBeforeCompile=s=>{
    m.onBeforeCompile(s)
    for(const [key,v]of Object.entries(u))s.uniforms['ex_'+key]=v
    s.vertexShader='varying vec3 ex_pos; uniform vec3 ex_center,ex_normal;uniform float ex_mode,ex_radius,ex_shift;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
     vec4 myP=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      myP=instanceMatrix*myP;
     #endif
     ex_pos=(modelMatrix*myP).xyz;
     vec3 deltaP=ex_pos-ex_center;
     float sd=ex_mode>1.5?dot(deltaP,ex_normal):length(deltaP)-ex_radius;
     mvPosition.xyz+=normalize(transformedNormal)*ex_shift*(1.-smoothstep(0.,.062,abs(sd)));
     gl_Position=projectionMatrix*mvPosition;`)
    s.fragmentShader='varying vec3 ex_pos;uniform vec3 ex_center,ex_normal;uniform float ex_mode,ex_width,ex_noise,ex_radius;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',`
     vec3 rel=ex_pos-ex_center;
     float d=(ex_mode>1.5?dot(rel,ex_normal):length(rel)-ex_radius)+ex_noise*sin(15.*ex_pos.x)*sin(20.*ex_pos.z)*sin(43.*ex_pos.y);
     vec3 wood=vec3(.887,.933,.985)*(.76+.51*normal.y)*(1.+normal.x*.27);
     float rule=smoothstep(.47,.493,abs(fract(ex_pos.y*4.)-.5))*.67;
     rule=max(rule,smoothstep(.493,.499,abs(fract(ex_pos.x)-.5))*smoothstep(.42,.47,abs(fract(ex_pos.y*10.)-.5)));
     float shade=.53+.55*sqrt(clamp(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)),0.,1.));
     vec3 draft=mix(wood*shade,vec3(.073,.102,.14),rule);
     vec3 rim=mix(vec3(1.25,4.1,5.5),vec3(7.,7.,7.),1.-smoothstep(0.,ex_width,abs(d)));
     gl_FragColor.rgb=mix(rim,mix(gl_FragColor.rgb,draft,smoothstep(-.009,.009,d)),smoothstep(ex_width*.27,ex_width*2.85,abs(d)));
     #include <tonemapping_fragment>`)
   }
  }
  replacements.set(m,mat);return mat
 }
 function apply(model,mode,k,plane){
  const a=k.azimuth*Math.PI/180,b=k.elevation*Math.PI/180
  u.center.value.set(k.cx,k.cy,k.cz);u.normal.value.set(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
  u.shift.value=k.burn*.001;u.width.value=.009+4*u.shift.value;u.radius.value=k.radius;u.noise.value=.001*k.noise;u.mode.value=plane?2:1

  model.traverse(o=>{
   if(!o.isMesh||o.userData.fixed)return
   if(!originals.has(o))originals.set(o,o.material)
   const m=originals.get(o)
   const nm=m.name.toLowerCase()
   const wire=/brass|copper|gold|bronze|cable|frame|wiring/.test(nm)?warm:/glass|steel|alum|coil|右肩/.test(nm)?bright:o.geometry.attributes.position.count>18000||nm==='linen'?thin:cold
   o.material=mode==='xray'?wire:mode==='dissolve'&&!o.userData.keepInk&&(!m.transparent||m.userData.plate)&&(m.isMeshStandardMaterial||m.isMeshStandardNodeMaterial||m.isMeshBasicMaterial)?convert(m):m
  })
 }
 function dispose(){for(const m of [bright,warm,cold,thin,...replacements.values()])m.dispose();replacements.clear()}
 return {apply,dispose}
}
