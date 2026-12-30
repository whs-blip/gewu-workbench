import {t} from './locale.js'
import * as T from './three.js'
import {terrain,atmosphere} from './habitat.js'
import {buildForest,clamp,rng} from './forest.js'
import {times} from './times.js'
import {encounter} from './fauna.js'
import {stepSound,fieldSound} from './sound.js'
import {makeFieldPlants} from './fieldplants.js'
import {makeWeather} from './weather.js'
import {makeButterfly} from './butterfly.js'
const {sin,cos,exp,PI}=Math
const el=id=>document.getElementById(id)
const canvas=el('scene'), stage=el('stage'), stick=el('stick'), comp=el('compass').getContext('2d')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
function compass(yaw){
  const deg=-yaw*180/PI
  comp.clearRect(0,0,500,88)
  comp.fillStyle='#faffee'
  comp.textAlign='center'
  for(let i=Math.floor(deg/5)-16;i<=Math.ceil(deg/5)+16;i++){
    const x=250+(i*5-deg)*3.4
    if(i%9===0){
      comp.font=i%18?'23px Georgia':'bold 26px Georgia'
      comp.fillText(['N','NE','E','SE','S','SW','W','NW'][(i/9%8+8)%8],x,30)
    }
    comp.fillRect(x,51,i%9?1.8:3,i%9?9:17)
  }
  comp.fillStyle='#ffdf93';comp.beginPath();comp.moveTo(242,81);comp.lineTo(258,81);comp.lineTo(250,68);comp.fill()
}
compass(0)
function pollen(){
  const R=rng(843), geo=new T.BufferGeometry(),p=[]
  for(let j=0;j<260;j++)p.push(R(-8,8),R(0,8),R(-8,8))
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({
    uniforms:{t:{value:0},night:{value:0},size:{value:1}},
    vertexShader:`uniform float t,night,size;varying float a;
    void main(){
      vec3 p=position+vec3(sin(t*.41+position.y)*.37+t*.09,t*.06+.2*sin(t*.66+position.z),.17*sin(t+position.x));
      p=mod(p-cameraPosition+vec3(8.,2.,8.),vec3(16.,8.,16.))-vec3(8.,2.,8.);
      float d=length(p);
      a=(.58+.41*sin(t*1.54+position.x*47.))*smoothstep(.4,1.5,d)*(1.-smoothstep(5.,7.85,d));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+cameraPosition,1.);
      gl_PointSize=size*(1.+night)*clamp(21./d,2.,15.);
    }`,fragmentShader:`varying float a;uniform float night;
    void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.87+.13*night,.54,a*(1.-smoothstep(.02,.49,r)));}`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const obj=new T.Points(geo,mat);obj.frustumCulled=false
  return obj
}

export async function walk(status,discover,studies){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const loader=new T.TextureLoader(),textures={}
  const assets={earth:'earth.jpg',path:'path.jpg',rock:'rock.jpg',leaves:'leaf.png',noiseTex:'noise.png'}
  await Promise.all(Object.entries(assets).map(async([key,url])=>{
    const lite='lite/'+url.split('.')[0]+'.webp'
    const tex=await loader.loadAsync(lite).catch(()=>loader.loadAsync(url))
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=(key==='path'||key==='earth')?4:1
    textures[key]={value:tex}
  }))
  // Keep the uniforms and shared texture objects alive while replacing their mip sources.
  async function refine(){
    if(navigator.connection?.saveData)return
    const images=new T.ImageLoader()
    for(const key of ['leaves','path','earth','rock','noiseTex']){
      const texture=textures[key].value
      if(!texture.image.src.includes('/lite/'))continue
      try{
        const image=await images.loadAsync(assets[key])
        texture.dispose()
        texture.image=image
        texture.needsUpdate=true
        await new Promise(requestAnimationFrame)
      }catch{} // The smaller texture remains usable when the connection drops.
    }
  }
  let refined=false
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(65,1,.035,160)
  cam.rotation.order='YXZ'
  const motes=pollen(),butterflies=[makeButterfly(T),makeButterfly(T,'#ffd557'),makeButterfly(T,'#ffaf27')]
  scene.add(motes,...butterflies.map(b=>b.root))
  const hemi=new T.HemisphereLight(0xf4ffff,0x8a9973,1.87)
  const sun=new T.DirectionalLight(0xffefca,2.27)
  sun.position.set(4,7,3)
  const rim=new T.DirectionalLight(0xfff4cb,1.25)
  rim.position.set(3,4,-6)
  scene.add(hemi,sun,rim)
  const reflected=new T.PerspectiveCamera()
  reflected.rotation.order='YXZ'
  let mirror
  const light={season:{value:0},clock:{value:0},breeze:{value:1},viewport:{value:new T.Vector2()},mirror:{value:null},reflection:{value:0}}
  for(const key in times[0])light[key]={value:times[0][key]}
  const keys=new Set()
  let animals,pace=0,plants,weather,phase=0,marker,target,prior
  let profile,forest,quality=1,step=0,yaw=0,pitch=-.116,joyX=0,joyY=0,drag=null,targetFov=65
  let prev=0,slow=0,frames=0,tour=false,dir=-1,trailZ=0,clock=0,preset=0
  const trailFov=()=>cam.aspect<.8?79:65
  function resize(){
    el('node').hidden=true
    const normalView=targetFov===trailFov()
    cam.aspect=innerWidth/innerHeight
    if(normalView)cam.fov=targetFov=trailFov()
    if(target&&prior.fov>=65)prior.fov=trailFov()
    const px=Math.min(devicePixelRatio,Math.sqrt(2250000/(innerWidth*innerHeight)))*quality
    renderer.setSize(Math.round(innerWidth*px),Math.round(innerHeight*px),false)
    renderer.getDrawingBufferSize(light.viewport.value)
    motes.material.uniforms.size.value=px*innerHeight/850
    cam.updateProjectionMatrix()
  }
  addEventListener('resize',resize);resize()
  function lightAt(index){
    preset=index
    const v=atmosphere(times[index],profile)
    const {lightHue,shadeHue,skyHue,bright}=v
    scene.fog=new T.FogExp2(new T.Color().setRGB(...skyHue,T.SRGBColorSpace).multiplyScalar(bright*.58),v.fog*1.42)
    hemi.color.setRGB(...shadeHue)
    hemi.intensity=1.65*bright
    sun.color.setRGB(...lightHue)
    sun.intensity=1.58*bright*bright
    sun.position.fromArray(profile.sunlight)
    rim.color.copy(sun.color)
    rim.intensity=.89*bright
    for(const k in v)light[k].value=v[k]
    light.breeze.value=profile.alpine?1.32:profile.garden?.56:.9
    motes.material.uniforms.night.value=+(index===3)
  }
  let cue=false
  function followLabel(pause){
    cue=pause
    el('follow').querySelector('span').textContent=pause?t('驻足静观','Pause to look'):tour?t('停止漫游','Stop walk'):t('随蝶漫游','Follow the butterfly')
    el('follow').querySelector('use').setAttribute('href',pause?'#wave':tour?'#stop':'#fly')
    el('follow').classList.toggle('pause',pause)
  }
  function follow(enabled){
    if(enabled)endStudy()
    if(tour===enabled)return
    tour=enabled
    if(tour){
      trailZ=cam.position.z
      if(Math.abs(cam.position.x-profile.track(trailZ))>profile.wide){
        cam.position.x=profile.track(trailZ)
        cam.position.y=profile.height(cam.position.x,trailZ)+1.52
      }
      dir=trailZ < -25?1:-1;targetFov=trailFov()}
    el('follow').setAttribute('aria-pressed',tour)
    followLabel(false)
    el('hints').style.opacity=tour?0:1
  }
  function phaseAt(value){
    phase=value
    node.hidden=true
    rest=0
  }
  function endStudy(){
    if(!target)return
    target=null
    el('lens').hidden=true
    stage.classList.remove('studying')
    cam.position.copy(prior.pos)
    yaw=prior.yaw;pitch=prior.pitch;targetFov=prior.fov
    cam.fov=targetFov;cam.updateProjectionMatrix()
    keys.clear();rest=0
  }
  function focus(kind,near=false){
    follow(false)
    keys.clear();releaseStick();drag=null
    if(!target)prior={pos:cam.position.clone(),yaw,pitch,fov:targetFov}
    target=near&&marker?.kind===kind?marker:plants.points.find(p=>p.kind===kind)
    if(!near)cam.position.set(0,profile.height(0,0)+(profile.walk?1.69:1.52),0)
    node.hidden=trace.hidden=true
    stage.classList.add('studying')
  }
  const spans={joint:[1.65,1.65],sheath:[1.88,2.9],lower:[1.88,2.2],upper:[1.1,1.65],ground:[1.88,2.2],bud:[1.24,1.24]}
  function framePlant(dt){
    const d=point.copy(target).sub(cam.position),tall=cam.aspect<.85
    const ease=reduce?1:1-exp(-dt*6.5)
    const angle=Math.atan2(-d.x,-d.z)-yaw
    yaw+=Math.atan2(sin(angle),cos(angle))*ease
    const span=spans[target.kind][phase]
    const scale=span/Math.min(1,cam.aspect*1.36)
    targetFov=clamp(360/PI*Math.atan(scale/(2*d.length())),8,72)
    const offset=Math.atan(Math.tan(targetFov*PI/360)*(tall?.37:innerHeight<550?.33:.22))
    pitch+=(Math.atan2(d.y,Math.hypot(d.x,d.z))-offset-pitch)*ease
    if(reduce){cam.fov=targetFov;cam.updateProjectionMatrix()}
  }
  function moveToStart(){
    endStudy()
    follow(false)
    cam.position.set(0,profile.height(0,0)+(profile.walk?1.69:1.52),0)
    step=pace=rest=0
    el('node').hidden=true
    keys.clear()
    yaw=profile.yaw;pitch=profile.pitch
    cam.rotation.set(pitch,yaw,0,'YXZ')
    cam.fov=targetFov=trailFov();cam.updateProjectionMatrix()
    compass(yaw)
  }
  function enter(id,record,season=0){
    endStudy()
    marker=null
    phaseAt(season)
    plants?.dispose()
    weather?.dispose()
    light.season.value=phase
    motes.visible=id!==2&&id!==11
    animals?.dispose()
    if(forest){scene.remove(forest.group);forest.dispose()}
    profile=terrain(id,record)
    forest=buildForest(id,profile,textures,light)
    scene.add(forest.group)
    plants=studies[id]?makeFieldPlants(T,scene,profile,forest):null
    weather=plants?makeWeather(T,scene,profile,light):null
    animals=encounter(T,scene,profile,id,forest)
    node.querySelector('span').textContent=t('观察竹节','Bamboo node')
    if(plants)node.removeAttribute('aria-haspopup')
    else node.setAttribute('aria-haspopup','dialog')
    if(forest.surface){
      mirror??=new T.WebGLRenderTarget(512,320)
      light.mirror.value=mirror.texture
    }
    clock=0
    moveToStart()
    lightAt(preset)
    prev=0
    firstFrame=true
  }
  function down(e){
    if(e.metaKey||e.altKey||e.ctrlKey||document.querySelector('dialog[open]'))return
    if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','PageUp','PageDown','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){
      e.preventDefault();endStudy();keys.add(e.code);follow(false)
    }
    if(e.code==='KeyZ'&&!e.repeat)canvas.ondblclick()
    if(e.code==='KeyR')moveToStart()
    if(e.code==='KeyF'&&!e.repeat)follow(!tour)
    if(e.code==='Escape'){endStudy();follow(false)}
  }
  addEventListener('keydown',down)
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',()=>{keys.clear();drag=null;releaseStick()})
  canvas.onpointerdown=e=>{
    endStudy();follow(false);drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const m=cam.fov*.019/Math.min(innerHeight,innerWidth)
    yaw+=(e.clientX-drag.x)*m
    pitch=clamp(pitch+(e.clientY-drag.y)*m,-1.38,1.5)
    drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onpointerup=canvas.onpointercancel=()=>drag=null
  canvas.onwheel=e=>{if(target)return;targetFov=clamp(targetFov+e.deltaY*.035,21,80)}
  canvas.ondblclick=()=>{if(target)return;targetFov=targetFov<50?trailFov():29}
  function joystick(e){
    const b=stick.getBoundingClientRect(), x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
    const d=Math.max(Math.hypot(x,y),32)
    joyX=x/d;joyY=-y/d
    stick.firstElementChild.style.transform='translate('+joyX*29+'px,'+(-joyY*29)+'px)'
  }
  function releaseStick(){joyX=joyY=0;stick.firstElementChild.style.transform=''}
  stick.onpointerdown=e=>{follow(false);stick.setPointerCapture(e.pointerId);joystick(e)}
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))joystick(e)}
  stick.onpointerup=stick.onpointercancel=releaseStick
  el('follow').onclick=()=>follow(!tour)
  const held=(a,b)=>+(keys.has(a)||keys.has(b))
  let introduced=false
  function travel(dt){
    const {track,height}=profile, pos=cam.position
    const x0=pos.x,z0=pos.z
    if(target)framePlant(dt)
    else if(tour){
      const speed=cue?.22:1.04
      trailZ+=dir*dt*speed
      if(Math.abs(trailZ)>34){trailZ=34*Math.sign(trailZ);dir*=-1}
      pos.z+=(trailZ-pos.z)*(1-exp(-dt*4))
      pos.x+=(track(trailZ)-pos.x)*(1-exp(-dt*2.7))
      const target=trailZ+dir*2.9
      const angle=Math.atan2(pos.x-track(target),pos.z-target)-yaw
      yaw+=Math.atan2(sin(angle),cos(angle))*(1-exp(-dt*2.45))
      pitch+=((height(track(target),target)-height(pos.x,pos.z))*.19-(cam.aspect<.8?.123:.088)-pitch)*(1-exp(-dt*2))
      step+=dt*speed*4
      pace+=dt*speed
    }else{
      yaw+=(keys.has('KeyQ')-keys.has('KeyE'))*dt*1.35
      pitch=clamp(pitch+(keys.has('PageUp')-keys.has('PageDown'))*dt,-1.38,1.5)
      const f=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+joyY
      const r=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+joyX
      if(f||r){
        const speed=dt*(held('ShiftLeft','ShiftRight')?3.65:1.75)/Math.max(1,Math.hypot(f,r))
        pos.x+=speed*(cos(yaw)*r-sin(yaw)*f)
        pos.z+=speed*(-sin(yaw)*r-cos(yaw)*f)
        for(const tree of forest.stems){
          const x=pos.x-tree.x,z=pos.z-tree.z,r=tree.r+.24
          if(x*x+z*z<r*r){
            const d=Math.hypot(x,z)||1
            pos.x=tree.x+x*r/d;pos.z=tree.z+z*r/d
          }
        }
        pos.x=clamp(pos.x,-12,12);pos.z=clamp(pos.z,-36,36)
        step+=speed*4.4
        pace+=speed
      }
    }
    if(pace>.72){
      pace=0;stepSound()
      if(!introduced&&profile.id>=0){
        introduced=true
        status(t('听见动静时，停下脚步，静静看一会儿。','Hear a rustle? Pause and watch the undergrowth.'))
      }
    }
    if(profile.water)pos.x=Math.min(pos.x,profile.bank(pos.z)-.24)
    const y=height(pos.x,pos.z)+(profile.walk?1.69:1.52)+(!reduce?.025*sin(step):0)
    pos.y+=(y-pos.y)*(1-exp(-dt*12))
    cam.rotation.set(pitch,yaw,0,'YXZ')
    const known=animals.seen
    animals.update(clock,dt,cam,tour||!!target,preset,phase)
    const pause=tour&&profile.id>=0&&animals.glimpse&&!animals.seen
    if(pause!==cue)followLabel(pause)
    fieldSound(phase,dt?Math.hypot(pos.x-x0,pos.z-z0)/dt:0,animals.behavior,animals.pan,animals.distance)
    observe(dt)
    if(!known&&animals.seen&&profile.id>=0)discover(profile.id,animals.behavior)
    compass(yaw)
    if(Math.abs(targetFov-cam.fov)>.02){cam.fov+=(targetFov-cam.fov)*(1-exp(-dt*10));cam.updateProjectionMatrix()}
  }
  const trace=el('observing'),node=el('node'),point=new T.Vector3()
  let rest=0
  function observe(dt){
    const progress=profile.id<0?0:animals.watching
    if(progress)trace.style.setProperty('--progress',360*progress+'deg')
    if(trace.hidden!==!progress)trace.hidden=!progress
    const still=!target&&!tour&&!drag&&!keys.size&&!joyX&&!joyY&&!progress&&
      Math.abs(targetFov-cam.fov)<.03&&(plants||profile.id===3)
    if(!still){
      rest=0
      if(!node.hidden)node.hidden=true
      return
    }
    rest+=dt
    if(rest<1.25||!node.hidden)return
    cam.updateMatrixWorld()
    let best=0
    for(const ring of plants?.points||forest.nodes){
      const distance=point.copy(ring).distanceTo(cam.position)
      if(distance<.5||distance>9.5)continue
      point.project(cam)
      if(point.z<0||point.z>1||Math.abs(point.x)>.89)continue
      if(plants){
        if(point.y>(innerHeight<550?.4:.57)||point.y<(innerHeight<550?-.16:cam.aspect<.9?-.3:-.45))continue
      }else if(Math.abs(point.x)<.2||point.y<-.2||point.y>.42)continue
      const score=(ring.r||1)/distance
      if(score<=best)continue
      best=score
      marker=ring
      if(plants)node.querySelector('span').textContent=studies[profile.id].items[ring.kind].label
      node.style.left=50*(1+point.x)+'%'
      node.style.top=50*(1-point.y)+'%'
      node.classList.toggle('west',point.x>0)
    }
    node.hidden=!best
    rest=0
  }
  function wingbeat(dt){
    butterflies.forEach(({root,flap},i)=>{
      root.visible=tour||i>0
      if(!root.visible)return
      const a=clock*(i===0?.94:.75)+i*13.7
      const z=tour?trailZ+dir*(1.25+i*2.8+.25*sin(a*1.52)):-(8+i*6.71+profile.seed%5)+1.84*sin(a*.47)
      const x=profile.track(z)+.24*cos(a*1.51)+.43*sin(a*.82+1)
      const y=profile.height(x,z)+1.36+.22*sin(a*2.34)+.12*cos(a*3.15)
      const point=new T.Vector3(x,y,z)
      if(root.position.distanceToSquared(point)>12)root.position.copy(point)
      else root.position.lerp(point,1-exp(-dt*7))
      root.rotation.set(.29+.25*sin(2*a),(tour?(dir>0?PI:0):a*.97)+.68*cos(a*1.37),.29*sin(a*1.18),'YXZ')
      root.scale.setScalar(i?.65:.92)
      flap(clock+i,i?1.06:.88)
    })
  }
  // Mirror the forest across the water level. Clip submerged fragments in the landscape shaders.
  function riverView(){
    const water=forest.surface
    reflected.projectionMatrix.copy(cam.projectionMatrix)
    reflected.position.copy(cam.position);reflected.position.y=-.32-cam.position.y
    reflected.rotation.set(-pitch,yaw,0,'YXZ')
    water.visible=false
    light.reflection.value=1
    renderer.setRenderTarget(mirror)
    renderer.render(scene,reflected)
    renderer.setRenderTarget(null)
    light.reflection.value=0
    water.visible=true
  }
  let firstFrame=false
  function frame(now){
    requestAnimationFrame(frame)
    if(document.hidden||document.querySelector('dialog[open]')||!forest){prev=0;return}
    const elapsed=prev?(now-prev)/1000:0
    if(elapsed&&elapsed<.015)return
    const dt=Math.min(.14,elapsed)
    prev=now
    if(elapsed>.04)slow++
    if(++frames===32){
      if(slow>15&&quality>.7){quality*=.8;resize()}
      frames=slow=0
    }
    clock+=dt*(reduce&&!tour?.1:1)
    light.clock.value=clock; motes.material.uniforms.t.value=clock
    light.season.value+=(phase-light.season.value)*(reduce?1:1-exp(-dt*2.7))
    plants?.update(clock,dt,phase)
    travel(dt);wingbeat(dt)
    weather?.update(clock,dt,cam,preset,phase,reduce)
    if(forest.surface)riverView()
    renderer.render(scene,cam)
    if(firstFrame){firstFrame=false;stage.classList.add('ready')
      if(!refined){refined=true;requestAnimationFrame(refine)}
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stage.classList.remove('ready');status(t('三维画面暂停，正在恢复','Restoring the 3D scene…'))})
  canvas.addEventListener('webglcontextrestored',()=>firstFrame=true)
  requestAnimationFrame(frame)
  return {enter,lightAt,moveToStart,follow,phaseAt,focus,endStudy,marker:()=>marker?.kind,sighted:()=>animals.seen}
}
