import {rng} from './forest.js'

const {sin,cos,PI,abs,max}=Math,tau=2*PI

// Tileable longitudinal fibres, weathered flecks and waxy patches. The same
// red channel supplies a shallow relief map for side lighting.
function plantGrain(T){
  const R=rng(5721),n=256,data=new Uint8ClampedArray(n*n*4)
  function layer(w,h){
    const values=Float32Array.from({length:w*h},()=>R(-1,1))
    return (u,v)=>{
      const x=u*w,y=v*h,i=Math.floor(x),j=Math.floor(y)
      const row=k=>values[k*w+i%w]*(1-x+i)+values[k*w+(i+1)%w]*(x-i)
      return row(j%h)*(1-y+j)+row((j+1)%h)*(y-j)
    }
  }
  const cloud=layer(9,6),streak=layer(62,4),thread=layer(172,11),freckle=layer(58,39)
  for(let i=0;i<n*n;i++){
    const u=i%n/n,v=Math.floor(i/n)/n,wax=cloud(u,v),x=u+1+.004*wax
    const grain=streak(x,v)*41+thread(x,v)*54
    const l=189+grain+34*wax+R(-19,19)-max(0,freckle(u,v)-.48)*227
    data.set([l,l*.99+wax*9,l*.93+wax*15,255],i*4)
  }
  const map=new T.DataTexture(new Uint8Array(data.buffer),n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Join the curved surfaces of all specimens in one indexed mesh per season.
function specimens(T,id,seed){
  const R=rng(seed),p=[],colors=[],uv=[],index=[],pigment=new T.Color()
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const husk=id===11?0x633933:id===2?0x997645:0xc68b46
  function patch(nx,ny,sample){
    const offset=p.length*.381966
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const [v,hex,tone=1,s=i/nx,t=j/ny]=sample(i/nx,j/ny)
      const a=p.length/3,b=a+nx+1
      p.push(v.x,v.y,v.z)
      uv.push(s+offset%1,t+(offset*.37)%1)
      pigment.set(hex).multiplyScalar(tone).toArray(colors,colors.length)
      if(i<nx&&j<ny)index.push(a,b,a+1,a+1,b,b+1)
    }
  }
  function stem(a,b,r,s,color){
    const axis=b.clone().sub(a).normalize(),u=V(0,0,1).cross(axis).normalize(),v=u.clone().cross(axis)
    patch(r>.04?12:6,1,(t,f)=>{
      const radius=f?s:r
      return [a.clone().lerp(b,f).addScaledVector(u,radius*cos(t*tau)).addScaledVector(v,radius*sin(t*tau)),color,.78+.22*f]
    })
  }
  function leaf(a,angle,len,rise,width,color){
    const x=cos(angle),z=sin(angle)
    patch(6,7,(u,v)=>{
      const arc=sin(PI*v),w=(u*2-1)*width*sin(PI*v**.76)
      const h=rise*v+len*.22*arc+abs(w)*(.35+.55*v)
      return [V(a.x+x*len*v-z*w,a.y+h,a.z+z*len*v+x*w),color,(u===.5?1.46:u<.5?.76:1)*(.53+.64*v),u*.26,v]
    })
  }
  function shoot(base,h,r){
    const turn=R(0,tau),n=id===2?5:7
    const radius=t=>r*(1-.94*max(0,t)**1.2)
    patch(14,7,(u,t)=>[V(base.x+radius(t)*cos(u*tau),base.y+h*t,base.z+radius(t)*sin(u*tau)),0x887032,.46+.64*t])
    for(let k=-1;k<n;k++){
      // Alternating sheaths clasp the culm, then curl free along the upper edge.
      const angle=turn+3.03*k, tint=R(.82,1.18)
      function shell(u,v,lift=0){
        const t=max(0,(k+v*(2.39-.67*abs(u)))/(n+1.39)),a=angle+u*3.1*(1-v**1.21)+.34*v
        const d=radius(t)*(1.05+.085*v+.042*u)+r*((k<n-2?.26:.12)*v**6+lift)
        return V(base.x+cos(a)*d,base.y+h*t,base.z+sin(a)*d)
      }
      patch(id===2?12:20,7,(u,v)=>{
        const edge=u===0||u===1
        const c=v>.85?(k>=n-3?0xaabb56:0xd1a657):edge?0xd4aa64:husk
        const shade=.52+.48*Math.min(1,(k+1+v)*.62)
        return [shell(u*2-1,v),c,shade*tint*(.36+.81*v)*(.94+.14*cos(18*PI*u))*R(.74,1.24)]
      })
      if(id===2)continue
      for(let j=0;j<22;j++){
        const u=R(-.91,.91),v=R(.24,.79),w=R(.008,.036)
        if(id===11){
          patch(1,1,(a,b)=>[shell(u+(a-.5)*w*(1-b),v+b*.062,.017+b*.105),j%3?0xb48962:0x41291f])
        }else{
          patch(2,2,(a,b)=>[shell(u+(a-.5)*w*(b===.5?2:.8),v+b*w*1.75,.018),0x643723])
        }
      }
    }
    for(let i=0;i<5;i++)leaf(V(base.x,base.y+h*.91,base.z),turn+i*2.4,r*R(.13,.46),h*R(.07,.12),r*.11,i%2?0x9aaa3b:0xc9c45e)
  }
  function mesh(map=null){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    return new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,map,bumpMap:map,bumpScale:.0024,shininess:8,specular:0x0d1109}))
  }
  return {V,R,patch,stem,leaf,shoot,mesh}
}

