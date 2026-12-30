const {sin,cos,PI,hypot,abs}=Math
const both=[-1,1]
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const unit=v=>v.map(c=>c/hypot(...v))
const shift=(p,d,t)=>p.map((x,i)=>x+d[i]*t)

export function paths(id,profile,R,timber,shade,stems){
  const {track,height,wide}=profile
  // Flat faces preserve the material index in the length of the normal.
  let grain=0
  function face(m,a,b,c,d){
    const u=sub(b,a),v=sub(c,a),w=hypot(...u),h=hypot(...v)
    const n=unit(cross(u,v)).map(q=>q*m),i=timber.count
    const swap=m<3?w>h:(m===3||m===6)&&abs(u[1])>abs(v[1])
    const add=(p,s,t)=>timber.add(...p,(swap?t:s)+grain,swap?s:t,...n)
    add(a,0,0);add(b,w,0);add(c,0,h);add(d,w,h)
    timber.quad(i)
  }
  function solid(m,low,high){
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face(m,low[i],high[i],low[j],high[j])
    }
    face(m,low[0],low[1],low[3],low[2])
    face(m,high[0],high[3],high[1],high[2])
  }
  function block(m,x,y,z,w,h,d=w,W=w,D=d,dx=0){
    const rect=(a,b,c,e)=>[[a-c/2,b,z-e/2],[a+c/2,b,z-e/2],[a+c/2,b,z+e/2],[a-c/2,b,z+e/2]]
    solid(m,rect(x,y,w,d),rect(x+dx,y+h,W,D))
  }
  function pole(m,a,b,r,n=7,cap=false){
    const axis=unit(sub(b,a)),u=unit(cross(axis,abs(axis[1])>.95?[1,0,0]:[0,1,0])),v=cross(axis,u)
    const rim=(p,t)=>shift(shift(p,u,r*cos(t)),v,r*sin(t))
    for(let i=0;i<n;i++){
      const t=i*2*PI/n,s=(i+1)*2*PI/n
      const p=rim(b,t),q=rim(b,s)
      face(m,rim(a,t),rim(a,s),p,q)
      if(cap)face(m,b,p,q,q)
    }
  }
  function barrier(a,b,r){
    const delta=sub(b,a),steps=Math.ceil(hypot(...delta)/(.28+r))
    for(let j=0;j<=steps;j++){
      const [x,,z]=shift(a,delta,j/steps)
      stems.push({x,z,r})
      shade(x,z,.34+r)
    }
  }

  // The edging follows the trail in short sections, with the rails lashed to a separate post.
  if(id===3||id===17)for(const side of both){
    const brush=id===3
    function foot(z){
      const x=track(z)+side*(wide+.02)
      return [x,height(x,z),z]
    }
    for(let j=-24;j<=24;j++){
      const [x,y,z]=foot(j*1.8),[X,Y,Z]=foot((j+1)*1.8)
      if(!brush&&(j===-8||j===3||j===13))continue
      const a=(h,inset=0,l=0)=>[x-side*inset,y+h,z+l]
      const b=(h,inset=0,l=0)=>[X-side*inset,Y+h,Z+l]
      pole(2,a(-.18),a((brush?1.14:1.02)+R(-.023,.023)),.056,9,true)
      barrier(a(0),b(0),.06)
      if(!brush){
        for(const h of [.29,.88])pole(2,a(h,.043),b(h,.043),.058)
        pole(1,a(.3),b(.88),.033)
        pole(1,a(.88),b(.3),.033)
        continue
      }
      const panel=(m,l,h,r,t)=>side<0?face(m,l,h,r,t):face(m,r,t,l,h)
      panel(9,a(-.17),a(1.04),b(-.17),b(1.04))
      for(let i=0;i<25;i++){
        const h=.02+.042*i+R(-.01,.01),k=h+R(-.023,.023),r=R(.004,.016)
        panel(i%4?2:1,a(h,.009),a(h+r,.013),b(k,.009),b(k+r,.013))
      }
      for(const h of [.19,.61,1.04]){
        pole(1,a(h,.065,-.012),b(h,.065,.012),.034)
        for(const l of [-.041,.041]){
          pole(2,a(h,.065,l-.009),a(h,.065,l+.009),.038,6)
        }
        for(const sign of both)pole(2,a(h-.061,.079,-sign*.051),a(h+.061,.109,sign*.051),.008,4)
      }
      pole(1,a(-.03,.027,.89),a(1.068,.027,.89),.023,6,true)
    }
  }

  if(id===22){
    // Narrow gaps, dark runners under the planks, and recessed pairs of nail heads.
    function deck(z,u,v){
      const x=track(z)
      return [x+u,height(x,z)-.015*sin(3*x+sin(2*z))*cos(3*z)+.17+v,z]
    }
    for(let i=-292;i<=292;i++){
      const z=i*.15,w=R(.79,.805),h=R(-.003,.003)
      grain=R(0,8)
      function plank(y){
        return [deck(z-.07,-w,y),deck(z-.07,w,y),deck(z+.07,w,y),deck(z+.07,-w,y)]
      }
      solid(i%9===3?1:2,plank(h-.061),plank(h))
      for(const s of both){
        const l=s*.588
        if(i%6===0){
          const beam=y=>[deck(z-.45,l-.054,y),deck(z-.45,l+.054,y),deck(z+.45,l+.054,y),deck(z+.45,l-.054,y)]
          solid(2,beam(-.18),beam(-.062))
          const [x,y,t]=deck(z,l,-.16)
          block(2,x,y-.46,t,.118,.473)
          shade(x,t,.67)
        }
        for(const k of both){
          const [x,y,t]=deck(z+k*.038,l,h+.001)
          face(7,[x-.009,y,t],[x,y,t+.009],[x,y,t-.009],[x+.009,y,t])
        }
      }
    }
  }

  if(id===4||id===7){
    const sites=[-3.3,-8.5,-15,-23,-30,-37,4,11,18,26,34]
    sites.forEach((z,i)=>{
      const low=id===7
      if(low&&i%3===1)return
      const side=i%2?1:-1,x=track(z)+side*(wide+.21),y=height(x,z)
      stems.push({x,z,r:.27});shade(x,z,.77)
      const slab=(a,w,h,W=w,m=8)=>block(m,x,y+a,z,w,h,w,W,W)
      const t=low?.27:.68
      slab(-.17,.49,.23,.46)
      if(low){
        for(const u of both)for(const v of both)
          block(8,x+u*.147,y+.06,z+v*.147,.103,.21,.103,.072,.072,-u*.031)
      }else{
        slab(.06,.395,.11,.23)
        slab(.17,.174,.375,.145)
        slab(.545,.189,.052)
        slab(.597,.216,.083,.32)
      }
      slab(t,.431,.058)
      slab(t+.058,.363,.035,.316)
      for(const u of both)for(const v of both)
        block(8,x+u*.128,y+t+.093,z+v*.128,.062,.237)
      slab(t+.33,.343,.048,.419)
      const e=low?.86:.61
      slab(t+.378,e,.044,e-.044,7)
      slab(t+.422,e-.044,.06,e*.52,7)
      slab(t+.482,e*.52,.095,.132,7)
      slab(t+.577,.141,.035,.104)
      slab(t+.612,.082,.054,.135)
      slab(t+.666,.135,.103,.019)
    })
  }

  if(id===5){
    // Candi bentar. The inner faces are vertical cuts through a single stepped form.
    const z=-6.2,cx=track(z),y=height(cx,z)
    for(const s of both){
      const edge=cx+s*1.07
      function course(m,a,h,w,d,W=w,D=d){
        block(m,edge+s*w/2,y+a,z,w,h,d,W,D,s*(W-w)/2)
      }
      course(7,-.48,.92,1.89,1.61)
      course(7,.44,.14,1.89,1.61,1.71,1.36)
      course(6,.58,.35,1.64,1.32)
      course(7,.93,.104,1.72,1.46)
      course(7,1.034,.138,1.72,1.46,1.48,1.23)
      course(6,1.172,1.122,1.36,1.13,1.3,1.11)
      course(7,2.294,.112,1.33,1.15,1.54,1.42)
      course(7,2.406,.095,1.57,1.46)
      for(const sign of both){
        const center=edge+s*.695,p=z+sign*.575
        for(const side of both){
          block(7,center+side*.48,y+1.21,p,.078,1.037,.125)
          for(const a of [1.22,1.33,2.08,2.19])
            block(7,center+side*.48,y+a,p,.16,.052,.17)
        }
        const carving=(u,v,r,d,m=7)=>pole(m,[u,v,p-sign*.062],[u,v,p+sign*d],r,10,true)
        for(let j=0;j<12;j++){
          const angle=j*PI/6
          carving(center+.25*cos(angle),y+1.74+.25*sin(angle),.088,.073)
        }
        carving(center,y+1.74,.238,.115)
        carving(center,y+1.74,.167,.139,6)
        carving(center,y+1.74,.082,.174)
      }
      let a=2.501
      for(let k=0;k<4;k++){
        const w=1.38-.29*k,d=1.26-k*.227
        course(6,a,.283,w-.08,d-.095,w-.16,d-.17)
        course(7,a+.283,.066,w-.077,d-.05,w+.055,d+.085)
        course(7,a+.349,.068,w+.086,d+.091)
        course(7,a+.417,.149,w+.035,d+.043,w-.216,d-.183)
        for(const j of both){
          const X=edge+s*(w-.043),Z=z+j*(d*.5-.033)
          block(7,X,y+a+.383,Z,.183,.16,.183,.095,.095,s*.074)
          block(7,X+s*.074,y+a+.543,Z,.095,.146,.095,.012,.012,s*.054)
        }
        a+=.566
      }
      course(7,a,.062,.376,.487)
      course(7,a+.062,.331,.321,.407,.032,.049)
      for(const t of [-.42,.42])barrier([edge+s*.33,y,z+t],[edge+s*1.61,y,z+t],.37)
    }
  }

  if(id===19){
    const z=-6,cx=track(z),y=height(cx,z)
    for(const s of both){
      const x=cx+1.52*s
      block(6,x,y-.18,z,.816,.42,.945)
      block(8,x,y+.24,z,.83,.085,.964,.723,.867)
      block(6,x,y+.325,z,.642,1.648,.818)
      block(8,x,y+1.973,z,.651,.103,.826,.805,.938)
      block(6,x,y+2.076,z,.831,.124,.973)
      shade(x,z,1.24)
      stems.push({x,z,r:.54})
      for(let j=-145;j<145;j++){
        const u=j*.297,l=.145
        const p=(a,h,v)=>[track(a)+s*wide+v,height(track(a)+s*wide,a)+h,a]
        const course=h=>[p(u-l,h,-.088),p(u-l,h,.088),p(u+l,h,.088),p(u+l,h,-.088)]
        solid(6,course(-.125),course(.096))
      }
    }
    // Radial voussoirs and a projecting limestone keystone.
    for(let j=0;j<29;j++){
      const a=(j+.008)*PI/29,b=(j+.992)*PI/29,key=j===14,h=key?.53:.404
      const point=(t,r,d)=>[cx+cos(t)*r,y+2.2+sin(t)*r,z+d]
      const arch=t=>[point(t,1.22,-h),point(t,key?1.94:1.817,-h),point(t,key?1.94:1.817,h),point(t,1.22,h)]
      solid(key?8:6,arch(a),arch(b))
    }
  }

  if(id===18){
    const cx=6.68,cz=-11.34
    function house(m,x,y,z,w,h,d,W=w,D=d){
      block(m,cx+x,.05+y,cz+z,w,h,d,W,D)
    }
    house(7,0,-.16,0,8.25,.54,5.69)
    house(5,0,.38,0,8,2.48,5.44)
    house(2,0,.33,0,8.47,.14,5.94)
    for(const sign of both){
      const end=sign*2.766
      for(const y of [.48,.95,2.34,2.75]){
        house(2,0,y,end,8.4,.121,.147)
        house(2,4.05*sign,y,0,.147,.121,5.55)
      }
      for(let j=-3;j<=3;j++){
        house(2,j*1.348,.37,end,.144,2.54,.203)
        if(j===3)continue
        const x=(j+.5)*1.348
        if(j!==-3&&j!==2){
          house(2,x,.48,end,1.215,1.86,.084)
          house(5,x,.734,end+sign*.05,1.063,1.468,.013)
          for(let k=-3;k<=3;k++)house(2,x+k*.144,.731,end+sign*.067,.024,1.476,.025)
          for(let k=0;k<4;k++)house(2,x,.878+.389*k,end+sign*.067,1.087,.029,.031)
        }else{
          for(let k=-4;k<=4;k++)house(2,x+k*.134,.514,end,.129,.458,.139)
        }
      }
      for(let j=-2;j<=2;j++){
        house(2,4.044*sign,.399,1.345*j,.179,2.477,.135)
        if(j===2)continue
        for(let k=0;k<9;k++)house(2,4.033*sign,.454,1.345*j+.142*(k+1),.118,.487,.133)
      }
      for(let i=-15;i<=15;i++)house(2,i*.328,2.69,sign*3.234,.082,.156,1.119)
      for(let k=0;k<8;k++)house(2,0,.347,sign*(2.88+k*.108),8.64,.077,.101)
      for(const x of [-4,-2,0,2,4])house(2,x,-.05,sign*3.51,.124,.431,.134)
      for(let i=-7;i<=7;i++){
        const x=cx+i*.55
        stems.push({x,z:cz+sign*2.68,r:.32})
        shade(x,cz+sign*3.27,1.79)
      }
      for(let i=-4;i<=4;i++)stems.push({x:cx+sign*4,z:cz+i*.56,r:.31})
    }
    house(8,-1.35,-.032,3.939,1.61,.221,.69)
    house(8,-1.35,.187,3.774,1.61,.124,.39)
    // Thick reed thatch with a raised ridge and crossed bamboo fixings.
    house(2,0,2.737,0,10.145,.185,7.896)
    house(3,0,2.912,0,10.201,.466,7.936,10.075,7.798)
    house(3,0,3.378,0,10.075,2.954,7.798,7.86,1.148)
    house(3,0,6.332,0,7.86,.526,1.148,7.86,.264)
    house(2,0,6.823,0,8.112,.194,.352)
    for(const s of both){
      for(let i=-8;i<=8;i++)pole(2,[cx+i*.467,6.363,cz+s*.68],[cx+i*.467,7.246,cz-s*.331],.046,6,true)
      for(let i=0;i<160;i++){
        const x=cx-5.075+i*.064
        pole(3,[x,2.966+R(-.092,.01),cz+s*3.966],[x,3.439,cz+s*3.895],R(.014,.035),4)
      }
      for(let i=-4;i<=4;i++)house(2,i*.85,2.459,s*3.047,.119,.322,.166)
      house(2,0,2.514,s*3.116,9.446,.137,.138)
    }
    shade(cx,cz,4.43)
  }
}
