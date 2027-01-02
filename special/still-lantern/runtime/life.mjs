import * as T from './three.webgpu.js'
import {Carve} from './craft.mjs'
import {seed,timeScale,localStep} from './field.mjs'
const {sin,cos,PI}=Math
// The primaries have a curved vane with a central ridge. The second joint lags the upper arm.
function heron(near){
 const body=new Carve(),grey=0x9faead,light=0xe5e2d7,dark=0x263241,ink=0x111d2a,ash=0x788996
 const quill=(b,base,tip,w,col,bend=0)=>{
  b.patch(near?4:2,near?8:4,(u,v)=>{
   const h=u*2-1,shape=Math.pow(.001+sin((.17+.83*v)*PI),.39)
   return base.map((x,i)=>x+(tip[i]-x)*v+shape*(h*w[i]+(i===1?(.007*(1-Math.abs(h))+bend*v):0)))
  },col,7)
 }
 body.sweep([[-.44,.033,0,.004],[-.31,.022,0,.072,.075],[-.125,.01,0,.126,.139],[.054,-.011,0,.139,.135],[.218,-.018,0,.108,.102],[.31,.01,0,.066],[.31,.041,0,.018]],grey,7,near?18:10,near?21:12)
 body.sweep([[.096,-.035,0,.058],[.23,-.052,0,.105],[.347,-.049,0,.088],[.405,.014,0,.07],[.355,.095,0,.055],[.296,.154,0,.046],[.365,.217,0,.042],[.487,.238,0,.053],[.563,.237,0,.054],[.615,.233,0,.025]],light,7,near?18:10,near?36:22)
 for(let j=-3;j<=3;j++)quill(body,[-.19,.048,.027*j],[-.529+Math.abs(j)*.021,.026,.04*j],[0,0,.043],j%2?ash:dark,.015)
 for(const s of [-1,1]){
  // Folded neck, swept black eye stripe and two free crown plumes.
  body.sweep([[.355,.216,.036*s,.001],[.45,.252,.041*s,.017],[.53,.256,.048*s,.02],[.582,.245,.038*s,.01]],ink,7,6,9)
  body.sweep([[.418,.261,.024*s,.012],[.315,.253,.03*s,.009],[.217,.269,.05*s,.004],[.134,.284,.053*s,.0001]],dark,7,5,9)
  body.egg([.55,.247,.051*s],[.015,.015,.006],0xffbd2d,7)
  if(near){
   body.egg([.554,.248,.057*s],[.008,.008,.003],0x11111c,0)
   body.egg([.558,.252,.06*s],[.0023,.0023,.0019],0xffffff,7)
   for(let j=0;j<6;j++){
    const x=.28-.06*j
    body.sweep([[x,-.026,.1*s,.006],[x-.07,-.074,.12*s,.012],[x-.138,-.095,.097*s,.0003]],j<2?ink:light,7,4,6)
   }
   for(let j=0;j<8;j++)quill(body,[.292,-.058,s*(.052+j*.006)],[.202-j*.025,-.15+.009*sin(j*4),s*(.06+j*.008)],[.018,.022,0],j%3?light:grey,-.012)
  }
  const z=s*.05
  body.sweep([[-.12,-.049,z,.026],[-.338,-.06,z,.012],[-.46,-.064,z*1.2,.009],[-.57,-.055,z*1.24,.014],[-.619,-.053,z*1.27,.009],[-.793+s*.037,-.034,z*1.31,.007]],0x584737,0,7,12)
  for(let j=-1;j<=1;j++)body.sweep([[-.788+s*.037,-.034,z*1.31,.006],[-.856+s*.037,-.046+j*.014,z*1.4+j*.012,.004],[-.933+s*.037,-.062+j*.018,z*1.6+j*.015,.0001]],dark,0,4,4)
 }
 body.sweep([[.565,.24,0,.024,.03],[.625,.236,0,.022,.018],[.796,.234,0,.008,.008],[.889,.231,0,.0002]],0xf2ae36,7,7,9)
 body.sweep([[.574,.223,0,.012,.026],[.679,.22,0,.008,.017],[.878,.23,0,.001]],0xb06b24,7,6,6)
 const wings=[]
 for(const s of [-1,1]){
  const b=new Carve(),tip=new Carve()
  const at=(t,f,raise=0)=>[.176+.144*sin(t*PI)-.15*t*t-(.357-.11*t)*f,.116*sin(PI*t)-.046*t*t+.041*sin(f*PI)-.064*f+raise,s*(.044+.86*t)]
  b.patch(near?18:11,7,(u,v)=>at(.61*u,v),grey,7)
  tip.patch(near?16:10,6,(u,v)=>at(.58+.42*u,v),ash,7)
  for(let i=0;i<20;i++){
   const t=i/19,d=Math.max(0,(t-.51)/.49),origin=at(t,.31)
   const end=[-.383+.065*sin(t*PI)-.087*sin(PI*d)+d**3*.328,-.03+.146*sin(t*PI)-.139*d*d,s*(.058+.865*t+.316*d**1.35)]
   quill(t<.6?b:tip,origin,end,[.068*d*d,.009,.071*s],i>9?(i%2?ink:dark):i%2?0x455562:0x364753,-.041)
  }
  for(let row=0;row<(near?3:1);row++)for(let i=0;i<18;i++){
   const t=(i+.27*row)/18,edge=.97-.24*row
   const base=at(t,.04,.009+row*.004),end=at(t,edge,.011)
   end[0]-=.097;end[2]+=s*.046
   quill(t<.6?b:tip,base,end,[.012,.007,.048*s],row===0?(i%3?ash:0x8799aa):i%4?grey:light,.018)
  }
  const hinge=[.144,.089,.545*s]
  const g=tip.geometry()
  g.translate(...hinge.map(v=>-v))
  wings.push([b.geometry(),g,hinge])
 }
 return [body.geometry(),...wings]
}
export function makeLife(scene,mat,studio){
 const rand=seed(953),hero=heron(true),flock=heron(false),birds=[],reeds=[]
 function bird(x,y,z,size,turn,a){
  const lead=!!studio&&!birds.length,close=birds.length<4
  const joint=i=>[studio['wing'+i],studio['tip'+i],[0,0,0]]
  const [body,left,right]=lead?[studio.heron,joint(0),joint(1)]:close?hero:flock
  const o=new T.Mesh(body,mat);o.name=close?'苍鹭':'远雁'
  scene.add(o);o.position.set(x,y,z);o.scale.setScalar(size);o.rotation.set(close?.294:.17,turn,close?-.038:.04)
  function mount([arm,hand,at]){
   const wing=new T.Mesh(arm,mat),outer=new T.Mesh(hand,mat)
   outer.position.set(...at);wing.add(outer);return wing
  }
  const l=mount(left),r=mount(right)
  if(lead){o.rotation.set(0,0,0);o.position.set(1.247,3.547,2.178);o.scale.setScalar(1)}
  else{l.rotation.y=-.14;r.rotation.y=-.07}
  o.add(l,r);birds.push({o,l,r,a,turn,lead})
 }
 bird(.76,4.02,1.76,.86,-.16,1.14)
 bird(-2.31,4.54,-4.68,.79,2.47,-.6)
 bird(2.43,4.55,-13.3,.84,.47,.71)
 bird(-3.01,3.8,-21.25,.9,-.14,2.6)
 for(let i=0;i<13;i++){
  const j=i-6
  bird(j*1.54,6.49+rand()*.76,-33.4-1.37*Math.abs(j),.7+rand()*.35,-.81,rand()*6)
 }
 for(const [x,z] of [[-1.84,4.55],[1.62,3.12],[-2.15,-5.22],[2.8,-15.79],[-3.87,-23.4],[3.26,-22.6]]){
  for(let i=0;i<4;i++){
   const b=new Carve()
   for(let j=0;j<10;j++){
    const dx=rand()-.44,h=rand()*1.1+.85,dz=rand()*.52,lean=(rand()-.24)*.84
    b.rope([[dx,0,dz],[dx+.32*lean,h*.65,dz],[dx+lean,h,dz+.18]],.009,0x967854,0,8,4)
    const base=[dx+lean,h,dz+.18]
    for(let leaf=0;leaf<5;leaf++){
     const a=leaf*2.4+j,angle=.23+lean*.59,L=.213+.108*sin(j*14+a)
     b.patch(2,7,(u,v)=>{
      const k=sin(v*PI)**.71*(u-.5),d=.044*sin(a)*v+.015*cos(9*v+j)
      return [base[0]+L*angle*v+.032*k*cos(a)+d,base[1]+L*v-.067*leaf*.32,base[2]+.038*k*sin(a)+.054*cos(a)*v]
     },leaf%2?0xd6b783:0xbaa276,9)
    }
    for(let side of [-1,1]){
     b.patch(9,2,(u,v)=>[dx+.32*lean+side*.41*u,h*(.54+u*.35)-u*u*.41,dz+(v-.5)*.051*(1-u)+.12*u],side===1?0x98714a:0xaca273,9)
    }
   }
   reeds.push({o:b.mesh(mat,scene,[x+rand()*.34,0,z+rand()*.95]),t:0})
  }
 }
 return (dt,f)=>{
  let rustle=0
  for(const b of birds){
   const {o,l,r}=b,p=o.position
   const d=localStep(dt,timeScale(p.x,p.y,p.z,f),f.rate)
   b.a+=d*3.14
   if(b.lead){
    const angle=.98*(1-sin(b.a+.43))
    l.rotation.x=angle;r.rotation.x=-angle
   }else{l.rotation.x=.99*sin(b.a);r.rotation.x=-.94*sin(b.a)}
   l.children[0].rotation.x=b.lead?-.125*cos(b.a+.43):-.055-.29*cos(b.a);r.children[0].rotation.x=-l.children[0].rotation.x
   p.x+=cos(b.turn)*d*(b.lead?-1.49:1.68);p.y+=d*.2*cos(b.a);p.z-=sin(b.turn)*d*1.68
   if(Math.abs(p.x)>24){p.x=-Math.sign(p.x)*23;p.z=-30}
  }
  for(const r of reeds){
   const p=r.o.position,s=timeScale(p.x,1.59,p.z,f)
   r.t+=localStep(dt,s,f.rate)
   r.o.rotation.z=-.13*sin(r.t*3+p.z)-.044*sin(7*r.t+p.x)
   rustle+=s
  }
  return rustle
 }
}
