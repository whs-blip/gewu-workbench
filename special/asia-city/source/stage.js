function sheaf(t){
 if(t>5.5)return
 let grow=E(t,2.68,5.3)
 // outer leaves travelling on the same helix as the exhibition
 for(let i=0;i<21;i++){
  let a=TAU*i/21+.255*t+.22*grow-.25*(1-E(t,0,1.92)),
  r=9.71+.36*sin(a*3+2*t)+grow*7,az=a-1.57+.29,turn=.5*sin(t+i)+.74
  let xf=basis(r*cos(a)*1.1,8.2+r*.722*sin(a),33.83+sin(a*4+t)*1.02-.44*grow,az,.34,turn)
  grid([0,8,4,7,10,6,5,9,2,11,1,3][i%12],8,12,(u,v)=>{
    const s=(v-.5)*4.57
    return [...xf((u-.5)*3.16,-s,.31*sin(PI*v*1.36+i+2*t)+.17*sin(PI*u)),u,v,1,1]
  })
 }
}
function swarms(t){
 if(t<2.9)return
 const drift=E(t,4.4,9.91),fly=E(t,6.34,9.8),fx=E(t,7.06,9.88)
 const list=[2,6,5,8,10,11,7,3,9,4,1]
 for(let i=0;i<list.length;i++){
  const id=list[i],sd=(id===4?-1:1)
  let ph=(i-2.99)*TAU/11+.038+.23*sin(i*3.6)*(.5+.4*fly)+1.51*(1-drift)
  // a tilted orbit, curled edges and deliberately asymmetric depths
  let r=(7.12+.41*sin(3*ph))+3.1*fly
  let x=1.28*r*cos(ph),y=7.6+r*.836*sin(ph)+.32*cos(t+i),z=6.5+3.72*cos(ph-.94)+1.36*sin(ph*3-.2)
  let roll=ph-1.55+.32*sin(i*8.1),pitch=.31*sin(3*ph+t),rot=.44*sin(3*ph+1.22*t)-.61*cos(ph)
  if(i<=3)roll+=PI
  if(i===9)roll-=PI
  let H=4.82+.64*sin(i*2.2)+.54*cos(i*4+t*.9)
  if(id===4||id===5){
   let k=E(t,id===4?6.22:6.47,9.46)
   let X=id===4?-5.68:5.95
   x=sd*mix(sqrt(x*x+.26),abs(X),k);y=mix(y,3.43,k);z=mix(z,.35,k)
   H=mix(H,6.95,k)
   roll=mix(roll,sd*.035,k);pitch=mix(pitch,-.034,k);rot=mix(rot,-sd*.63,k)
  }else{
   let k=fly
   y+=k*(1.24+cos(i*7)*1.65);if(i==0||i==1||i===10){x+= (i===1||i==0?1:-1)*E(t,5.52,8.81)*11.86;z-=E(t,6.1,8.9)*5.62}
   z+=k*(i%2?6:-3)
   x+=k*cos(ph)*4.4
  }
  let xf=basis(x,y,z,roll,pitch,rot)
  grid(id,18,24,(u,v)=>{
   let bend=sin(PI*v*1.57+t*1.14+i)*.36+.22*sin(u*3.14)*cos(t*1.47+i)
   let root=E(v,.76,1)*fx
   return [...xf(H*.6995*(u-.5)+.15*sin(PI*v*2+t*.9+i),H*(.5-v)+.24*root,bend+.91*root),u,v,1,1]
  })
 }
 // near ring's fly-by
 if(t<9.32)for(let i=0;i<16;i++){
   let ph=TAU*i/16-.77+.55*(t-5.86)-.037*(t-6)**2
   let r=6.44+1.15*cos(3*ph+t)+.83*E(t,6.1,7.45)
   let xf=basis(1.58*r*cos(ph),8.26+1.06*r*sin(ph),16.78+2.11*sin(ph*2+1.14)+.9*sin(t+ph*3),ph-PI*.5+.4,.9*sin(3*ph),-.61*cos(ph)+.45)
   let H=4.45+1.25*sin(3*ph)
   grid([6,7,5,4,10,9,3,8,11,2,7,1][i%12],10,15,(u,v)=>[...xf((u-.5)*H*.7,H*(.5-v),.6*sin(v*3.92+t+i)+.39*sin(PI*u)),u,v,.96,1])
 }
}
function rails(t){
 if(t<2.8)return
 let fly=E(t,6.9,10.5)
 for(let k=0;k<5;k++){
  let q=(a,d)=>[(7.6+d+k*.33)*cos(a),(5.16+d+k*.23)*sin(a)+7.61-4.15*fly,3.45+2.69*cos(a-.9)-6.4*fly+k*.17]
  grid(-16,300,1,(u,v)=>{
   let a=u*TAU+.265*t+k*.37,wd=[.051,.026,.01,.011,.094][k]
   return [...q(a,(v-.5)*wd),u,v,k,0]
  })
  if(k===1||k===4)for(let n=0;n<6;n++)sphere(q(.265*t+k*.37+n*TAU/6,0),.058+.054*(n==0),k)
 }
}
function scene(s,g,width,height,userX=0,userY=0,accept=true){
 if(g>=15)return next(s,g,width,height,userX,userY)
 idx=32
 let t=8.14*E(g,9.2,15.88)
 let C=path(g,camera),eye=C.slice(0,3),aim=C.slice(3,6),angle=C[6],fov=C[7],p=E(g,3.56,6.31),fall=E(g,6.42,10.1)
 let light=[-.29-.38*fall,.38+.78*fall,1.55-.47*fall],range=11.1+6.5*p-10.09*fall,center=[0,8.55-6.27*fall,32-25*p-7*fall]
 const offset=E(g,4.1,5.9)*(1-E(g,13.4,14.65))
 eye[0]+=userX*offset;eye[1]+=userY*offset
 const stab=E(g,12.31,12.38)*(1-E(g,12.38,12.68))
 eye[1]+=.047*stab*sin((g-12.34)*33)
 // Upper and lower sheets of the typographic portal.
 frontispiece(g); sheaf(g);swarms(g); rails(g);relief(g)
 grid(-4,1,1,(u,v)=>[180*(u-.5),104*(1-v)-31,-21])
 grid(-1,1,1,(u,v)=>[150*(u-.5),-.007,150*(v-.5)])
 if(g>2.96){
 let arrival=E(g,5.86,9.87)
 const pull=E(t,.5,4.8),run=E(t,1.15,7.8),A=E(t,0,6.7),breath=.017*sin(t*3)
 let h=5.46,w=wid
 const baseX=.29+.21*pull;
 const frame=basis(.29,2.73+4.89*(1-arrival),2.54*(1-arrival),-.175*(1-arrival),.055*(1-arrival),.085*(1-arrival))
 function sheet(u,v){
  let k=cl((v-.749)/.251),a=k*2.08*(.26+.74*pull)
  return frame(baseX-.29+(u-.5)*w+.4*(.5-v)*pull,h*(.5-v)+(.42*k*k-.35*pull*k)*(.16+.84*pull)+.1*u*pull+.022,
    .06*sin(PI*u*2+1.4+t*.53)+.27*(1-v)**2+.53*a*a*.59+.38*pull*(u-.65)**2)
 }
 grid(12,38,56,sheet);
 if(g>14.63)grid(-20,1,1,(u,v)=>[(u-.5)*25,2.6+(v-.5)*25,-2.53])
 for(let i=0;i<31;i++){
   let a=2*PI*(i+.51)/31,dx=.401*cos(a),dy=.324*sin(a),k=3.41*rnd(i+9.47)
   let q=ease(t,1.15+k*.26,2.62+k*.34)*(1-.98*ease(t,3.7+k*.27,5.41))
   if(q<.02)continue
   let size=q*(.21+.81*rnd(i+402)),sign=rnd(i+113)<.66
   grid(-9,5,7,(u,v)=>{
    let theta=a+(u-.5)*.217*(1-.89*v),nx=cos(theta),ny=sin(theta),
      uh=.482+(.36+.039*sin(i*6.24))*nx,vh=.5+(.271+.046*sin(i*29))*ny
    let m=sheet(uh,vh),h=(v*.69+v**4*.16)*size,bend=PI*v*q*.92
    let jag=(rnd(M.round(u*5)+i*67)-.5)*.24*v*v
    return [m[0]+nx*h*(-.36+.68*sin(bend-1.2))+jag*size,m[1]-ny*h*(-.36+.68*sin(bend-1.2))+.44*jag*size,m[2]+.01+h*(.64+.32*sin(bend))+jag*size*.43,u,v,sign?1:0]
   })
 }
 for(let layer=2;layer>=0;layer--){
 for(let seg=0;seg<4;seg++)grid(13,20,84,(u,v,i,j)=>{
  let seam=169-12*cl((v*812-610)/60)
  let sg=[0,seam,298,403+70*cl((v*812-524)/57)-17*cl((v*812-644)/30),568]
  u=mix(sg[seg],sg[seg+1],u)/568;
  let X=u*568,Y=v*812,l=seg
  let r=ease(t,.42+u*.72+v*.38,2.65+v*1.55),m=sheet(u,v),leg=max(0,(Y-537)/164),neck=(1-ease(X,120,240))*(1-ease(Y,125,460))
  let phase=sin((t-1.62)*1.66),stride=ease(t,1.55,2.55)*(1-.65*ease(t,5.8,7.7))
  let front=ease(t,1.3,3.8)*(1-ease(t,4.68,5.62));
  let pix0=w/568;let swing=([1,-1,-1,1][l]*phase*.199*stride+(l===0?-.85*front:l===1?-.18*front:.04*front))
  let kick=(l===0?.246*front:0)+max(0,-swing)*.17
  let tail=ease(X,440,548)*(1-ease(Y,68,401));
  let dz=.51+.37*(1-u)+.17*sin(u*PI)+.27*neck+.06*cos(v*5);
  let offset=(2-layer)*.042
  let x=baseX+(u-.5)*w-.70*pull-.67*run-4.36*ease(t,5.43,8.76)+leg*171*pix0*sin(swing)+(X-[144,196,429,490][l])*pix0*(cos(swing)-1)*cl(leg*4) -.21*neck*(1+.3*sin(t*2)) +tail*.13*sin(t*3)
  let y=h*(1-v)-.751*ease(t,2.24,3.92)+leg*171*pix0*(1-cos(swing))-.018*leg*stride+(X-[144,196,429,490][l])*pix0*sin(swing)*cl(leg*4)+neck*(.065*sin(2*t)-.112*exp(-((t-1.32)**2)*4.9))+(.044+breath+abs(phase)*.027)*(1-leg)+tail*.15*sin(t*2)
  let z=dz*1.66+.64*run+.62*leg*front*(l===0?1:.05)+leg*[.21,.07,.38,.31][l]+.1*sin(2*t)*neck;
  return [mix(m[0],x,r),mix(m[1],y,r),mix(m[2],z,r)+.009+r*.023+offset*(.08+.92*r),u,v,layer?.66:1,1]
 })
 }
 for(let i=0;i<145;i++){
  const start=.6+2.24*rnd(i)+.31*rnd(i+142),q=(t-start),sp=.028+rnd(i+9)*.112;
  if(q>0&&q<3.9){
    const a=rnd(2*i+14)*6.28,size=sp*(1-ease(q,1.65,3.5)),y0=.7+4.38*rnd(i+21);
    let x0=mix(-1.14,1.95,rnd(i-91)),x=x0+(x0>0?.81:-1)*q*(.13+rnd(i+19)),y=y0+q*(.45+1.67*rnd(i+52))-q*q*1.17,z=.26+q*(.57+rnd(i+291)*1.45)
    if(y<=.03)continue
    grid(-3,1,1,(u,v)=>[x+size*(u-.5)*cos(q*6+a),y+size*((u-.5)*sin(q*6+a)+.32*v*cos(q*4+a)),z+size*v*.52,u,v,1,rnd(i+391)])
  }
 }
 grid(19,1,1,(u,v)=>[-3.22+(u-.5)*.47,.669*(1-v),1.42+u*.04,u,v,1,1])
 }
 data.set([...eye,fov,...aim,width/height,...light,range,...center,g,0,t,userX,userY,0,0,0,0,width,height,0,angle,0,0,0,0])
 return data.subarray(0,idx)
}
function relief(t){
 if(t<3||t>14.67)return
 const H=E(t,4.4,10.3)
 // fold the original mark around the far side of the space
 function point(x,y,z,a){
   let h=x-35,b=y<16?1:-1
   let q=1.02-.46*H,ry=(.56-b*.11),X=h*q
   let Y=6.56-3.51*H+(16.3-y)*q*.94
   return [X,Y,-11+X*X*.007+z,a,0,h*.01,b]
 }
 for(let i=0;i<8;i++){
   let list=[glyph[i]]
   if(i===0||i===3){let x=6.65+(i===3?50:0);list.push([[x,4],[x+6.7,4],[x+6.7,7.05],[x,7.05]])}
   for(let path of list)for(let j=0;j<path.length;j++){
    let a=path[j],b=path[(j+1)%path.length]
    let dx=b[0]-a[0],dy=b[1]-a[1],l=M.hypot(dx,dy)
    grid(-22,12,1,(u,v)=>point(a[0]+u*dx,a[1]+u*dy,.02+v*1.65,1-v))
    grid(-22,12,1,(u,v)=>point(a[0]+u*dx-.088*v*dy/l,a[1]+u*dy+.088*v*dx/l,1.7,.16))
   }
 }
}
