const scores=['bamboo','islands','savanna','andes','woodland','orbit']
export const trackNames=['竹梢晨雾','雨林潮汐','高原回声','山谷来信','林间微光','地球轨道']
export const trackNamesEn=['Morning Mist','Rainforest Tides','Highland Echoes','Letters from the Valley','Woodland Light','Earth Orbit']
export function region(id,g){
  if(id>=0)return [0,0,0,0,0,1,1,1,2,2,2,2,3,3,3,4,4,4,4,4,1,1,1][id]
  if(g.lon< -30)return g.lat>26?4:3
  if(g.lon<55&&g.lat<35)return 2
  return g.lat>25?0:1
}
export const calls=new Set('panda macaque magpie longtail peacock plantain macaw deer douglas red parakeet pheasant kookaburra iiwi'.split(' '))
const cache=new Map()
let ac,musicBus,fxBus,noise,wind,windFilter,water,forest,tune,voice,timer,animalBus,animalPan
let regionId=0,orbit=false,type='',phase=0,currentSong=-1,nextCall=0,near=0,moveAt=0,ambientTime=0
let river=false,alpine=false,dry=false,path='',foot=1,encounter=0
let site=0,field,fieldTimer,lastStep=-Infinity
let season=0,listening=true,alarmed=false,nextRustle=0
const study=()=>site===0||site===2||site===11
let levels=[0,0],request=0
const song=()=>orbit?5:regionId
const now=()=>ac.currentTime
function gain(to,volume){
  const g=ac.createGain()
  g.gain.value=volume;g.connect(to)
  return g
}
function sample(file){
  if(!cache.has(file)){
    const load=fetch(file).then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b))
    cache.set(file,load)
    load.catch(()=>cache.delete(file))
    if(cache.size>6)cache.delete(cache.keys().next().value)
  }
  return cache.get(file)
}
function play(buf,node,loop=false){
  const src=ac.createBufferSource()
  src.buffer=buf;src.loop=loop;src.connect(node);src.start()
  return src
}
function panner(side,to=fxBus){
  const p=ac.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,side));p.connect(to)
  return p
}
function pulse(freq,to,duration,level,wait=0,side=0){
  const osc=ac.createOscillator(),env=gain(panner(side),0),t=now()+wait
  osc.frequency.setValueAtTime(freq,t)
  osc.frequency.exponentialRampToValueAtTime(to,t+duration)
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(level,t+.012)
  env.gain.exponentialRampToValueAtTime(.00001,t+duration)
  osc.connect(env);osc.start(t);osc.stop(t+duration)
}
function brush(hz,duration,level,to,delay=0,q=.84,end=hz){
  const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),t=now()+delay
  const env=gain(to,0)
  src.buffer=noise;filter.type='bandpass';filter.frequency.setValueAtTime(hz,t);filter.Q.value=q
  if(end!==hz)filter.frequency.exponentialRampToValueAtTime(end,t+duration*.62)
  env.gain.setValueAtTime(0,t)
  env.gain.linearRampToValueAtTime(level,t+duration*.17)
  env.gain.exponentialRampToValueAtTime(.00001,t+duration)
  src.connect(filter).connect(env);src.start(t,Math.random()*(noise.duration-duration));src.stop(t+duration)
}
function weather(){
  if(ac.state!=='running'||!field)return
  const t=now(),r=Math.random
  // Footfalls mask fine sounds. Leave room for nearby animal calls.
  const still=t-lastStep>1.12
  if(study()&&listening!==still){listening=still;ambience()}
  field.gain.setTargetAtTime((still?1:.58)*(1-near*.35),t,.29)
  let air=alpine?.075:.041
  if(site===0&&season)air=.064
  if(site===2)air=season?.092:.052
  wind.gain.setTargetAtTime(air*(1+.31*Math.sin(t*.45)+.2*Math.sin(t*1.03)),t,.54)
  if(river)water.gain.setTargetAtTime(.036+.008*Math.sin(t*1.24),t,.34)
  if(t>=nextCall&&near>.075&&calls.has(type)&&!document.querySelector('dialog[open]'))call()
  if(t<ambientTime)return
  ambientTime=t+(site===11&&!season?.65+r()*1.35:1.8+r()*3)
  const side=r()*1.8-.9,out=panner(side,field)
  if(site===0){
    // Anji. A single gust crosses the canopy, lifting leaves in its wake.
    out.pan.setValueAtTime(side,t)
    out.pan.linearRampToValueAtTime(-side*.69,t+1.56)
    brush(760,2.45,season?.084:.047,out,0,.92,season?2300:1380)
    for(let i=0;i<(season?7:3);i++)brush(2400+r()*2850,.11+r()*.34,.015+r()*.026,out,.19+i*.154+r()*.11,1.8)
    if(still)brush(630+r()*260,.097,.17,out,.54+r()*.68,5,540)
  }else if(site===2){
    // Wolong. Wind rises from the valley and brushes the firs overhead.
    brush(225,3.8,season?.164:.092,out,0,1.44,season?605:370)
    brush(530,2.84,season?.08:.047,panner(-side,field),.42,1.5,860)
    if(still)brush(1960,.62,.043,out,.9+r(),1.3,1030)
  }else if(site===11){
    // Ranomafana. A wet canopy with scattered, differently sized drops.
    brush(2900,2.1,season?.014:.043,out,0,.62,1660)
    const drops=season?1:still?4:2
    for(let i=0;i<drops;i++){
      const leaf=panner(r()*1.8-.9,field),delay=r()*1.08,k=.74+r()*.72
      brush(3450*k,.024,.069,leaf,delay,1.3)
      brush(620*k,.089,.186,leaf,delay+.004,6,1760*k)
    }
  }else{
    brush(dry?3100:1250+regionId*230,.93+r(),.032,out)
    if(river)brush(2150+r()*1200,.47+r(),.026,panner(.32+.37*r(),field))
    if(alpine)brush(370+100*r(),3.8,.053,panner(-side,field))
  }
  if((phase>=2&&!alpine||regionId===1||regionId===3||site===11)&&r()<.53){
    const hz=3890+r()*1950
    for(let i=0;i<4;i++)brush(hz,.092,.026,out,.078*i+r()*.014,17,hz*1.07)
  }
}
function syncField(reset=false){
  const active=levels[0]&&!orbit&&!document.hidden
  if(field&&(!active||reset)){
    // Silence old delayed gusts and droplets even if the context is about to sleep.
    field.gain.setTargetAtTime(0,now(),.035)
    field=null
    clearInterval(fieldTimer)
  }
  if(active&&!field){
    ambientTime=nextRustle=0;lastStep=-Infinity;alarmed=false
    field=gain(fxBus,1)
    fieldTimer=setInterval(weather,480)
  }
}
function init(){
  ac=new AudioContext()
  musicBus=gain(ac.destination,0);fxBus=gain(ac.destination,0)
  noise=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate)
  const d=noise.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  animalPan=panner(0);animalBus=gain(animalPan,0)
  windFilter=ac.createBiquadFilter()
  wind=gain(fxBus,0)
  windFilter.connect(wind);play(noise,windFilter,true)
  const stream=ac.createBiquadFilter()
  stream.type='bandpass';stream.frequency.value=1430;stream.Q.value=.58
  water=gain(panner(.47),0)
  stream.connect(water);play(noise,stream,true)
  document.addEventListener('visibilitychange',()=>{
    syncField()
    if(document.hidden)ac.suspend()
    else if(levels.some(Boolean))ac.resume()
  })
}
async function mix(){
  if(!ac)return
  windFilter.frequency.setTargetAtTime(alpine?370:dry?855:530,now(),.35)
  wind.gain.setTargetAtTime(orbit?0:alpine?.075:.041,now(),.25)
  water.gain.setTargetAtTime(river&&!orbit?.036:0,now(),.32)
  const jobs=[]
  if(levels[0]&&!forest&&!orbit)jobs.push(sample('forest.mp3').then(buf=>{
    if(!forest){
      const g=gain(fxBus,0);forest={g,src:play(buf,g,true)}
      ambience()
    }
  }))
  ambience()
  const index=song()
  if(index!==currentSong&&levels[1]){
    currentSong=index
    const ticket=++request
    if(tune?.index===index){await Promise.all(jobs);return}
    jobs.push(sample('score/'+scores[index]+'.mp3').then(buf=>{
      if(ticket!==request)return
      if(tune){
        tune.g.gain.setTargetAtTime(0,now(),.47)
        tune.src.stop(now()+2.4)
      }
      const g=gain(musicBus,0)
      tune={index,g,src:play(buf,g,true)}
      g.gain.setTargetAtTime(.67,now(),.51)
    }).catch(err=>{if(ticket===request){currentSong=-1;throw err}}))
  }
  await Promise.all(jobs)
}
function ambience(){
  if(!forest)return
  forest.src.playbackRate.setTargetAtTime([1,.94,1.09,.97,1.03][regionId],now(),.22)
  const birds=site===2?.24:site===11?.39:1
  forest.g.gain.setTargetAtTime(orbit?0:birds*[.64,.45,.21,.043][phase]*(listening?1:.52),now(),.38)
}
export async function volume(fx,music){
  levels=[fx,music]
  if(!ac&&!fx&&!music)return
  if(!ac)init()
  if(!fx)quiet()
  syncField()
  clearTimeout(timer)
  if(!fx&&!music)timer=setTimeout(()=>ac.suspend(),380)
  else if(!document.hidden)await ac.resume()
  fxBus.gain.setTargetAtTime(levels[0],now(),.06)
  musicBus.gain.setTargetAtTime(levels[1],now(),.08)
  await mix()
}
function quiet(){
  encounter++;near=0
  animalBus.gain.setTargetAtTime(0,now(),.018)
  if(voice){voice.stop(now()+.09);voice=null}
}
function transition(){
  if(!ac)return
  quiet()
  moveAt=0
  syncField(true)
  mix().catch(()=>{})
}
export function sceneSound(index,animal,siteId){
  type=animal;regionId=index;site=siteId
  season=0;listening=true
  river=[7,12,20,21].includes(siteId)
  dry=[6,8,20].includes(siteId)
  alpine=[2,8,9,10,14].includes(siteId)
  path=siteId===22?'wood':[1,4,7,17,18].includes(siteId)?'stone':'earth'
  transition()
}
export function hour(index){phase=index;ambience()}
export function orbitSound(on){
  orbit=on;transition()
  if(!ac||!levels[0])return
  pulse(on?168:72,on?46:154,1.85,.091)
  brush(on?914:565,1.46,.13,panner(on?-.2:.4))
}
export function lockSound(){
  if(!ac||!levels[0])return
  pulse(610,590,.2,.045);pulse(920,893,.35,.028,.065)
}
async function call(){
  nextCall=now()+18+Math.random()*23
  if(voice)return
  const ticket=encounter
  const clip=await sample('calls/'+type+'.mp3').catch(()=>null)
  if(!clip||ticket!==encounter||voice||!near||document.querySelector('dialog[open]'))return
  const src=voice=play(clip,gain(animalBus,.34))
  src.onended=()=>{if(src===voice)voice=null}
}
export function listener(side,distance,moving,flying){
  if(!ac||orbit||!levels[0])return
  if(distance>=16){
    if(near)quiet()
    return
  }
  if(!near)nextCall=now()+1.7+Math.random()*4
  near=Math.min(1,3/Math.max(1,distance))*Math.min(1,(16-distance)/6)
  animalBus.gain.setTargetAtTime(near,now(),.035)
  animalPan.pan.setTargetAtTime(Math.max(-1,Math.min(1,side)),now(),.04)
  if(now()<moveAt||(!moving&&!flying))return
  moveAt=now()+(flying?.185:.41)
  brush(flying?965:1220,flying?.22:.33,flying?.15:.068,animalBus)
  if(!flying)brush(135,.16,.11,animalBus)
}
export function fieldSound(stage,speed,behavior,pan,distance){
  if(!study())return
  if(stage!==season){
    season=stage
    if(field)syncField(true)
  }
  if(!field||ac.state!=='running')return
  const t=now(),r=Math.random
  if(speed>.45)lastStep=t
  const startled=behavior==='alert'&&!alarmed
  alarmed=behavior==='alert'
  if(distance>=12||(!startled&&(behavior!=='feed'||t<nextRustle)))return
  const out=panner(pan,field),level=Math.min(1,(12-distance)/8),k=.84+.32*r()
  nextRustle=t+1.6+2.2*r()
  if(startled){
    brush(960*k,.52,.17*level,out,0,.94,2900*k)
  }else if(site===0){
    // Two close scratches through the leaf litter.
    brush(2670*k,.23,.093*level,out,0,1.1,990)
    brush(2140*k,.19,.072*level,out,.15+.12*r(),1.2,870)
  }else if(site===2){
    // A stalk gives way, then tears lengthwise.
    brush(530*k,.088,.28*level,out,0,2.3,280)
    brush(1800*k,.39,.092*level,out,.037,1.5,3460)
  }else{
    brush(3210*k,.34,.074*level,out,0,1.4,1800)
    brush(1400*k,.078,.12*level,out,.13+.1*r(),2.1)
  }
}
export function stepSound(){
  if(!ac||!levels[0]||orbit)return
  lastStep=now()
  const side=(foot*=-1)*.13,k=.91+.18*Math.random(),out=panner(side)
  if(path==='wood'){
    pulse(186*k,118*k,.19,.082,0,side)
    brush(587*k,.11,.143,out)
  }else if(path==='stone'){
    brush(488*k,.102,.185,out)
    brush(2580*k,.065,.092,out,.024)
  }else if(site===2){
    brush(228*k,.27,.15,out)
    brush(1860*k,.24,.074,out,.027,1.6,3380*k)
  }else if(site===11){
    brush(173*k,.27,.16,out)
    if(season)brush(2110*k,.21,.071,out,.025)
    else brush(490*k,.16,.13,out,.036,1.22,905*k)
  }else{
    brush(177*k,.23,.17,out)
    brush((dry?2910:1750)*k,.23,dry?.088:.072,out,.02)
  }
}