export function makeShoot(T,id,height,radius){
  const {V,shoot,mesh}=specimens(T,id,id+254)
  shoot(V(0,0,0),height,radius)
  return mesh()
}

// The forest floor is triangulated on a 49 cm grid. Follow the same faces so
// curled sheaths and cut stems stay on the ground even on the steep banks.
function ground(height,x,z){
  const d=.49,a=Math.floor(x/d)*d,b=Math.floor(z/d)*d,u=(x-a)/d,v=(z-b)/d
  const c=height(a+d,b),e=height(a,b+d)
  return u+v<=1?height(a,b)*(1-u-v)+c*u+e*v:height(a+d,b+d)*(u+v-1)+c*(1-v)+e*(1-u)
}

export function makeFieldPlants(T,scene,profile,forest){
  const {id,seed,track,height,wide}=profile
  if(![0,2,11].includes(id))return {points:[],update(){},dispose(){}}
  const shadow=forest.uniforms.shadows.value,ctx=shadow.image.getContext('2d')
  const grain=plantGrain(T)
  function season(late){
    const {V,R,patch,stem,leaf,shoot,mesh}=specimens(T,id,seed+392)
    const points=[]
    function mark(kind,{x,y,z}){points.push({kind,x,y,z})}

    function branch(target){
      const score=n=>abs(n.z-target)+abs(n.x-track(n.z))*.63
      const node=forest.nodes.reduce((a,b)=>score(a)<score(b)?a:b)
      const {x,y,z,r}=node,dir=Math.sign(track(z)-x)
      const at=(dx,dy,dz)=>V(x+dir*dx,y+dy,z+dz)
      const a=at(.28,.12,.13),b=at(.56,.39,.18),tip=at(.93,.53,.34)
      stem(at(0,0,0),a,.035,.024,0x9caa53)
      stem(a,b,.024,.019,0x91a54b)
      stem(b,tip,.019,.011,0x879848)
      stem(b,b.clone().lerp(tip,.046),.022,.021,0xccbb78)
      if(id===0)mark('joint',at(.88*r,.4*r,.4*r))
      for(let i=0;i<4;i++){
        const base=[tip,b,a,b][i],angle=[.23,-1,1.21,-.28][i]
        const end=i?base.clone().add(V(.38*cos(angle)*dir,[0,.32,.13,-.06][i],.36*sin(angle))):tip
        if(i)stem(base,end,.013,.006,0x9b9c41)
        const bud=id===11&&(!i||(!late&&i!==2))
        if(bud){
          const h=i?.18:.28
          function cone(t,a,lift=0){
            const radius=h*(.053+.17*sin(PI*t**.72))*(1-t)**.75*(1+lift)
            return end.clone().add(V(h*.24*t*t*dir+radius*cos(a),h*t-.005,radius*sin(a)))
          }
          patch(14,10,(u,t)=>[cone(t,tau*u),0xc6d55b,.46+.76*t])
          for(let j=0;j<5;j++)patch(14,7,(u,v)=>{
            const t=.128*j+v*(.49-.03*j)*(1-.47*abs(2*u-1))
            const a=3.04*j+(2*u-1)*3*(1-v*v)+.91*v
            const c=t<.24?0x9b8138:t<.58?0x96b447:0xc8d958
            return [cone(t,a,.07+.14*v**3),v===1?0xddd679:c,.58+.52*v,u*.52,v*.6]
          })
          if(i===0)mark('bud',end.clone().add(V(0,h*.46,0)))
        }
        for(let j=0;j<(bud?2:7);j++){
          const root=i?base.clone().lerp(end,1-j*.103):b.clone().lerp(tip,1-j*.11)
          leaf(root,(dir>0?0:PI)+angle+(j%2?-1:1)*R(.39,1.41),R(.21,.45),R(-.28,.05),R(.028,.047),j%3?0x81a741:0xb0bf52)
        }
      }
    }
    function fallen(x,z,angle,len){
      const dx=cos(angle),dz=sin(angle)
      patch(24,15,(u,v)=>{
        const curl=(2*u-1)*(1.59+.32*sin(v*6+z))+.21*v
        const w=len*.24*(1-v*v)*(1+.054*cos(v*26+u*3))
        const l=len*(v+.038*sin(u*23+z)*(1-v)**6)
        const a=x+dx*l-dz*w*sin(curl),b=z+dz*l+dx*w*sin(curl)
        const y=ground(height,a,b)+.006+w*(1-cos(curl))+.036*v**5+.003*sin(u*59+z)
        const c=v>.89?0x82592d:u===0||u===1?0xf2d197:0xca9753
        return [V(a,y,b),c,(.52+.44*v+.25*abs(curl))*(.91+.17*cos(19*PI*u+z))]
      })
    }
    function stump(base){
      const h=R(.14,.29),r=R(.031,.047)
      const lip=Array.from({length:12},()=>h+R(-.037,.034))
      patch(12,5,(u,v)=>{
        const d=v===1?.43*r:v>.6?.91*r:r
        const y=v===0?0:v<.4?h*.58:lip[Math.round(u*12)%12]-(v===1?.06:v<.6?.016:0)
        return [base.clone().add(V(d*cos(tau*u),y,d*sin(tau*u))),v<.4?0x606a36:v===1?0x4d3426:0xf5d187,R(.74,1.15)]
      })
    }
    function clump(kind,z,side,h,r){
      const x=track(z)+side*wide*.81,y=ground(height,x,z)
      const mature=late&&kind!=='upper'
      mark(kind,V(x,y+h*(mature?.53:.57),z))
      if(!late){
        const d=.28+r*2
        const g=ctx.createRadialGradient(x,z,0,x,z,d)
        g.addColorStop(0,'#00ff00');g.addColorStop(1,'#000')
        ctx.fillStyle=g;ctx.fillRect(x-d,z-d,d*2,d*2)
      }
      const count=id===2?5:id===11&&!late?3:2
      for(let i=0;i<count;i++){
        const b=x+side*[0,.24,-.14,.36,.06][i],c=z+[0,-.33,-.43,.18,-.64][i]
        const root=V(b,ground(height,b,c)-.034,c)
        const size=i?h*R(.47,.83):h,rad=i?r*R(.56,.85):r
        if(mature&&i%2===0){
          const rise=size*.74
          for(let j=0;j<4;j++)patch(18,6,(u,v)=>{
            const k=Math.round(v*6),t=(j+[0,.08,.5,.85,.93,.96,1][k])/4
            const d=rad*(1-.26*t)*(k===5?1.11:k===4?1.04:1)
            const c=[0x6c873d,0xa8bf7c,0x75a244,0x91ad6c,0x374c21,0xc3ad70,0x85984b][k]
            const shade=(.33+.67*Math.min(1,t*4))*(.92+.13*cos(u*32*PI)+.14*sin(u*tau*3+j))
            return [root.clone().add(V(d*cos(tau*u),rise*t,d*sin(tau*u))),c,shade*R(.84,1.16),2*u,t*3]
          })
          shoot(root.clone().add(V(0,rise,0)),size-rise,rad*.71)
        }else shoot(root,size,rad)
      }
      if(id===2)for(const offset of [-.15,.18]){
        const a=x+offset,b=z+.2+offset*.3
        stump(V(a,ground(height,a,b)-.02,b))
      }
      fallen(x-side*.17,z+.05,side>0?2.32:.82,id===2?.26:.45)
      if(late||id===2)fallen(x+.09,z+.21,1.94,id===2?.28:.38)
    }
    for(const offset of [0,id===2?-15.3:-14,22]){
      if(id===2){
        clump('lower',offset-3.3,-1,late?1.49:.78,.046)
        clump('upper',offset-6.6,1,late?.85:.34,.044)
      }else if(id===0){
        branch(offset-5.84)
        clump('sheath',offset-4.3,1,late?2.05:.96,.145)
      }else{
        clump('ground',offset-4.9,1,late?1.55:.88,.164)
        branch(offset-4.91)
      }
    }
    return {points,object:mesh(grain)}
  }

  ctx.save()
  const variants=[season(false),season(true)]
  ctx.restore()
  shadow.needsUpdate=true
  const points=variants[0].points.map(p=>({...p}))
  for(const {object} of variants)scene.add(object)
  variants[1].object.visible=false
  let active=0
  return {points,
    update(clock,dt,phase=0){
      phase=Number(phase)
      if(active===phase)return
      variants[active].object.visible=false
      active=phase
      variants[active].object.visible=true
      variants[active].points.forEach((p,i)=>Object.assign(points[i],p))
    },
    dispose(){
      grain.dispose()
      for(const {object} of variants){
        scene.remove(object)
        object.geometry.dispose()
        object.material.dispose()
      }
    }
  }
}
