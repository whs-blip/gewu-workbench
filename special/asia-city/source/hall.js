const gateZ=-20.48,HW=2.24,GH=HW*2*812/568
function silk(x){return .73*sin(.54*x+.1)+.19*sin(x*.91-2)}
function thread(z){
  const k=E(-z,8.6,17.21),atGate=E(-z,17.3,23.8)
  return mix(mix(trackX(z),.96*sin(.636*z+2.82)+.32,k),.85*sin(.54*z+1.5)+.59*sin(z*.3+1.7),atGate)
}
function door(t,q,k,d,y=0){
 const roll=PI*.5*E(t,21.34,23.88),a=PI*.51*E(t,24.88,27.58)
 const hand=q<0?-1:1
 const x=hand*(HW-k*HW*cos(a)+d*sin(a)),z=-HW*k*sin(a)+d*cos(a)
 const h=GH*y
 return [x,-2.05*(1-E(t,20.32,21.56))+.018+h*sin(roll)+z*cos(roll),gateZ-h*cos(roll)+z*sin(roll)]
}
function book(t){
 // The stamp, skyline, and boat lift away from the spine before the exhibition opens.
 const rise=E(t,21.34,23.88),lift=E(t,21.7,23.97)*(1-E(t,24.12,25.36)),fold=E(t,24.88,27.58)
 for(let s of [-1,1]){
  let face=(u,v,h)=>{let k=(s>0?1-u:u),r=(s>0?.5+.5*u:.5*u)
    let d=.068*sin(k*PI)+h
    return [...door(t,s,k,d,1-v),r,v,1,0]
  }
  grid(2,14,16,(u,v)=>face(u,v,0))
  for(let id of [16,18])if(id==16||s==1)grid(id,22,12,(u,v)=>{
    let U=id==18?.58+.42*u:u,V=id==18?.54+v*.083:.444+v*.222
    return face(U,V,.002+(id==16?1.55:2.01)*lift*(1-E(V,.586,.667)))
  })
  grid(-40,4,28,(u,v)=>[...door(t,s,1,-.046*u,1-v),u,v,0,1])
  // Each panel uses the previous sheet's free edge as its hinge.
  let x=HW,z=0
  for(let i=0;i<5;i++){
    let q=E(t,21.86+i*.25,23.54+i*.286)
    let rot=(i%2==0?1:-1)*(1-q)*.91 + (.62-.12*sin(i*4))*(i%2==0?1:-1)*q+.145
    rot+=fold*(.82-.19*i)
    const dx=HW*2*cos(rot),dz=HW*2*sin(rot)
    const h=[1,.991,.945,1,1][i]*GH
    let id=(s>0?[3,5,6,10,11]:[1,4,8,7,9])[i]
    const face=(u,v,d)=>{
      let k=s<0?1-u:u
      let angle=PI*.5*E(t,21.34,23.88),
        b=h*(1-v),f=.062*sin(PI*k)*sin(PI*v)+d
      let a=z+dz*k+f*cos(rot)
      return [s*(x+dx*k-f*sin(rot)),-2.05*(1-E(t,20.32,21.56))+.012+b*sin(angle)+a*cos(angle)*E(t,21.36,22.94),gateZ+a*sin(angle)-b*cos(angle),u,v,.99,1]
    }
    grid(id,14,10,(u,v)=>face(u,v,0))
    if(i==0&&s==1)grid(17,15,14,(u,v)=>face(u,.52*v,.012+lift*.78*(1-E(v,.55,1))*(.52+.48*sin(u*PI))))
    x+=dx;z+=dz
  }
 }
}
function delta(t){
 // Red fibre grows over the vein, weaving into the hinge and running on into the nave.
 if(t<20.055)return;const tip=path(t,[[19.96,1.15],[21,5.25],[21.94,12.9],[23.28,20.32],[24.9,20.39],[26.43,24.54],[28.53,37.26],[31,47.59],[33.21,54.61],[36,54.61]])[0]
 let tid=E(t,20.04,20.52)
 function point(x,z){
   let p=ground(x,z)-1.76*E(-z,6.5,10.65)*(1-E(t,20.2,21.54))
   return max(-.036,p*E(z,-11.73,-8.12))
 }
 grid(-44,248,4,(u,v)=>{
   let z=-mix(1,tip,u),k=E(-z,2.6,7.43),q=E(-z,14.8,20.36)*(1-E(-z,20.39,21.3)),start=E(-z,1,3.3)
   let r=thread(z)*(1-q)-.09*q,dx=thread(z+.01)-thread(z-.01)
   let a=E(t,20.53,21.83)
   let width=(.058+.42*k+.18*sin(z*.71+.8)*k)*(1-.36*q)*start*tid*(.12+.88*(1-E(u,.984,1)))
   let crest=E(-z,5.6,9.8)*(1-E(-z,15.6,19.56))+E(-z,23,25)*(1-E(-z,44,52))
   let wave=crest*(.32+.29*sin(z*1.051+t*1.87+.6))*(.28+.72*E(u,.7,.97))+.135
   let twist=crest*(.56*sin(.67*z+t*1.69)+.41*cos(.2*z))+.84*E(u,.91,1)
   let x=r+(v-.5)*width*cos(twist)
   let h=point(x,z)+.017+wave*E(-z,4.95,8.5)*(1-.94*q)*(.45+.55*crest)+width*sin(twist)*(v-.5)+.32*E(u,.961,1)*tid*(1.-E(t,31.4,34))*(1-.87*q)
   return [x,max(.025,h),z,u,v,z,tid]
 })
}
function gatefloor(t,eye){
 let p=E(t,20.94,24.24)
 // The crease rises under the viewers; the first poster is an unbroken pop-up gatefold.
 grid(-36,1,1,(u,v)=>[80*(u-.5),-.077-1.85*(1-E(t,20.2,21.54))*(1.-v),-8.9-v*48.83,u,v,0,0])
 for(let side of [-1,1]){
  for(let j=0;j<3;j++){
    const k=E(t,21.37+.31*j,23.89+.21*j)
    grid(-45,42,6,(u,v)=>{
     let z=-7.89-15*u
     let r=E(u,0,.22)*(1-E(u,.78,1))
     let w=(1-k)*r
     let x=side*(1.53+j*2.38+v*2.38+1.27*(1-k)*u+.44*(1-u))
     let h=.08*r+.127*r*cos(v*PI)*sin(u*6.28+j)+v*.91*w*(1+cos(7*u+.55*j))
     return [x,-.125+h*(1-k)-3.58*(1-E(t,20.21,21.94)),z,.12+.76*u,.21+.53*v,j,w]
    })
  }
 }
}
function hall(t,eye,atm){
 if(t>20.54&&t<29.5)book(t)
 delta(t);gatefloor(t,eye)
 if(t>23.19)atrium(t,eye)
}

