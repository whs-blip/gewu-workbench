import {bird} from './birds.js'
import {primate} from './primates.js'
import {mammal} from './mammals.js'
import {makeShoot} from './fieldplants.js'
import {listener} from './sound.js'

export const types='silver amherst panda macaque magpie longtail peacock plantain bale golden colobus lemur macaw tapir pudu deer douglas red parakeet pheasant wallaby kookaburra iiwi'.split(' ')
const sizes=[.49,.46,.86,.57,.28,.49,1.04,.56,.49,.51,.62,.37,.49,1,.67,1.61,.56,.56,.31,.47,1.02,.32,.19]
const {sin,cos,min,max,abs,PI}=Math
function insect(T){
  const root=new T.Group(),wings=[],ink=new T.MeshLambertMaterial({color:0x16353e})
  function sphere(parent,x,y,z,w,h,d,material){
    const m=new T.Mesh(new T.SphereGeometry(1,14,9),material)
    m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m
  }
  const blue=new T.MeshPhongMaterial({color:0x2cc7e8,shininess:28})
  sphere(root,0,0,0,.013,.014,.029,blue)
  for(let i=0;i<10;i++)sphere(root,0,0,-.027-i*.011,.0055,.0055,.009,i%3?blue:ink)
  const clear=new T.MeshPhongMaterial({color:0xdcf7ff,transparent:true,opacity:.48,depthWrite:false})
  for(const side of [-1,1]){
    sphere(root,.009*side,.006,.024,.01,.011,.01,ink)
    for(let i=0;i<2;i++){
      const pivot=new T.Group()
      pivot.position.z=.012-i*.024;pivot.rotation.y=i*.32*side
      root.add(pivot);wings.push([pivot,side])
      sphere(pivot,.064*side,0,0,.066,.001,.012,clear)
      sphere(pivot,.106*side,0,.006,.006,.0015,.003,ink)
    }
  }
  return {root,animate(t){for(const [p,side] of wings)p.rotation.z=side*(.17+.41*sin(t*68))}}
}

