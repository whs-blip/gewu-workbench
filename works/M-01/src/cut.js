export async function finish(T,groups,nodeMode){
 const j={center:new T.Vector3,axis:new T.Vector3,width:.01,amp:.01,radius:1,mode:0}
 const N=nodeMode?await import('three/tsl'):null
 const u=Object.fromEntries(Object.entries(j).map(([key,v])=>[key,N?N.uniform(v):{value:v}]))
 const mats=new Map(),original=new Set()
 for(const g of groups)for(const part of g.children){
  const o=part.material,id=o.name;original.add(o)
  if(!mats.has(id)){
   let m
   if(N){
    const {vec3,vec4,float,positionWorld:p,mix,sin,normalWorld,abs,output,smoothstep}=N
    m=new T.MeshStandardNodeMaterial()
    for(const f of ['vertexColors','map','roughnessMap','metalnessMap','normalMap','roughness','metalness'])if(o[f]!==undefined)m[f]=o[f]
    if(!o.map)m.color.copy(o.color)
    const r=p.sub(u.center)
    const sdf=mix(r.length().sub(u.radius),r.dot(u.axis),u.mode.greaterThan(1.5).select(1,0))
      .add(sin(p.x.mul(19)).mul(sin(p.z.mul(17))).mul(sin(p.y.mul(11))).mul(u.amp))
    const band=abs(p.y.mul(5).fract().sub(.5))
    const ink=smoothstep(.462,.49,band).mul(.79)
    const plaster=vec3(1.14,1.03,.88).mul(normalWorld.y.mul(.33).add(.77)).mul(N.attribute('color','vec3'))
    const fade=mix(output.rgb,mix(plaster,vec3(.45,.036,.012),ink),smoothstep(-.008,.008,sdf))
    const fire=mix(vec3(3,.07,.005),vec3(5,2.05,.33),float(1).sub(smoothstep(0,u.width,abs(sdf))))
    const rim=mix(fade,fire,float(1).sub(smoothstep(u.width.mul(.3),u.width.mul(3.7),abs(sdf))))
    m.outputNode=vec4(u.mode.greaterThan(.5).select(rim,output.rgb),output.a)
   }else{
    m=o.clone();m.onBeforeCompile=s=>{
      for(const [key,val]of Object.entries(u))s.uniforms['mc_'+key]=val
      s.vertexShader='varying vec3 wpos,wnorm;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nwpos=(modelMatrix*vec4(transformed,1.)).xyz;wnorm=normalize(mat3(modelMatrix)*objectNormal);')
      s.fragmentShader='varying vec3 wpos,wnorm;uniform vec3 mc_center,mc_axis;uniform float mc_mode,mc_width,mc_amp,mc_radius;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',`
      if(mc_mode>.5){
       vec3 p=wpos-mc_center;
       float d=(mc_mode>1.5?dot(p,mc_axis):length(p)-mc_radius)+mc_amp*sin(wpos.x*19.)*sin(wpos.z*17.)*sin(wpos.y*11.);
       float hatch=smoothstep(.462,.49,abs(fract(wpos.y*5.)-.5))*.79;
       vec3 plaster=vec3(1.14,1.03,.88)*(.77+wnorm.y*.33)*vColor.rgb;
       vec3 draft=mix(plaster,vec3(.45,.036,.012),hatch);
       vec3 fire=mix(vec3(3.,.07,.005),vec3(5.,2.05,.33),1.-smoothstep(0.,mc_width,abs(d)));
       gl_FragColor.rgb=mix(fire,mix(gl_FragColor.rgb,draft,smoothstep(-.008,.008,d)),smoothstep(mc_width*.3,mc_width*3.7,abs(d)));
      }
      #include <tonemapping_fragment>`)
    }
   }
   m.name=id;if(m.normalMap)m.normalScale.setScalar(.55);mats.set(id,m)
  }
  part.material=mats.get(id);part.userData.real=part.material;part.castShadow=true;part.receiveShadow=true
 }
 original.forEach(m=>m.dispose())
 return {mats,update(k,mode){
  u.mode.value=mode
  u.center.value.set(k.cx,k.cy,k.cz);u.radius.value=k.radius;u.width.value=Math.max(.00005,k.burn*.001);u.amp.value=k.noise*.001
  const a=k.azimuth*Math.PI/180,h=k.elevation*Math.PI/180
  u.axis.value.set(Math.cos(h)*Math.cos(a),Math.sin(h),Math.cos(h)*Math.sin(a))
 }}
}
