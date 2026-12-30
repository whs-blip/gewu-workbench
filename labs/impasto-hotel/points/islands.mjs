// The little islands are defined in model coordinates, Y up. All pigment is sampled on the geometry.
export function island(day=false){
 const {sin,cos,PI,sqrt,abs,pow,floor,min,max,hypot,exp}=Math,tau=PI*2
 let seed=day?1886:1999
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const J=()=>rand()-.5,pick=a=>a[floor(rand()*a.length)],clip=x=>max(0,min(x,1))
 const data=[],wires=[],glow=[],colors=new Map()
 function rgb(hex){
  if(Array.isArray(hex))return hex
  if(!colors.has(hex)){let n=parseInt(hex,16);colors.set(hex,[n>>16,n>>8&255,n&255])}
  return colors.get(hex)
 }
 function dye(a,b,u){a=rgb(a);b=rgb(b);return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]}
 function point(x,y,z,c,s=.043,k=1,a=0,kind=0){
   c=rgb(c);k*=1+J()*.36
   let fleck=J()*17
   data.push(x,y,z,clip((c[0]*k+fleck)/255),clip((c[1]*k+J()*16)/255),clip((c[2]*k-fleck)/255),s*(.72+rand()*.66),a+J()*.92,rand(),kind)
 }
 function line(A,B){wires.push(...A,...B)}
 function rod(A,B,c,s=.033,dot=.015){
  const [x,y,z]=A,dx=B[0]-x,dy=B[1]-y,dz=B[2]-z,n=hypot(dx,dy,dz)/dot
  if(n>11)line(A,B)
  for(let i=0;i<=n;i++){let f=i/n;point(x+dx*f+J()*s*.22,y+dy*f+J()*s*.22,z+dz*f+J()*s*.22,c,s,1,Math.atan2(dy,dx))}
 }
 function patch(A,U,V,palette,step=.026,s=.046,k=1){
  const n=Math.ceil(hypot(...U)/step),m=Math.ceil(hypot(...V)/step)
  const at=(u,v)=>[A[0]+u*U[0]+v*V[0],A[1]+u*U[1]+v*V[1],A[2]+u*U[2]+v*V[2]]
  line(A,at(1,0));line(A,at(0,1));line(at(1,1),at(0,1));line(at(1,1),at(1,0))
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    let u=(i+rand())/n,v=(j+rand())/m
    point(...at(u,v),pick(palette),s,k*(1+.07*sin(u*19+sin(v*13)*.4)),1.45)
  }
 }
 function ovoid(x,y,z,rx,ry,rz,cols,n,s=.046,k=1,shag=.1){
   for(let i=0;i<n;i++){
    let u=rand()*tau,v=J()*2,r=sqrt(1-v*v),m=1+J()*shag
    let a=r*cos(u),b=r*sin(u)
    point(x+rx*a*m,y+ry*v*m,z+rz*b*m,pick(cols),s,k*(.85+.28*v-.17*a+.16*b),u)
   }
   if(ry>.24)for(let axis=0;axis<4;axis++)for(let j=0;j<20;j++){
    let at=t=>[x+rx*sin(t)*cos(axis*.785),y+ry*cos(t),z+rz*sin(t)*sin(axis*.785)]
    line(at(j*.31416),at((j+1)*.31416))
   }
 }
 function taper(x,y,z,h,r,t,cols,fac=1,n=0){
  n=n||Math.ceil((r+t)*h*4300)
  for(let i=0;i<n;i++){
   let u=rand()*tau,v=rand(),w=(r+(t-r)*v)*(1+J()*.065)
   point(x+w*cos(u),y+h*v,z+w*sin(u),pick(cols),.041,fac*(.91-.19*cos(u)+.14*sin(u)),1.5)
  }
  for(let j=0;j<8;j++){let a=j*.7854;line([x+r*cos(a),y,z+r*sin(a)],[x+t*cos(a),y+h,z+t*sin(a)])}
 }
 function ring(x,y,z,r,c,s=.04){
   for(let i=0;i<r*380;i++){let a=i/r*.016535;point(x+r*cos(a),y,z+r*sin(a),c,s)}
 }
 const blue=['1b2f60','315886','356986','163657','536aab','397da1','203963'],milk=['f6e4b2','ffd680','ffe5a3','fffcce'],lit=['ffaf48','ffdf64','fff0b3','ffcb7a'],earth=['223354','293858','272d51','53518b','424575']
 const sunny=['6bb7c4','aedcdc','689bc3','7baace','7c92b7','c1d5d3','81c1d6','d0dfd9'],grass=['c4cd61','e7d667','adc455','9eb955','f3d579','a8c55e','86b764','efd483'],forest=['344f58','48644c','6d8851','3e765c','457460','3d6864','506375']
 function coast(x){return day?1.28-.085*x*x+.27*sin(1.48*x-.34):1.1+.53*cos(1.25*x-.7)-.04*x*x}
 function land(x,z){
   const l=coast(x)-z
   if(l<0)return 0
   let roll=.035*sin(x*3+z*5)+.048*cos(x*2.9-z*1.7)
   if(day)return .065+min(.36,l*.23)+roll*.66
   return min(.87,l*.98+.13)*(.86+.065*cos(x*1.9)+roll)+max(0,-z-1.8)*(.33+.21*sin(x*2.8))
 }
 const boundary=a=>1+.035*sin(5*a+1)+.016*sin(9*a)+.012*cos(13*a+.2)
 function rim(t,q){return [4.72*q*cos(t)*boundary(t),3.84*q*sin(t)*boundary(t)]}
 const trees=day?[[-2.7,-1.73,1.93,1.12],[-1.48,-2.1,2.26,1.06],[1.36,-1.68,2.78,1.16],[2.82,-1.24,2.23,1.07],[3.1,.05,1.58,.87]]:[[-3.74,-.87,1.4],[-3.25,-1.7,1.8],[-3.93,-1.18,1.1],[-2.69,-.19,1.25],[.99,-2.4,1.93],[1.55,-2.38,1.4],[1.62,-.56,1.16],[2.04,-.62,1.38],[3.78,-1.32,1.05],[3.83,-1.68,1.38]]
 for(let i=0;i<104000;i++){
   const t=rand()*tau,q=sqrt(rand()),[x,z]=rim(t,q),h=land(x,z),l=coast(x)-z
   const brush=sin(26*z+sin(x*3+z*2)*1.13+sin(7*x)*.4)
   if(l<0){
     const w=.36*brush+.25*cos(9*z+x+sin(2*x))+.39*sin(z*14+x*2+.2*brush)
     const glint=day?abs(sin(x*1.85+sin(z))):min(abs(x+2.54+.13*sin(16*z)),abs(x-2.87)*1.9,abs(x+.46)*1.9)
     let c=day?pick(sunny):pick(blue),k=day?.97+.2*w:.82+.35*w
     if(l>-.18&&rand()<.74||day&&rand()<.062)c=day?pick(milk):'8fb5bc'
     if(!day&&glint<.1+.32*rand()&&rand()<.65+.35*brush){c=pick(lit);k=glint<.14?1.12:.8}
     if(rand()<.052)c=day?'9e96c0':'578ba7'
     point(x,w*.028,z,c,.049,k,-.13+.18*w,1)
   }else{
     let k=1+.09*sin(x*6+sin(z*5))+.06*brush
     let c=day?pick(grass):pick(earth)
     if(day){
       let shade=trees.some(([tx,tz,ty,sz])=>hypot(x-tx-.73,z-tz-.6)<sz*(1+.07*brush))||z< -2.6
       if(shade)c=pick(forest)
       if(l<.105)c=pick(milk)
       if(rand()<.029)c=pick(['f6e0b2','d27147','e78159','e4a7ba'])
     }else{
       if(l<.24+.04*brush)c=pick(['526688','777490','827b93','414562'])
       else if(l<.51||abs(x+.55+.5*sin(2*z))<.26&&z>0)c=pick(['de924a','bc8050','876054','ffc269'])
       else if(z< -1.65)c=pick(['217379','245558','203857','31515d'])
       if(rand()<.04)c=pick(['c67b57','778798','657098'])
     }
     point(x,h+J()*.023,z,c,.045,k,.11)
   }
 }
 for(let i=0;i<24000;i++){
   let t=rand()*tau,q=rand(),[x,z]=rim(t,1-.17*pow(q,3)),[a,b]=rim(t,1),h=land(a,b),y=h*(1-q)-q*.82
   const c=day?dye('6797a7','193052',q):dye('274973','111d39',q)
   point(x,y+J()*.035,z,c,.046,.91+.21*sin(27*y+sin(t*5))+.14*sin(6*t),.2)
 }
 for(let j=1;j<=16;j++)for(let i=0;i<96;i++){
  function at(q,u){const [x,z]=rim(u,q);return[x,land(x,z)+.015,z]}
  let t=i/96*tau;line(at(j/16,t),at(j/16,t+tau/96));if(i%2===0)line(at(j/16,t),at((j-1)/16,t))
 }
 function sail(x,z,h,hue){
  ovoid(x,.06,z,.48*h,.078*h,.134*h,['422d40',hue,'62393a'],380,.032)
  rod([x,.05,z],[x,.06+h,z],'e4cb9b',.025)
  for(let j=0;j<900*h*h;j++){
    let v=rand(),u=(rand()>.42?-.39:.27)*rand()*(1-v)
    point(x+u*h,.16+h*v*.88,z+.083*sin(7*u)*(1-v),u>0?hue:pick(milk),.033,1+.1*sin(8*u))
  }
 }
 function lamp(x,z){
  let y=land(x,z);glow.push(x,y+.39,z,.58)
  rod([x,y,z],[x,y+.37,z],'54405a',.036)
  ovoid(x,y+.39,z,.047,.071,.047,lit,55,.038,1.32)
  for(let i=0;i<55;i++){let u=J()*.28,v=J()*.28;point(x+u,land(x+u,z+v)+.026,z+v,pick(lit),.033,.97-hypot(u,v)*2)}
 }
 function cypress(x,z,h){
  let y=land(x,z)-.045
  rod([x,y,z],[x,y+h,z],'141e2c',.054)
  for(let i=0;i<1480*h;i++){
    const u=rand(),t=rand()*tau,w=(.03+.135*pow(sin(PI*u),.62))*(1.32-u*.82)*(.6+.58*rand())*h
    point(x+w*cos(t)+.057*sin(u*4),y+.05+u*h,z+w*sin(t),pick(['09383d','152849','0e233c','112338','286567','48635f','122646']),.039,1-.32*cos(t)+u*.24,1.35)
  }
  line([x,y,z],[x,y+h,z])
 }
 function house(x,y,z,w,h,d,stories,cols,tall=false){
   const lx=x-w/2,rx=x+w/2,f=z+d/2,b=z-d/2,top=y+h,V=[0,h,0],W=[w,0,0],D=[0,0,d]
   patch([lx,y,f],W,V,cols,.023,.04,1)
   patch([lx,y,b],W,V,cols,.026,.044,.64)
   patch([lx,y,b],D,V,cols,.023,.04,1.08)
   patch([rx,y,b],D,V,cols,.023,.04,.58)
   const roof=['182341','132439','334968','3c5a76','1e3355'],chalk='e4b680'
   const rise=tall?.47:.21
   for(let s of [-1,1])patch([lx,top,z+s*d*.54],W,[0,rise,-s*d*.54],roof,.022,.044,s>0?1.1:.82)
   rod([lx,top+rise,z],[rx,top+rise,z],'639499',.044)
   let n=Math.max(2,Math.round(w/.365))
   for(let j=0;j<stories;j++){
    let v=y+h*(j+.5)/stories
    if(tall){
     for(let a of [f+.02,b-.02])rod([lx,v+h*.44/stories,a],[rx,v+h*.44/stories,a],chalk,.031)
     for(let a of [lx-.02,rx+.02])rod([a,v+h*.44/stories,b],[a,v+h*.44/stories,f],chalk,.029)
    }
    for(let side of [-1,1])for(let u=0;u<n;u++){
     let px=lx+w*(u+.5)/n,pz=z+side*(d/2+.019)
     let bright=rand()>.2,ww=w/n*.49,hh=h/stories*.58
     patch([px-ww*.5,v-hh*.52,pz],[ww,0,0],[0,hh,0],bright?lit:['102744','12253a'],.018,.033,bright?1.12:1)
     if(tall){
      if(bright&&side===1)glow.push(px,v,pz,.43)
      rod([px,v-hh*.5,pz+side*.016],[px,v+hh*.49,pz+side*.016],'765143',.018,.01)
      rod([px-ww*.62,v-hh*.48,pz+side*.03],[px+ww*.62,v-hh*.48,pz+side*.03],'462a39',.044)
      if(!j&&side===1)patch([px-w/n*.47,v+hh*.42,pz],[w/n*.93,0,0],[0,-.1,.18],['a33137','df593a','a02e35'],.014,.03)
     }
    }
    for(let u=0;u<3;u++)for(let s of [-1,1])patch([x+s*(w/2+.018),v-h*.2/stories,z+d*(u/3-.41)],[0,h*.46/stories,0],[0,0,d*.158],rand()<.68?lit:['17324d'],.02,.036)
   }
   if(tall)for(let px of [lx+.23,rx-.23])taper(px,top+.24,z,.51,.094,.075,['a4614d','995944','996350'])
 }

 function star(x,y,z,r,moon=false){
  glow.push(x,y,z,moon?2.36:r*8)
  // Radiating strokes on a shell. The outer broken rings are actual pigment.
  let n=moon?5800:415
  for(let i=0;i<n;i++){
   let t=rand()*tau,q=rand(),u=q<.65?sqrt(q/.65):1.11+floor(rand()*4)*.15+.05*J()
   const c=q<.64?pick(milk):pick(['efb244','ffe48b','7ca4ae','5c9ab2','efb244'])
   point(x+cos(t)*u*r,y+sin(t)*u*r,z+.25*r*Math.sqrt(Math.max(1-u*u,0))+.04*J(),c,moon?.051:.034,q<.64?1.2:1.4-u*.34,t+PI/2)
  }
 }
 function night(){
  house(-.66,.48,-.79,2.82,1.94,1.49,4,['936052','c88853','a35d40','aa6445','776178','bc8054','d0894d'],true)
  for(let j=0;j<6;j++){
    let x=-1.89+j*.49
    patch([x-.082,2.51,-.208],[.17,0,0],[0,.23,0],['ffe389','ffd060','ffe3ac'],.016,.029)
    rod([x-.12,2.78,-.20],[x+.12,2.78,-.20],'573344',.032)
  }
  const x=.59,z=-.15
  taper(x,.58,z,2.24,.412,.41,['bf7651','d48b60','ac6254','9c674a'],1)
  for(let i=0;i<4;i++){
   ring(x,1.2+i*.49,z,.415,'e6ad65')
   for(let j=0;j<8;j++){
    let a=tau*j/8
    for(let k=0;k<3;k++){let b=a+.069*k;rod([x+.423*cos(b),1.278+i*.49,z+.423*sin(b)],[x+.423*cos(b),1.57+i*.49,z+.423*sin(b)],pick(lit),.037)}
   }
  }
  ring(x,2.85,z,.46,'f3c88a',.067)
  ovoid(x,2.92,z,.447,.46,.45,['205460','349080','2b6875','29466b','22586a'],3350,.035)
  taper(x,3.13,z,.69,.33,.008,['255669','35737c','318583'])
  for(let j=0;j<8;j++){let a=j*.785;rod([x+.421*cos(a),3.09,z+.42*sin(a)],[x,3.68,z],'c09e5b',.021)}
  rod([x,3.65,z],[x,4.02,z],'f4c761');ovoid(x,3.95,z,.067,.067,.067,milk,92,.032)
  for(let i=0;i<12;i++){
    let cx=-3.38+i*.558,cz=-2.35+J()*.43
    if(Math.hypot(cx/4.6,cz/3.6)<.997)house(cx,land(cx,cz)-.16,cz,.54,.42+rand()*.6,.76,2,pick([['516886','566798'],['b06849','c18861'],['347788','506e86']]))
  }
  for(let [tx,tz,ty] of trees)cypress(tx,tz,ty)
  for(let j=0;j<22;j++){let u=-4.02+j*.38;lamp(u,coast(u)-.332)}
  // The lighthouse and the little harbor
  let a=2.9,b=-.42;glow.push(a,2.19,b,1.16)
  taper(a,.41,b,1.64,.29,.16,['dbcfb4','adc3cc','fff2cf','e9bd90'])
  taper(a,1.54,b,.18,.227,.214,['bb3831','ff6732'])
  ring(a,2.04,b,.241,'18263b',.065)
  taper(a,2.06,b,.28,.16,.16,lit,1.37)
  taper(a,2.34,b,.18,.26,.008,['d94531','e25e4c'])
  for(let i=0;i<8;i++){let t=i*tau/8;rod([a+.175*cos(t),2,b+.175*sin(t)],[a+.175*cos(t),2.36,b+.175*sin(t)],'3d3135',.022)}
  for(let i=0;i<2900;i++){let s=rand();point(a-1.86*s,2.18+J()*(s*.64+.12),b+s*1.23+J()*.36,pick(milk),.018,.98-s*.45,0,3)}
  for(let u=-2.25;u<-1.03;u+=.073)patch([u,.12,.63],[.066,0,0],[0,0,.25],['a6593c','c68656'],.022,.035)
  sail(1.52,2.57,.73,'cc6039');sail(-2.71,1.38,.57,'957abe');sail(3.66,.81,.42,'e48942')
  star(-2.54,3.95,-1.91,.49,true)
  for(let [u,v,z] of [[-3.6,3.23,-1.62],[-1.48,3.84,-2.07],[-.84,4.27,-2.3],[.91,4.21,-2.5],[1.58,3.55,-2.28],[2.78,3.13,-2.05],[3.54,2.83,-1.88]])star(u,v,z,.05+rand()*.065)
  // Broken sweeps of ultramarine sky, interrupted by the rooftop silhouettes.
  for(let j=0;j<19800;j++){
    let x=J()*7.94,d=x-1.68,t=rand()*tau,r=rand(),y=3.23+sin(x*1.7)*.32+sin(x*2.5)*.26,z=-2.91,dir=cos(x*2)*.57
    if(j<8400){const a=r*9.9+t*.2;x=1.75+(r+.022)*.9*cos(a);y=3.44+(r+.022)*.68*sin(a);dir=a+1.43;z=-2.74+r*.32}
    else {y+=.18*sin(3*t)+.11*t-.26;z+=sin(t)*.18}
    point(x+.12*J(),y+.11*J(),z+.21*J(),pick(['2176b1','3759a3','55aeb2','4f749d','98cfc6','355594','364e83']),.047,.82+.31*sin(40*r),dir,2)
  }
 }
 function tree(x,z,h,r){
   let y=land(x,z)
   taper(x,y,z,h,.1,.041,['835b45','ab734c','544c47','765344'])
   for(let i=0;i<8;i++){
    let u=i*.7854+.21,bx=x+r*.55*cos(u),bz=z+r*.57*sin(u),by=y+h+J()*.61
    rod([x,y+h*.35,z],[bx,by,bz],'684732',.072)
    let green=pick([['79923f','94b75c','ccce54','477342','95a833','3c714d','93ba56'],['396757','498962','9ab54e','82b157','b7ca53','8dba70'],['83943b','c6c336','c99738','aacb52','d1c556','7fa745']])
    ovoid(bx,by,bz,r*.6,r*.56,r*.61,green,1770,.058,1.06+.15*cos(u),.51)
   }
   ovoid(x,y+h+.32,z,r*.77,r*.56,r*.72,['b4bf50','d1cc62','e0cb54','87b865','d4c657'],2350,.067,1.07,.39)
 }
 function person(x,z,h,coat,umbrella=null,sitting=false){
   let y=land(x,z),r=h*.138
   if(sitting){rod([x,y+.05,z],[x+.25,y+.04,z+.15],coat,.088);h=h*.57}
   taper(x,y,z,.49*h,r*1.28,r*.55,[coat,coat,'3d4555'],1.1,435)
   taper(x,y+.48*h,z,.29*h,r*.61,r*.88,[coat,coat,coat,'e6bd8c'],1,263)
   ovoid(x,y+.88*h,z,.097*h,.116*h,.094*h,['dfa981','edbf96','b87b56'],112,.026)
   ovoid(x,y+.97*h,z,.152*h,.041*h,.14*h,['754d38','dbb062','f0c974'],123,.029)
   if(umbrella){
     let a=x+r*.86,b=z+.021
     rod([x,y+h*.6,z],[a,y+h*.6,b],'db9a7a',.041)
     rod([a,y+h*.51,b],[a,y+h*1.47,b],'5d3e3c',.018,.009)
     for(let i=0;i<1720;i++){
       let t=rand()*tau,f=sqrt(rand()),rr=f*h*.431
       point(a+rr*cos(t),y+h*(1.41-.19*f*f)+.013*sin(t*10)-rr*.21*cos(t),b+rr*sin(t),sin(t*5)>.12?umbrella:pick(milk),.034,.96+.16*sin(t*10))
     }
   }
 }
 function garden(){
   for(let q of trees)tree(...q)
   person(1.48,.67,.91,'31273b','d44833')
   person(1.07,.48,.91,'324350')
   person(.49,.36,.51,'f6e4b0')
   person(-1.33,.66,.69,'b64533','e4773e')
   person(-1.67,.31,.51,'fff2bf')
   person(-.62,-.71,.63,'554289','8f6eb1')
   person(.02,-1.49,.59,'f9bb54')
   person(-2.45,-.47,.7,'144066',null,true)
   person(-2.03,-.55,.77,'e98c36',null,true)
   person(2.14,-.11,.57,'c13c32',null,true)
   person(2.64,.06,.89,'426993',null,true)
   person(-3.27,-.54,.6,'825272')
   for(let j=0;j<3;j++){let x=-.2+j*.18;ovoid(x,land(x,.85)+.058,.85,.085,.072,.064,['c76632','d88e54'],48,.029)}
   sail(-2.29,1.91,1.16,'e74f2f');sail(-3.43,1.28,.56,'8d78ac');sail(2.54,2.04,.69,'e88c30')
   for(let n=0;n<10;n++){
    let x=J()*5,y=3.07+.24*sin(x*3)+rand()*.43,z=-2.62+.26*sin(n*4)
    ovoid(x,y,z,.54,.15,.21,['e1e6df','b8d8df','fff0ce','ebf2e9','e7d7ce'],670,.047,1.08,.47)
   }
   for(let i=0;i<320;i++){
    let x=J()*7.5,z=J()*2.4-.54,y=land(x,z)
    if(!y)continue
    for(let j=0;j<6;j++)point(x+J()*.12,y+.053+J()*.033,z+J()*.12,pick(['fb6534','ffe9ba','ffee96','bc7195','f39f50']),.032)
   }
 }
 if(day)garden();else night()
 let count=data.length/10
 // Print heads have their own geometry and do not enter the PLY export.
 for(let lane=-1;lane<=1;lane++){
  for(let j=0;j<5;j++){
   const r=j===0?.56:.25+rand()*.18
   let cx=j===0?0:J()*.94,cy=j===0?0:J()*.31,cz=j===0?0:J()*1.33
   for(let i=0;i<1840;i++){
    let a=rand()*tau,v=J()*2,u=sqrt(1-v*v),s=r*(.71+rand()*.46)
    point(cx+s*u*cos(a),cy+v*s*.7,cz+u*sin(a)*s*1.38,pick(day?['ffe1a4','f6eee2','dbeff5','fedfc3']:['f7e2bd','bee1eb','fbeacb','afc3dd']),.039,.88+v*.25-u*cos(a)*.09,a,lane+6)
   }
  }
 }
 return {glow:new Float32Array(glow),xyz:new Float32Array(data),wire:new Float32Array(wires),count}
}

