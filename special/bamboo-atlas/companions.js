// Companion plants use the same terrain, shade field and wind as the bamboo.
export function companions(id,profile,R,wood,leaves,shade,stems){
  if([0,1,3,4,19].includes(id)||id<0)return
  const {track,height,wide,water}=profile
  const {cos,sin,abs,PI,hypot}=Math, full=PI*2
  const conifer=[2,8,10,16,17].includes(id), palm=[5,7,11,12,13,21,22].includes(id)
  const point=(p,a,d,h)=>[p[0]+cos(a)*d,p[1]+h,p[2]+sin(a)*d]
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

  // Sweep bark rings normal to the branch tangent, keeping the seam on one side.
  function branch(path,radii,n=5){
    let v=0,ux=1,uy=0,uz=0
    for(let i=0;i<path.length;i++){
      const prev=path[i-1]||path[i],next=path[i+1]||path[i],p=path[i]
      let x=next[0]-prev[0],y=next[1]-prev[1],z=next[2]-prev[2],d=hypot(x,y,z)
      x/=d;y/=d;z/=d
      if(!i&&abs(x)>.9){ux=0;uy=1}
      const dot=ux*x+uy*y+uz*z
      ux-=dot*x;uy-=dot*y;uz-=dot*z
      const size=hypot(ux,uy,uz)
      ux/=size;uy/=size;uz/=size
      v+=hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2])
      for(let j=0;j<=n;j++){
        const a=j*full/n,c=cos(a),s=sin(a)
        const nx=c*ux+s*(uy*z-uz*y),ny=c*uy+s*(uz*x-ux*z),nz=c*uz+s*(ux*y-uy*x)
        const radius=radii[i]*(n<8?1:1+.085*sin(5*a)+.04*cos(3*a+v))
        if(i&&j<n)wood.quad(wood.count-n-1,wood.count)
        wood.add(p[0]+radius*nx,p[1]+radius*ny,p[2]+radius*nz,a*radii[1],v,nx,ny,nz)
      }
    }
  }

  // A recurved leaf with a tapered silhouette and a little twist around the midrib.
  function blade(p,a,len,lift,arch,width,type,n=3,tint=R(.65,1.28)){
    const tilt=R(-.56,.56),flex=Math.min(.95,.2+hypot(len,lift)*.44)
    for(let i=0;i<=n;i++){
      const t=i/n, h=lift*t+arch*t*(1-t)
      const w=width*.5*(!type?1:i===0?.075:i===n?.008:sin(PI*t)**(type===4?.48:.76))
      for(const side of [-1,1]){
        const s=side*w
        leaves.add(p[0]+cos(a)*len*t-s*sin(a),p[1]+h+s*(tilt+t*.28),p[2]+sin(a)*len*t+s*cos(a),
          type?(side+1)/2:.25+.248*side,type?t:.502+t*.496,flex*t,tint,type)
      }
      if(i)leaves.quad(leaves.count-4)
    }
  }

  function tree(base,r,h,lean=0){
    const [x,y,z]=base,a=R(0,full),at=t=>point(base,a,lean*t*t,h*t)
    branch([at(-.8/h),at(.03),at(.13),at(.44),at(.74),at(1)],
      [r*1.8,r*1.27,r,r*.8,r*.52,r*.06],r>.27?13:8)
    if(r>.26)for(let k=0;k<5;k++){
      const angle=k*1.26+a,end=point(base,angle,r*R(1.8,2.9),0)
      end[1]=height(end[0],end[2])-.19
      branch([at(1.9*r/h),point(base,angle,r*1.19,r*.64),end],[r*.45,r*.46,.036])
    }
    shade(x,z,r*4.2);stems.push({x,z,r:r*1.18})
    return at
  }

  function fir(base){
    const juniper=id===8, redwood=id===17
    const h=juniper?R(5,9):redwood?R(19,26):R(13,20)
    const at=tree(base,redwood?R(.56,.87):juniper?R(.18,.32):R(.32,.53),h,R(-1.2,1.2))
    const boughs=juniper?14:18
    for(let j=0;j<boughs;j++){
      const f=j/boughs,a=j*2.4+R(-.31,.31)
      const len=(1-.74*f)*R(2.5,4.5)*(juniper?.62:1)
      const p=at((redwood?.24:juniper?.46:.205)+f*(redwood?.74:juniper?.52:.775))
      const tip=R(-.06,.29),sag=juniper?.47:-.53
      const arc=t=>point(p,a+.12*t,len*t,len*t*(tip+sag*(1-t)))
      branch([arc(0),arc(.25),arc(.5),arc(.75),arc(1)],[len*.042,len*.03,len*.02,len*.011,.006],5)
      for(let k=0;k<12;k++){
        const t=(k+.35)/12,b=arc(t)
        const v=len*(1-.55*t)*R(.18,.33),dir=a+(k%2?1:-1)*R(.7,1.36)
        const rise=(juniper?.58:id===10?.12:-.56)*v
        blade(b,dir,v,rise,v*.86,v*.94,0,3)
        blade(b,dir+R(-.32,.32),v*.85,rise-v*.38,v*.53,v*.12,5,2)
      }
    }
  }

  function broadleaf(base){
    const gum=id===20,oak=id===15
    const at=tree(base,R(.22,.5),R(8,13),R(-1.6,1.6))
    for(let i=0;i<9;i++){
      const a=i*2.4+R(-.42,.42),p=at(.26+i*.073)
      const mid=point(p,a,R(1.2,2),R(.1,1.3)),tip=point(mid,a+.38,R(.85,1.78),R(.27,1.3))
      const elbow=lerp(p,mid,.53)
      elbow[1]+=.17*sin(1.2*i+.8)
      branch([p,elbow,mid,tip],[.14,.104,.076,.023],7)
      for(let k=0;k<5;k++){
        const angle=a+(k%2?1:-1)*R(.6,1.31)
        const start=k===0?elbow:lerp(mid,tip,(k-1)*.27),end=point(start,angle,R(.68,1.28),R(-.22,.48))
        branch([start,end],[.041,.006],4)
        for(let j=0;j<12;j++){
          const root=lerp(start,end,j/12)
          blade(root,angle+(j%2?1:-1)*R(.3,1.25),R(.22,.51),gum?R(-.58,-.19):R(-.14,.27),
            .23,gum?.07:R(.15,.25),id===14?6:9,3)
        }
        if(oak&&k%2===0){
          // Spanish moss hangs in small, unequal tassels from the live oak limbs.
          for(let j=0;j<8;j++)blade(lerp(start,end,j*.112),angle,R(-.17,.17),-R(.48,1.72),.17,R(.012,.043),5)
        }
      }
    }
  }

  function flower(p,s){
    for(let j=0;j<7;j++)blade(p,j*2.4,s*R(.45,1.06),s*R(.34,1.3),-.44*s,.52*s,7,3)
  }

  function fronds(base){
    const h=R(2.63,4.8),crown=tree(base,R(.1,.17),h,R(-.5,.5))(1)
    for(let i=0;i<8;i++){
      const a=i*2.4,span=R(1.55,2.66),rise=R(-.83,1.36)
      const arc=t=>point(crown,a,t*span,t*rise+2.26*t*(1-t))
      branch([arc(0),arc(.33),arc(.67),arc(1)],[.037,.025,.016,.003],4)
      for(let j=0;j<21;j++){
        const t=.12+j*.041,l=sin(t*PI)**.54*R(.36,.78)
        blade(arc(t),a+(j%2?1:-1)*R(.84,1.28),l,-l*.67,l*1.27,.123,4,3)
      }
    }
  }
  function vine(base){
    const trunk=tree(base,.31,R(12,18),.22)
    const path=[]
    for(let j=0;j<29;j++){
      const a=j*.49,root=point(trunk(j*.016),a,.37-j*.003,0)
      path.push(root)
      if(j%2)blade(root,a,.32,R(-.37,.02),.55,.35,9,4)
    }
    branch(path,path.map(()=>.024),4)
  }
  function fan(base,size){
    const angle=R(0,full),h=R(.48,1.08)*size
    const tip=point(base,angle,.13,h)
    branch([base,tip],[.079*size,.037*size])
    for(let j=0;j<8;j++){
      const a=angle+j*2.4,span=R(.55,1.21)*size
      blade(tip,a,span,R(-.22,1.12)*size,1.77*size,R(.32,.62)*size,4,7)
    }
    if(id===5||id===12||id===22)flower(tip,size*.23)
  }

  function lobelia(base){
    const size=R(.7,1.35),h=size*1.16
    const at=tree(base,.125,h,.17)
    for(let j=0;j<40;j++){
      const t=j/40
      blade(at(.62+.36*t),j*2.4,R(.37,.78)*size,(-.66+1.22*t)*size,.9*size,.117*size,t<.29?8:9,5)
    }
    const head=at(1)
    branch([head,point(head,0,0,size*1.42)],[.067,.018])
    for(let j=0;j<82;j++){
      const t=j/82
      blade(point(head,0,0,size*t*1.4),j*2.4,size*(.2-.13*t),.12*size,.05,.081,j%6?5:7,2)
    }
  }
  function cactus(base){
    // Jointed prickly pear pads, thick in the centre and pinched at each joint.
    const a=R(-.73,.73),s=R(.71,1.32)
    function pad(p,tilt,len){
      const radius=s*.16,n=10
      for(let i=0;i<=6;i++){
        const v=i/6,width=sin(PI*v)**.45+.04,origin=point(p,a,tilt*v,len*v)
        for(let j=0;j<=n;j++){
          const b=j*full/n,l=cos(b)*radius*width,d=sin(b)*.043*width
          if(i&&j<n)leaves.quad(leaves.count-n-1,leaves.count)
          leaves.add(origin[0]+cos(a)*l-sin(a)*d,origin[1]-tilt*l/len,origin[2]+sin(a)*l+cos(a)*d,
            j/n,v,0,.91+.3*sin(b),9)
        }
      }
      return point(p,a,tilt,len*.93)
    }
    const root=pad(base,.035,s*.56)
    for(const side of [-1,1]){
      let p=pad(root,side*s*.27,.46*s)
      if(R()<.6)p=pad(p,side*s*.1,.45*s)
      flower(p,s*.085)
    }
  }
  function tuft(base){
    const size=R(.42,1.03)
    for(let j=0;j<25;j++)blade(base,j*2.4,R(.07,.62)*size,R(.42,1)*size,size*.72,R(.013,.038),8,3)
  }

  // Keep entrances legible even on the narrow portrait field of view.
  function scatter(count,off,spread,build){
    for(let i=0;i<count;i++){
      const z=i<4?[-3.15,-5.7,-9.8,-13.9][i]:-41+82*(i-4+R(.1,.9))/(count-4)
      const side=water||i%2===0?-1:1
      const x=track(z)+side*(wide+off+(i<4?0:R(0,spread)))
      if(profile.clear?.(x,z)||(id===18&&x>.8&&z>-18&&z<0)||(id===5&&abs(x-track(-6.2))<3.25&&abs(z+6.2)<1.25))continue
      build([x,height(x,z)-.066,z],i)
    }
  }
  if(conifer)scatter(15,id===17?1.45:1.23,3.3,fir)
  if([14,15,18,20].includes(id))scatter(id===20?10:12,1.15,3,broadleaf)
  if(palm){
    scatter(water?9:13,1.06,2.55,(p,i)=>{
      if((id===11||id===13)&&i%3!==1)vine(p)
      else fronds(p)
    })
    scatter(water?26:48,.67,1.5,p=>fan(p,R(.61,1.15)))
  }
  if(id===9)scatter(38,.55,2.2,lobelia)
  if(id===6)scatter(54,.42,1.55,cactus)
  if(id===8||id===20)scatter(113,.05,1.23,tuft)
}
