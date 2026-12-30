// The point at 15.00s is the exact projection in reel one, in leaf space.
const scl=2.35,uxp=scl/(.188*568),uyp=scl/(.1315*812),cx=568*.455,cy=812*.512
const first=C=>[(C[0]-.35)*scl,(455-cy)*uyp,(C[2]+2.53)*scl,(C[3]-.35)*scl,(455-cy)*uyp,(C[5]+2.53)*scl,C[6],C[7]]
const trip=[
  [14.91,...first(path(14.91,camera))],
  [15,...first(path(15,camera))],
  [15.38,-.176,.979,5.42,-.37,.826,.39,-.013,.401],
  [16.32,-1.44,2.81,5.83,-.42,.601,.1,-.056,.41],
  [17.4,-2.73,1.34,5.47,-.18,.805,-.14,-.029,.388],
  [18.39,-1.91,.869,4.19,-.245,.879,-.245,.008,.403],
  [19.29,-.25,.62,2.77,.56,.719,-.74,.049,.478],
  [20.09,.255,.507,1.32,.58,.532,-1.22,.007,.485],
  [20.66,.563,.49,-.51,.38,.578,-3.81,-.07,.47],
  [21.64,.71,.556,-4.56,.256,.66,-9.79,-.083,.44],
  [22.4,.8,1.198,-7.99,-.2,1.11,-14.4,-.025,.394],
  [23.57,-1.87,4.19,-9.93,-.029,2.64,-19.6,.065,.415],
  [24.64,-2.97,4.49,-11.15,.06,3.01,-20.07,.058,.418],
  [25.46,-2.12,3.99,-12.48,.24,2.97,-20.95,.031,.422],
  [26.66,1.16,1.9,-16.65,.09,2.12,-21.1,-.042,.462],
  [27.6,1.04,1.21,-20.39,-.42,1.4,-27.92,-.062,.499],
  [28.6,-.72,1.34,-24.47,-.08,2.76,-33.92,.018,.516],
  [29.95,-1.67,2.11,-29.56,.4,4.21,-38.24,.083,.54],
  [31.14,.48,2.73,-34.94,.2,3.36,-46.33,.014,.52],
  [32.65,1.21,1.04,-39.56,-.16,2.41,-51.26,-.026,.48],
  [34.15,-.046,1.32,-42.56,0,2.69,-54.9,0,.398],
  [35.36,0,1.45,-43.32,0,2.711,-55.47,0,.388]
]
const midrib=z=>-.51-.465*z-.059*cos(2.2*z)
const trackX=z=>mix(midrib(z),.53*sin(z*.71+.48)-.11,smooth((-z-1.2)/3.26))
function ground(x,z){
 let a=x-trackX(z),w=E(abs(a),.3,4.5),h=E(z,-9,-3)
 return h*(.012+.046*sin(x*1.92+.36*sin(z*3.3))+.044*cos(z*2.6+x*1.34)+.016*sin(z*5.3-x*3.7)+.009*sin(z*9+x*3)+.026*exp(-abs(a)*8)
  +w*(.49+.32*sin(z*1.31-x*1.25)+.102*cos(x*4.9-z*2.26)+.16*sin(z*.81+x*1.83))*(.075+.925*E(abs(z),.94,2.95)))
}
function shift(t){return .78*E(t,15.31,20.72)+.57*E(t,18.34,21.45)}
const company=[[60,103,473],[103,134.8,474],[134.8,235,482],[235,319.6,459],[319.6,336,431],[336,363.5,435],[363.5,386,417],[386,420,412]]
function uvX(x,turn){
 let d=x/568-.49,a=max(0,abs(d)-.357),r=-.132*M.log(max(.055,1-a/.132))
 return (x-cx)*uxp+(x<cx?-1:1)*(1-turn)*(r-a)*568*uxp
}
function group(t,unroll,turn){
 const draw=[]
 for(let i=0;i<company.length;i++){
  let [lo,hi,base]=company[i],phase=(t-15.5)*4.16+i*.86,camel=i==2||i==3,
   step=arm=>sin(phase+arm*PI),disp=shift(t)+(.035*sin(i*7.1)+.025*cos(phase))*turn
  const seam=y=>319.6-7.86*E(y,389,406)
  const make=(X,Y,depth)=>{
   let u=(X-lo)/(hi-lo),b=base-Y, leg=1-E(b,6,camel?38:21),sp=(camel?.113:.046)*turn,ht=camel?80:62
   let k=camel?mix(1,-1,E(u,.12,.195))+2*E(u,.37,.443)-2*E(u,.584,.63):1.-2.*E(u,.44,.68)
   let a=k*sin(phase), vel=max(0,k*cos(phase)),extra=i===3?.014:0
   let x=uvX(X,turn)+disp+sp*a*leg+(b/ht)*turn*.024*sin(phase)
   let z=(base-455)*uyp*unroll+turn*(sin(i*2.69)*.116+(i===2?.15:i===3?-.05:0)+.074*sin(u*3.14159)+.068*b/ht+depth)
   let h=ground(x,z),bx=camel?mix(i==2?0:6,i==2?3:-5,u):0
   let y=(455-base)*uyp*M.sqrt(max(0,1-unroll*unroll))+(base-Y)*uyp+turn*(h-.014+bx*.005+.037*(1-leg)*abs(sin(phase))+.115*leg*vel*vel+extra)
   return [x,y,z+.0015]
  }
  draw.push(make)
  const arm=y=>141.5-7.2*E(y,438,447)
  for(let d of [0,1])grid(15,24,27,(u,v)=>{
   let Y=mix(344,base+10,v),X=mix(i==4?seam(Y):i==2?arm(Y):lo,i==3?seam(Y):i==1?arm(Y):hi,u)
   return [...make(X,Y,.018*d),X/568,Y/812,d,i]
  })
 }
 for(let [i,x0,y0,x1,y1,h] of [[0,86,438,117,426,.088],[1,136,435,152,425,.032],[2,227,400,245,423,.108],[3,306,386,324,404,.135],[4,330,404,345,394,.052]]){
    let a=draw[i](x0,y0,.028),b=draw[i+1](x1,y1,.028)
    grid(-33,24,1,(u,v)=>{
      let p=xyz(a,b,u)
      p[1]-=sin(PI*u)*h+(v-.5)*.014
      return [...p,u,v,0,0]
    })
 }
}
function gold(t,eye){
 let turn=E(t,15.17,17.11),rot=turn*PI*.5,b=sin(rot),c=cos(rot),q=E(t,16,17.65)
 if(eye[2]>-1.8&&t>15.165)group(t,b,turn)
 // A hinged print. Each millimetre of paper acquires depth, then its veins catch the travelling light.
 if(eye[2]>-12.1){
  grid(14,166,156,(u,v)=>{
    let px=u*568,py=48+v*762
    let x=uvX(px,turn), z=(py-455)*uyp
    let ext=cl((.27-v)/.27)**2
    x+=(cl((u-.866)/.134)**2-cl((.072-u)/.072)**2)*10
    z-=ext*3.95
    let y=ground(x,z)-.24*E(-z,10.85,12.48)-1.76*E(-z,6.5,10.65)*(1-E(t,20.2,21.54))
    let h=-z*c+y*b*E(turn,.32,.94)
    return [x,h-.003,z*b+y*c*E(turn,.34,.91)-.001-.052*sin(rot*2),u,py/812,turn,0]
  })
  // Wavering contours of the same serrated leaf make the near and distant dunes.
  for(let s of [-1,1])for(let i=0;i<4;i++){
   const mid=-4.56-2.51*i+.38*s,l=4.61+.48*i,ht=[1.88,3.76,2.58,2.64,2.41][i]*(s==1?.85:1.05),A=E(t,15.94+i*.14,17.34+i*.22)
   if(A<.01||eye[2]<mid-l-1)continue
   grid(-35,68,20,(u,v)=>{
    let main=sin(PI*u),h=A*ht*1.35*(main**1.32)*(.83+.16*sin(5.6*u+s*2+i)+.05*cos(15*u+3*i)+.018*sin(58*u))*(.13+.87*(1-v))-.84-.21*v
    let z=mid+(u-.5)*l*1.38+v*.24
    let x=s*(1.12+1.58*(1-v)**1.27+(.6+.58*cos(u*6.8+i))+.43*sin(u*4.2+s)+.62*(i===0)+.36*i)+trackX(max(-5.5,z))*.54
    return [x,h,z,.14+.64*(s>0?u:1-u),.22+.303*v+.076*sin(PI*u+.23*i),i/5,A]
   })
  }
 }
 // Dust crosses in front of the lens on an oblique path.
 const k=E(t,15.59,17)*(1-E(t,22.07,24))
 if(k>0)for(let j=0;j<770;j++){
    const ph=rnd(j+56.8)*TAU,z=4-17*rnd(j+3.51)+.18*sin(t*1.82+ph),x=(rnd(j+3.3)-.5)*16+.43*sin(t*1.18+ph)+(t-19)*.51,
      y=.04+3.61*rnd(j+11.3)**1.55+.23*cos(ph+1.35*t)
    let d=eye[2]-z
    if(d<.14||abs(x-eye[0])>d*1.45||y<.013)continue
    let sz=(.0035+.033*rnd(j+722)**7)*(.68+.34*sin(t*3+ph))*k*E(d,.16,.62)
    grid(-32,1,1,(u,v)=>[x+sz*((u-.5)*1.37+.31*(v-.5)),y+sz*(v-.5),z,u,v,ph,d])
 }
}
function next(s,g,W,H,dx,dy){
 idx=32
 let C=path(g,trip),eye=C.slice(0,3),aim=C.slice(3,6),angle=C[6],fov=C[7]
 let turn=E(g,15.3,17.16),pan=E(g,15.79,19.57),book=E(g,21.06,24.04),gate=E(g,25.33,28.52)
 let free=E(g,15.55,17)*(1-E(g,18.8,19.9))+E(g,21,24)*(1-E(g,25,26.7))+E(g,27.5,29.1)
 eye[0]+=dx*.67*free;eye[1]+=dy*.64*free
 let sx=-.68+pan*1.16-.42*E(g,19.33,21.87)+.95*dx*free,sy=.167+.11*sin(PI*pan)
 let sun=[sx,sy+.14*book,-1,turn],light=xyz([sx,.318+.17*sin(PI*pan),-.94],[.73,1.05,.68],book),range=6.65+8.56*book
 let center=xyz([.2,.49,min(.1,eye[2]-2.19)],[0,1.55,min(-19,eye[2]-6.7)],book)
 const atm={sun,light,range,center}
 if(g<25.5)gold(g,eye)
 if(g>=20.0)hall(g,eye,atm)
 grid(-31,1,1,(u,v)=>[(u-.5)*115,(v-.5)*83,eye[2]-(34+20*E(g,23.61,25.1))])
 data.set([...eye,fov,...aim,W/H,...atm.light,atm.range,...atm.center,g,3,turn,dx,dy,...sun,W,H,0,angle,0,0,0,0])
 return data.subarray(0,idx)
}
