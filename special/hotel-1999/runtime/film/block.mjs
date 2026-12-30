// Distance z increases from reception through the lift toward the balcony.
// Units are metres. yaw 0 looks along world -Z. Clips are evaluated in absolute seconds.
export const rows=['RÉCEPTION','LE CAVEAU','LE JARDIN','L’ATELIER','LA NUIT','LE PULLMAN','LA MER']
export const floors=[0,-1,1,2,3,4,5], levels=[0,-4.4,4.4,8.8,13.2,17.6,22]
export const rooms=['0','SS','102','204','308','406','501'], pictures=['hall','cellar','garden','studio','disc','train','sea']
export const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,u)=>a+(b-a)*u
export function rise(t,a=0,b=1){let u=sat((t-a)/(b-a));return u*u*(3-2*u)}
export function pulse(t,a,b,c,d){return rise(t,a,b)-rise(t,c,d)}
export function glide(t,a,b,k=.21){let u=sat((t-a)/(b-a));return (u<k?u*u*.5/k:u>1-k?1-k-(1-u)**2*.5/k:u-k*.5)/(1-k)}
export function curve(t,ks){
 const j=ks.findIndex(v=>v[0]>t)
 if(j<=0)return ks[j?ks.length-1:0][1]
 let a=ks[j-1],b=ks[j],l=b[0]-a[0],u=(t-a[0])/l
 function slope(i){if(!i||i>=ks.length-1)return 0;let [p,q,r]=ks.slice(i-1,i+2),x=(q[1]-p[1])/(q[0]-p[0]),y=(r[1]-q[1])/(r[0]-q[0]);return x*y>0?2*x*y/(x+y):0}
 return mix(a[1],b[1],rise(u))+l*u*(1-u)*(slope(j-1)*(1-u)-slope(j)*u)
}
export const start=[0,10.9,23.45,36.5,48.9,61.35,73.65],travel=[0,1.75,2.2,1.68,1.72,1.67,1.83]
export const nearest=y=>levels.reduce((a,v,i)=>Math.abs(y-v)<Math.abs(y-levels[a])?i:a,0)
export const clock=t=>{let k=Math.floor(120*sat(t/86));return k===120?'00:00:00':'23:'+(58+Math.floor(k/60))+':'+String(k%60).padStart(2,'0')}
export const reachZ=1.705,desk=[-1.705,1.056, -2.135],baseX=-.167,baseZ=.196
export const rad=Math.PI/180
export function defaults(t=0){return {x:baseX,z:baseZ,y:0,yaw:0,i:0,leaf:0,d:[1,0,0,0,0,0,0],t,key:1,take:0,reach:0,push:0,look:0,lean:0,gate:0,back:1,step:0,walk:0,press:0,hold:0,rot:0,tip:0}}
const lengths=[0,3.842,4.184,3.968,4.067,3.69,5.72]
export function path(t){
 t=Math.min(90,Math.max(0,t))
 let s=defaults(t),i=start.findLastIndex(a=>t>=a)
 s.i=i
 if(!i){
  const v=glide(t,.38,3.48),k=glide(t,5.97,7.94),n=glide(t,7.55,10.14),take=pulse(t,3.38,4.25,4.28,4.97)
  s.x=-2.72+.79*v+1.73*k+.033*n;s.z=-5.856+3.308*v-.198*pulse(t,5.1,6.53,6.53,7.7)+2.744*n
  s.yaw=curve(t,[[0,.33],[2.98,.136],[3.8,.012],[5.32,.038],[6.44,1.583],[7.03,1.42],[8.44,.094],[9.42,0]])
  s.back=1-rise(t,6.49,7.96)+rise(t,10.19,10.79);s.take=take;s.lean=.203*pulse(t,3.22,4.11,4.52,5.25);s.key=+(t>=4.25)
  s.hold=pulse(t,4.19,5.02,5.78,7.2)
  s.rot=rise(t,4.23,5.01)
  s.look=-.18*pulse(t,.05,1.29,1.64,2.93)+.29*pulse(t,4.47,5.93,6.1,7.45)
  s.tip=.27*pulse(t,2.59,3.9,4.82,5.39)
  s.step=3.402*v+1.696*k+2.694*n
  s.press=pulse(t,9.87,10.34,10.48,10.9)
 }else{
  let j=i-1,dt=t-start[i],u=dt-travel[i],last=i===6
  const v=glide(u,.49,1.996,.22),la=glide(u,3.012,5.15,.24),turn=rise(u,5.732,6.974)
  const end=last?15.61:start[i+1]-start[i]-travel[i]
  const exit=last?0:glide(u,6.577,end-.777,.159),pass=last?glide(u,5.63,10.413):0
  const extra=last?1.416*pass:0,near=lengths[i],w=rise(u,2.36,3.708)
  s.x+=([0,-.22,.28,-.381,.309,-.25,-.224][i])*(la-exit)+.199*pass
  s.z+=v*(reachZ-baseZ)+la*(near-reachZ)-exit*(near-baseZ)+extra
  s.step=7.792+(i-1)*7.72+v*(reachZ-baseZ)+la*(near-reachZ)+exit*(near-baseZ)+extra
  s.y=mix(levels[j],levels[i],rise(dt,0,travel[i]))
  s.i=nearest(s.y)
  s.gate=rise(u,-.02,.889)-(last?0:rise(u,end-.544,end))
  s.leaf=i
  s.d[i]=w-(last?0:rise(u,end-1.58,end-.26))
  s.reach=pulse(u,1.712,2.232,2.77,3.43)
  s.push=w;s.rot=pulse(u,2.037,2.52,2.756,3.412)
  s.lean=s.reach*.134
  s.tip=pulse(u,1.48,2.209,2.848,3.56)*.242
  let side=[0,-.455,.44,-.391,-.59,.43,-.168][i]
  s.look=side*pulse(u,3.381,4.658,5.82,6.748)
  s.yaw=side*.612*pulse(u,3.7,5.36,5.43,6.578)+(last?.246*rise(u,9.84,13.7):Math.sign(side)*Math.PI*(turn+rise(u,end-1.341,end-.221)))
  if(!last)s.press=pulse(u,end-.817,end-.432,end-.333,end)
  s.u=u
  s.ending=pass
 }
 return s
}
export function shot(t){
 let s=path(t),a=path(t-.026),b=path(t+.026)
 const speed=Math.hypot(b.z-a.z,b.x-a.x)/.052
 s.walk=rise(speed,.035,.75);s.speed=speed
 s.phase=s.step*Math.PI/.577
 return s
}
export function framing(s){
 const {t,x,z,y,u=0}=s
 let dx=.419,dy=1.466,dz=1.599,heading=0,tilt=-.048,fov=69
 if(t<10.9){
   let a=curve.bind(null,t)
   dx=a([[0,.598],[2.828,.893],[3.756,.587],[4.33,.847],[5.14,.908],[6.11,.709],[7.928,.276],[9.976,.426],[10.9,.446]])
   dy=a([[0,1.336],[2.655,1.546],[4.199,1.493],[5.066,1.392],[7,1.412],[9.991,1.529],[10.9,1.511]])
   dz=a([[0,3.37],[2.366,1.633],[3.492,1.103],[4.291,.795],[5.25,.713],[6.169,1.28],[7.833,1.824],[9.879,1.137],[10.9,1.109]])
   heading=a([[0,.04],[2.36,.081],[3.658,-.042],[4.216,-.467],[5.42,-.526],[6.696,.221],[7.97,-.036],[9.82,-.141],[10.9,-.088]])
   tilt=a([[0,-.018],[2.296,-.036],[3.365,-.133],[4.29,-.44],[5.199,-.096],[6.577,.039],[8.93,-.012],[10.9,-.069]])
   fov=a([[0,84],[2.26,74],[4.39,66],[5.86,69],[8,73],[10.9,77]])
 }else{
   let j=s.leaf,e=j===6?18:start[j+1]-start[j]-travel[j],stop=(j===6?99:e)
   const outside=pulse(u,.621,1.961,stop-2.342,stop-.426),open=pulse(u,2.928,5.389,stop-3.512,stop-1.126)
   const key=pulse(u,1.25,2.22,2.772,3.89)*[0,.38,.21,.561,1,.322,.41][j],rail=s.ending||0
   const closer=pulse(u,3.87,5.135,5.823,6.98)
   const gaze=[0,-.205,.147,-.18,-.212,.184,.024][j]*closer
   dx=.446+outside*.013+open*.091-.15*key+closer*.073-.07*rail
   dy=1.511+.067*open-.235*key+rail*.081
   dz=1.109+outside*.37+open*.589-key*.997-.675*closer+rail*.187
   heading=-.088+outside*.037+gaze-.054*key+rail*.103
   tilt=-.069-.195*key+closer*[0,.092,.154,.113,.087,.135,.083][j]+rail*.153
   fov=77+1.5*open-12*key-4*closer-19*rail
   const wide=pulse(u,5.04,6.61,6.923,8.498)*(j===6?0:.855);dz+=wide*Math.min(.813,Math.max(0,z-dz-1.21));tilt-=wide*.138;fov+=11*wide;dy-=wide*.168
   // A different breathing dolly per stop. Keep the camera between the open leaves.
   const visit=pulse(u,3.36,5.19,5.996,7.68)
   const peep=pulse(u,4.193,5.802,6.37,7.58)
   const tray=pulse(u,4.118,5.658,5.927,7.194)
   dx+=visit*[0,.064,-.198,.061,-.261,.081,.104][j]
   dy+=visit*[0,-.269,-.131,-.13,.314,-.191,-.017][j]
   dz-=visit*[0,.364,.291,.332,.345,.312,-.424][j]
   heading+=visit*[0,-.103,-.231,.164,-.044,-.154,-.082][j]+peep*[0,.173,.105,.116,-.026,-.29,.066][j]
   tilt+=visit*[0,.017,-.005,.15,-.24,.013,-.035][j]
   fov+=visit*[0,14,14,13,-5,12,15][j]
   if(j===4)tilt-=.055*tray
   const arch=pulse(u,-1.562,.445,.54,1.998);tilt+=arch*.312;fov+=arch*12;heading-=arch*.053
 }
 const sway=Math.sin(1.19*t)
 return {x:x+dx+.012*sway,y:y+dy+.006*Math.cos(2.2*t)+s.walk*.009*Math.cos(s.phase*2-.86),z:z-dz,heading:heading+sway*.006,tilt:tilt+.004*Math.sin(t*.836),fov}
}