function fin(t,s,k,z0,T,width){
 // Deep valley folds across the roof, bonded along the ridge.
 let grow=E(t,T,T+1.41)
 if(grow<.001)return
 let isle=E(-z0,32,39.5),h=6.31+1.62*isle
 let R=3.91+1.96*isle+.19*sin(z0*1.36)
 let A=.26*sin(.79*z0)
 let a=(1-grow)*PI*.36
 const pt=(u,v,d=0)=>{
    let angle=u*PI*.5,
     x0=(R+.045)*cos(u*PI*.5)+.29*sin(u*PI)+.045,
     y0=2.73+(h-2.73)*sin(angle)
    let bend=E(u,.02,.81),sp=.19-.07*cos(u*PI*2)
    let z=z0+v*width+(.95+A)*bend-.29*sin(PI*u)*s
    return [s*(x0+(.23*sin(PI*v)+d)*cos(angle)+a*(y0-2.73)),2.73+(y0-2.73+(.66*sin(PI*v)+d)*sin(angle))*cos(a),z,u,v,k,s]
 }
 grid(-41,14,2,(u,v)=>pt(u,v))
 grid(-46,16,1,(u,v)=>{let P=pt(u,1,.0);P[1]-=v*(.075+.205*sin(PI*u)**3);P[0]-=.08*v*s;return P})
 grid(-43,16,1,(u,v)=>pt(u,.91+.089*v,.003))
 grid(-41,4,2,(u,v)=>{
    let a=pt(0,v);a[1]*=1-u;a[0]+=s*(.44*u-.26*sin(PI*u));a[2]+=.04*sin(PI*u);return a
 })
}
function museum(t,eye){
 for(let side of [-1,1]){
  const ids=side<0?[5,6,7,1,3,8,11,4,7]:[4,10,9,0,2,5,6,11,8]
  for(let i=0;i<9;i++){
    const z0=-23.79-3.36*i,t0=24.84+.452*i,grow=E(t,t0,t0+1.91)
    if(grow<.001||z0>eye[2]+5)continue
    const wide=E(-z0,32.74,39.31),h=4.41+.49*wide,x0=2.41+1.31*wide
    let sigma=.63+.134*sin(i*3.17+side)+.14*wide
    let id=ids[i]
    let pose=(u,v,d)=>{
       let m=side>0?1-u:u,x=side*(x0+(1-m)*2.92*sin(sigma)),z=z0-m*2.92*cos(sigma)
       const a=PI*.5*grow,w=(1-v)*h
       let flex=.122*sin(m*PI)*(.68+.32*sin(v*PI))+.12*(1-v)**3
       let r=w*cos(a)-(flex+d)*sin(a)
       return [x+side*r*cos(sigma),.145+.12*(1-grow)+w*sin(a)+(flex+d)*cos(a),z-r*sin(sigma),u,v,1,1]
    }
    grid(id,14,12,(u,v)=>pose(u,v,0))
    if(id===0)grid(13,12,8,(u,v)=>pose(u,v,.33*sin(v*PI)+.16*(1-v)))
    if(id===3)grid(17,16,8,(u,v)=>pose(u,v*.516,.22*(1.-v)))
    for(let j of [0,1])grid(-46,1,4,(u,v)=>pose(j,v,-u*.046))
    grid(-41,1,1,(u,v)=>{let q=pose(u,1,0);q[1]-=.32*v; q[0]+=v*.23*side;return q})
    grid(-42,1,1,(u,v)=>{
     let a=pose(side>0?0:1,v,-.004)
     let b=[side*(x0+1.98),a[1],z0-3.36]
     return [...xyz(a,b,u),u,v,i,0]
    })
    for(let j=0;j<3;j++)fin(t,side,i*3+j,z0-1.12*j+.961,t0+.079*j,1.084)
  }
  for(let i=0;i<14;i++){
    let q=i/14,z=-23.1-i*2.23,sz=2.12*.7+sin(i*.64)*.21
    let x=side*(6.23+2.8*sin(q*PI)+.87*cos(q*9)),h=5.4+4.5*abs(sin(q*6.75+1.54*side))
    if(z>eye[2]+2)continue
    grid(-47,2,1,(u,v)=>[x+side*(.55*v+.66*sin(PI*u)),v*h,z-u*2.2,u,v,i,0])
  }
 }
}
function witness(x,z,h,dir=1){
 grid(19,1,1,(u,v)=>[x+dir*(u-.5)*h*.718,(1-v)*h-.003,z+.051*u,u,v,.54,1])
}
function finale(t,eye){
 let unlock=E(t,25.17,30.42),arrival=E(t,30.44,34.3)
 let Z=-54.11,H=3.27,R=4.04
 let scale=.474+.031*unlock
 // The flight ends inside the same ASIA CITY outline that opened it.
 let rotate=.41*(1-unlock), xf=(x,y,z)=>[scale*(x*cos(rotate)+z*sin(rotate)),H+y*scale,Z+scale*(z*cos(rotate)-x*sin(rotate))]
 mark(.59+1.66*E(t,26.4,31.33),xf,1);type(2.9,xf)
 for(let s of [-1,1])for(let j=0;j<32;j++){
    const t0=25.68+.16*(j%7),growth=E(t,t0,t0+3.84),angle=(j+.5)*PI/32 +.052*(1-arrival),r0=R+.8*(1.-growth)
    let depth=2.78+1.38*abs(sin(j*1.36))
    let id=[5,4,10,0,6,1,7,8][(j+(s<0?0:3))%8]
    const wing=(u,v)=>{
     let a=angle+(u-.5)*.096,r=r0+v*depth+sin(PI*u)*.077
     let x=s*r*sin(a),y=H+r*cos(a)
     return [x,y,Z-.31+v*1.73+(.12-.07*v)*sin(PI*u)+.56*(1-arrival)*cos(t+j),u,v,id,j]
    }
    grid(-48,2,3,wing)
 }
 for(let k=0;k<3;k++){
  grid(-49,142,1,(u,v)=>{
    let r=R-.141-k*.126+v*(k===0?.081:.014)
    let a=TAU*u+.27*t
    return [r*sin(a),H+r*cos(a),Z+.124+k*.04,u,v,k,1]
  })
 }
 grid(-39,1,1,(u,v)=>[(u-.5)*22,v*14-.21,-55.94,u,v,0,1])
}
function atrium(t,eye){
 museum(t,eye);finale(t,eye)
 for(let [x,z,h,d] of [[-1.77,-28.61,1.19,-1],[2.23,-33.62,1.28,1],[-2.95,-39.45,1.09,1],[3.1,-43.6,1.12,-1],[-2.56,-49.98,1.31,1],[2.79,-52.96,.99,-1]]){
   if(eye[2]>z-.64&&E(t,24.8,26.9)>0)witness(x,z,h,d)
 }
}