export function encounter(T,scene,profile,index,{stems,uniforms}){
  const {track,height,wide,stone,walk,water}=profile
  const type=types[index]||'dragonfly',bug=index<0,perches=[4,12,18,21,22].includes(index)
  const flying=perches||bug,game=[0,1,6,19].includes(index),monkey=[3,5,8,9,10,11].includes(index)
  const large=[2,6,13,15,20].includes(index),tall=sizes[index]||0
  const treeDweller=[3,7,10,11,16,17].includes(index)
  const silver=index===0,panda=index===2,lemur=index===11,forager=silver||panda||lemur
  const group=new T.Group(),look=new T.Vector3()
  scene.add(group)
  const cover=large?max(3.9,tall*2.7):3.1
  const range=min(8.5,7+tall*4)
  // In the three study groves the animal leaves roadside cover as the walker approaches.
  const haze=forager?'8.7,12.':'18.,23.'
  const shadow=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st;varying float d;void main(){st=uv;d=distance(position,cameraPosition);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;varying float d;void main(){float r=distance(st,vec2(.5));gl_FragColor=vec4(.0,.016,.009,.57*smoothstep(${cover.toFixed(2)},${(cover+2).toFixed(2)},d)*(1.-smoothstep(${haze},d))*(1.-smoothstep(.015,.5,r)));}`})
  const rand=(a,b)=>a+(b-a)*Math.random()
  const foot=(x,z)=>height(x,z)+(walk?.17:stone&&abs(x-track(z))<.9?.087:.01)

  // Match the trail's collision volumes. Only test the ray once the animal is in frame.
  function clearView(cam,x,y,z){
    const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,len2=dx*dx+dz*dz
    for(let i=1;i<=8;i++){
      const u=i/9
      if(height(cam.x+dx*u,cam.z+dz*u)>cam.y+dy*u)return false
    }
    for(const stem of stems){
      const sx=stem.x-cam.x,sz=stem.z-cam.z
      const u=(sx*dx+sz*dz)/len2
      if(u>0&&u<1&&(sx-dx*u)**2+(sz-dz*u)**2<stem.r**2)return false
    }
    return true
  }
  function perch(x,y,z,side){
    let end,dist=Infinity
    for(const s of stems){
      const d=(x-s.x)**2+(z-s.z)**2
      if(d<dist&&(s.x-x)*side>.75&&s.r<.24){dist=d;end=s}
    }
    if(!end)return
    const bark=new T.MeshLambertMaterial({color:0x5e4831})
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(x-side*.24,y-.074,z+.065),
      new T.Vector3(x+side*.36,y+.055,z-.13),new T.Vector3(end.x,y-.57,end.z))
    group.add(new T.Mesh(new T.TubeGeometry(curve,12,.036,7),bark))
    const twig=new T.QuadraticBezierCurve3(curve.getPoint(.61),new T.Vector3(x+side*.92,y+.21,z-.41),new T.Vector3(x+side*1.37,y+.59,z-.72))
    group.add(new T.Mesh(new T.TubeGeometry(twig,6,.011,5),bark))
  }
  // Use the same projected canopy as the trail so the coat moves through patches of filtered light.
  const shaded=new Set()
  function canopy(mesh){
    if(!mesh.isMesh||shaded.has(mesh.material))return
    const m=mesh.material
    shaded.add(m)
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-canopy'+cover+haze
    m.onBeforeCompile=(shader,renderer)=>{
      compile.call(m,shader,renderer)
      Object.assign(shader.uniforms,{canopyMap:uniforms.shadows,skyNoise:uniforms.noiseTex,daylight:uniforms.sunlight})
      shader.fragmentShader='uniform sampler2D canopyMap,skyNoise;uniform vec3 daylight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec2 shadeUV=pos.xz-daylight.xz*pos.y;
        float occluder=texture2D(canopyMap,shadeUV/112.+.5).r*32.-8.;
        float canopy=1.-smoothstep(.09,.92,occluder-pos.y);
        float sunPatch=canopy*smoothstep(.31,.61,texture2D(skyNoise,shadeUV*.043).r);
        float d=length(vViewPosition);
        float reveal=(1.-smoothstep(${haze},d))*smoothstep(${cover.toFixed(2)},${(cover+1.8).toFixed(2)},d);
        if(reveal<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
        outgoingLight=mix(outgoingLight,vec3(.022,.041,.026),.19);
        outgoingLight*=mix(vec3(.49,.58,.65),vec3(.98,.95,.82),sunPatch);
        #include <opaque_fragment>`)
    }
  }
  function trail(z){
    const model=bug?insect(T):perches||game?bird(T,type):monkey?primate(T,type):mammal(T,type)
    const {root}=model
    group.add(root)
    if(!bug)root.traverse(canopy)
    const side=water||index===18&&z<0?-1:Math.random()<.5?-1:1
    const sign=Math.sign(z)
    const shoulder=forager?wide+(panda?.08:.28):wide-(large?.29:.12)
    const x0=track(z)+side*(perches?wide*.67:shoulder)
    const y0=height(x0,z)+(bug?1.14:perches?rand(1.42,2.11):0)
    if(perches)perch(x0,y0,z,side)
    const plane=new T.PlaneGeometry(large?1.19:.6,large?2.06:.99,5,5)
    plane.rotateX(-PI*.5)
    const shade=new T.Mesh(plane,shadow)
    group.add(shade);shade.frustumCulled=false
    const a=plane.attributes.position,flat=a.array.slice()
    const offset=rand(0,21),watchDistance=rand(10.5,12.3)
    const across=game||!treeDweller&&(panda||Math.random()<.58)
    const duration=panda?rand(3.4,4):game?rand(3,4.4):large?rand(4,5.7):rand(2.3,3.6)
    const length=panda||lemur?rand(.35,.65):across?rand(.55,1.18):rand(1.16,2.44)
    const end=panda?.29:lemur?.74:silver?.83:across?shoulder*.8:wide*.53-shoulder
    // Target fixed shoots at muzzle or hand height. In Wolong the second patch is uphill.
    const climb=panda?1.65:0
    if(panda||lemur)for(const up of panda?[0,climb]:[0]){
      const vz=z+sign*length-up,vx=track(vz)-side*end
      const sz=vz-(lemur?sign*.054:0),sx=vx-side*(panda?.7:.225)
      const ground=height(sx,sz)-.025
      const bud=makeShoot(T,index,foot(vx,vz)+.24-ground,panda?.04:.032)
      bud.position.set(sx,ground,sz)
      group.add(bud)
    }
    let angle=-side*1.18,elapsed=0,alarm=0,active=false,calm=1
    let startX=x0,startZ=z,escape=0,returning=0
    let uphill=0,feed=0,rest=0,cycle=offset,tracked=false
    function update(t,dt,camera,preset,season){
      const time=t+offset,cam=camera.position
      const distance=Math.hypot(cam.x-x0,cam.z-z)
      root.visible=distance<24||active&&root.position.distanceTo(cam)<24
      shade.visible=root.visible&&!flying
      if(!root.visible){active=tracked=false;elapsed=alarm=returning=feed=rest=0;return}
      const startled=distance<13&&pace>.65||forager&&alarm>0&&!returning&&alarm<1
      calm+=((startled?0:1)-calm)*(1-Math.exp(-dt*(startled?6:1.4)))
      const flee=cover+1.15+min(3,pace*pace*.27)
      if(!active&&distance<watchDistance){active=true;elapsed=0}
      if(active)elapsed+=dt
      if(active&&distance>14&&flying){active=false;elapsed=0}
      if(active&&!flying){
        const canReturn=alarm===1&&calm>.96&&distance>flee+.15
        if(distance>14||canReturn)returning=min(1,returning+dt*.23)
        else returning=max(0,returning-dt*.48)
      }
      let x=x0,y=y0,zz=z,speed=0,flight=0,settled=false
      if(flying){
        const away=distance<(bug?2.9:alarm>.01?flee+.35:flee)
        alarm+=((away?1:0)-alarm)*(1-Math.exp(-dt*(bug?2.8:.85)))
        const glide=bug?1:sin(PI*min(1,elapsed/4))**2
        flight=bug?1:min(1,8*glide+alarm*5)
        x+=side*(alarm*(bug?.42:4.1)-glide*(bug?.69:wide*1.28))+.16*sin(time*2.6)*flight
        y+=max(glide*(bug?.3:.63),alarm*(bug?1.88:5.7))+.144*sin(time*2.8)*flight
        zz+=sign*(alarm*(bug?1.25:3.6)+.53*sin(time*1.65)*flight)
        angle+=dt*3.9*sin(side*(elapsed%26>2?1.38:-1.38)-angle+.27*sin(time))
      }else{
        const progress=max(0,(elapsed-.39)/duration)
        const u=.5-.5*cos(PI*min(1,progress))
        const delta=climb*season-uphill
        if(panda)uphill+=max(-dt*.49,min(dt*.49,delta*(1-Math.exp(-dt*3))))
        zz+=(sign*length-uphill)*u
        x=track(zz)+side*(shoulder-u*(shoulder+end))
        // Leave the path before the walker arrives. Keep the escape on dry ground.
        if(!alarm&&Math.hypot(cam.x-x,cam.z-zz)<flee){
          startX=x-track(zz);startZ=zz;escape=water?-1:Math.sign(startX)||side;alarm=.001
        }
        if(alarm){
          alarm=min(1,alarm+dt*(treeDweller?.47:.35)*(forager&&pace>2?1.55:1))
          const move=.5-.5*cos(PI*alarm)
          zz=startZ+sign*move*2.6
          x=track(zz)+startX+(escape*(wide+2.2)-startX)*move
        }
        if(returning){
          const amount=.5-.5*cos(PI*min(1,returning))
          const lane=(x-track(zz))*(1-amount)+side*shoulder*amount
          zz+=(z-zz)*amount;x=track(zz)+lane
          if(returning>=1){active=false;returning=alarm=elapsed=0}
        }
        const dx=x-root.position.x,dz=zz-root.position.z
        settled=u===1&&!alarm&&!returning&&abs(delta)<.03
        if(dt&&Math.hypot(dx,dz)<.49){
          speed=min(1.75,Math.hypot(dx,dz)/dt)
          if(speed<.025)speed=0
          const faceBud=settled&&(panda||lemur)
          if(speed||faceBud){
            const dyaw=(faceBud?-side*PI*.5:Math.atan2(dx,dz))-angle
            angle+=Math.atan2(sin(dyaw),cos(dyaw))*(1-Math.exp(-dt*6))
          }
        }
        y=foot(x,zz)
      }
      root.rotation.y=angle;root.position.set(x,y,zz)
      if(forager){
        const still=settled?calm:0
        rest+=((preset===3&&!panda?still:0)-rest)*(1-Math.exp(-dt*3))
        const rate=panda?1.12:lemur?(season?.86:1.38):(season?1.4:1.9)
        cycle+=dt*rate
        const dip=min(1,max(0,.8+1.5*sin(cycle)))
        feed+=(still*(1-rest)*dip-feed)*(1-Math.exp(-dt*5))
      }
      const feeding=model.animate(time,speed,flight,calm,feed,rest,-sign*side)
      if(!flying){
        const q=cos(angle),s=sin(angle)
        for(let i=0;i<a.count;i++){
          const x1=x+flat[i*3]*q+flat[i*3+2]*s,z1=zz+flat[i*3+2]*q-flat[i*3]*s
          a.setXYZ(i,x1,foot(x1,z1)+.026,z1)
        }
        a.needsUpdate=true
      }
      const dx=x-cam.x,dz=zz-cam.z,dist=Math.hypot(dx,dz,y+tall*.5-cam.y)
      if(dist<nearest){
        nearest=dist
        pan=(dx*cos(camera.rotation.y)-dz*sin(camera.rotation.y))/max(.1,dist)
        moving=speed>.09;wings=flight>.15&&!bug
        if(!bug&&dist<13){
          if(calm<.68||alarm>.01&&!returning)behavior='alert'
          else if(moving||wings)behavior='moving'
          else behavior=rest>.5?'rest':feeding>.45?'feed':'quiet'
        }
      }
      if(!bug&&(dist<cover-.75||forager&&dist>=13))root.visible=shade.visible=false
      // Allow the animal to finish its stride across the distance threshold.
      const near=dist<range+(tracked?1.6:speed>.09?-1:0)
      tracked=false
      if(!bug&&near&&dist>cover+.9&&root.visible){
        look.set(x,y+tall*.55,zz).project(camera)
        if(abs(look.x)<.95&&abs(look.y)<.9&&look.z<1&&look.z>0&&clearView(cam,x,y+tall*.55,zz))inView=tracked=true
      }
    }
    return update
  }
  let nearest=Infinity,pan=0,moving,wings,seen=false,inView=false,dwell=0,pace=0,behavior=''
  const previous=new T.Vector3(),rotation=new T.Quaternion()
  let started=false
  // Leave the field-study clumps at either end of the path clear of the feeding sites.
  const forward=trail(-rand(13,forager?15.4:17.5))
  const backward=trail(rand(13,panda?13.7:forager?15.4:23))
  return {
    get seen(){return seen},
    get glimpse(){return inView},
    get watching(){return seen?0:dwell},
    get behavior(){return behavior},
    get pan(){return pan},
    get distance(){return nearest},
    update(t,dt,cam,tour=false,preset=0,phase=0){
      const pos=cam.position
      if(started&&dt>0){
        const speed=tour?0:Math.hypot(pos.x-previous.x,pos.z-previous.z)/dt
        pace+=(speed-pace)*(1-Math.exp(-dt*11))
      }
      const quiet=!tour&&pace<.65&&(!started||rotation.angleTo(cam.quaternion)<dt*.8)
      previous.copy(pos);rotation.copy(cam.quaternion);started=true
      inView=false;behavior=''
      nearest=Infinity;pan=0;moving=wings=false
      cam.updateMatrixWorld()
      forward(t,dt,cam,preset,phase);backward(t,dt,cam,preset,phase)
      dwell=!seen&&quiet&&inView?min(1,dwell+min(.1,dt)/1.4):0
      if(dwell>=1)seen=true
      listener(pan,nearest,moving,wings)
    },
    dispose(){
      scene.remove(group)
      const mats=new Set()
      group.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}})
      mats.forEach(m=>{m.map?.dispose();m.dispose()})
    }
  }
}
