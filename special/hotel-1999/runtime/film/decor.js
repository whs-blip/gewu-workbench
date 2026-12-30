// A joinery kit in metres. Each plan has its own baked irradiance field.
// The full paintings are used as source swatches, framed art and exterior vistas.
import * as T from '../three.js'
const P=Math.PI,H=P/2,C=Math.cos,S=Math.sin,V=T.Vector3
export function atelier(t,{drawing,mesh,glow,shade,panel,grid,group,drops,label,lit}){
 const wood=1,gilt=2,slate=3,stone=4,marble=5,plaster=6,silk=7,carpet=8,velour=9,damask=10,leather=11,cloth=12,wood2=13,wood3=14,
 brass=0xe7a359,iron=0x291c1b,bronze=0x94572b,oak=0xbd8663,white=0xfff9e3
 const brushes=[
  ['leaves',.008,.008,.487,.487,1.92,1.92,2.32],
  ['leaves',.518,.02,.974,.485,1.53,2.27,2.52],
  ['leaves',.016,.52,.48,.981,1.3,1.4,1.32],
  ['leaves',.516,.516,.98,.977,1.53,1.52,3.1],
  ['cellar',.453,.783,.66,.98,1.79,1.53,2.92],
  ['hall',.284,.707,.46,.777,1.97,.76,7.29],
  ['studio',.84,.46,.956,.743,1.62,1.89,3.12],
  ['studio',.065,.696,.205,.769,1.07,.65,3.38],
  ['hallway',.3,.823,.527,.982,1.76,1.53,2.4],
  ['disc',.547,.557,.763,.658,1.72,.55,4.23],
  ['garden',.036,.185,.118,.388,1.12,1.144,3.25],
  ['garden',.108,.725,.242,.774,1.287,.698,1.95],
  ['train',.282,.587,.359,.706,1.07,1.443,2.27],
  ['studio',.385,.82,.604,.941,2.47,1.289,3.49],
  ['studio',.388,.37,.539,.612,2.244,1.947,4.258]
 ].map(([file,u,v,b,c,w,h,k])=>{
    const x=t[file].image,W=x.width,L=x.height
    const tex=drawing(Math.round(W*(b-u)),Math.round(L*(c-v)),(a,f,g)=>a.drawImage(x,u*W,v*L,(b-u)*W,(c-v)*L,0,0,f,g))
    tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=1
    return {w,h,k,m:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:tex})}
 })
 const flight=[]
 function dress(g,i){
 const parts=brushes.map(()=>[]),lamps=[]
 const lamp=(x,y,z,c=0xffab56,l=1.45,r=1.1)=>{
   const f=new T.Color(c).multiplyScalar(l)
   lamps.push([x,y,z,f.r,f.g,f.b,r*r])
 }
 const warm=(x,y,z,l=1.23,r=1.2)=>lamp(x,y,z,0xffc487,l,r)
 let seed=i+1231
 const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
 const base=[.055,.052,.085,.091,.093,.073,.115][i]
 const width=i?4.74:4.335,xc=i?0:-1.49,left=xc-width,right=xc+width,z0=i?-8.71:1.19,z1=i?-2.34:9.85
 function add(a,x,y,z,c,k=3,rx=0,ry=0,rz=0){
   if(!a.index)a.setIndex(Array.from({length:a.attributes.position.count},(_,k)=>k))
   if(rx)a.rotateX(rx)
   if(ry)a.rotateY(ry)
   if(rz)a.rotateZ(rz)
   a.translate(x,y,z)
   const col=new T.Color(c).multiplyScalar(brushes[k].k)
   a.userData.base=col;parts[k].push(a)
   return a
 }
 function finish(){
  const pos=new V(),n=new V()
  for(const [id,list] of parts.entries()){
   if(!list.length)continue
   const {w,h,m}=brushes[id]
   let idx=0
   for(const a of list){
    let {position:p,normal:N,uv}=a.attributes,b=a.userData.base
    let rgb=new Float32Array(p.count*3),j=0
    for(let q=0;q<p.count;q++){
     pos.fromBufferAttribute(p,q);n.fromBufferAttribute(N,q)
     let {x,y,z}=pos,A=Math.abs(n.x),B=Math.abs(n.y),D=Math.abs(n.z)
     let u=A>D?z:x,v=y
     if(B>Math.max(A,D)){u=x;v=-z}
     const smooth=id===stone||id===gilt||id===slate||id===plaster
     let nx=smooth?.242*S(.98*u+v*1.363)+.099*C(3.08*v+u*.2):0
     if(i===1&&id===stone){
       // Unroll the intrados so joints follow the arch.
       let theta=Math.atan2(y-1.46,x*.676)
       if(y>1.41 && z< -3.26 && Math.abs(n.z)<.79){u=theta*2.67;v=-z;nx=.038*S(4*u+.23*z)}
     }
     if(i===6&&id===gilt&&Math.abs(n.y)>.8)nx=.022*S(u*3.36+v*5.27)
     uv.setXY(q,(u+nx+.23)/w,(v+nx+.032)/h)
     let ao=(.592+.408*Math.min(1,Math.max(0,y*2.23+n.y*.73)))*(.53+.47*Math.min(1,Math.max(0,(width-Math.abs(x-xc))*1.96+A)))*(.64+.36*Math.min(1,Math.max(0,(z-z0)*2.16+D)))
     let R=base*(.68+.34*n.y+.08*n.x),G=R*1.13,F=R*1.33
     for(let [a,b,c,r,g,l,h] of lamps){
       let dx=a-x,dy=b-y,dz=c-z,dd=dx*dx+dy*dy+dz*dz
       if(dd>h*28)continue
       let nd=(dx*n.x+dy*n.y+dz*n.z)/Math.sqrt(dd+.026)
       let fall=h/(h+dd),scale=fall*(.122+.88*Math.max(nd,0))*(.52+.48*fall)
       R+=scale*r;G+=scale*g;F+=scale*l
     }
     if(!i){
        let light=Math.exp(-.39*((x+2.16)**2+(z-2)**2))
        let shade=Math.min(1,Math.abs(x+.56)*.19)
        let apricot=Math.exp(-1.08*x*x-.32*(z-1.56)**2)
        R*=.49+.17*light;G*=.582+.29*light;F*=.66+.259*light
        if(id===0){R*=.51;G*=.805;F*=.96}
        if(id===gilt){
          let sep=.079+.671*Math.pow(.5+.5*C(7*n.x+5*n.z+4.5*x),4)
          R+=sep*.873;G+=sep*.65;F+=sep*.481
        }
        if(y<.08){R+=apricot*2.51;G+=apricot*1.63+light*.51;F+=apricot*.668+light*.51}
     }
     if(i===1){
       // Fall-off under the stone springers. Warm pools on the limestone,
       // turned brass reads the candles, cool fill from the passage.
       let edge=.32+.68*Math.pow(Math.max(0,Math.min(1,1-Math.abs(x)*.19)),.44)
       let bounce=.12+.28*(.5+.5*C(3.07*z+1.8*x))
       let moon=Math.exp(-.25*((x-2.7)**2+(z+6.8)**2))
       let pool=Math.exp(-.89*((x+.68)**2+.78*(z+5.61)**2))
       R=R*.42;G=G*.49;F=F*.74+.027
       if(y<.022){R+=1.91*pool;G+=1.13*pool;F+=pool*.36}
       R+=.027*moon;G+=.086*moon;F+=.266*moon
       if(id===stone&&y>.12){
         let w=.27+.75*Math.pow(.5+.5*C(3.6*z+1.25*S(x*1.2)),1.4)
         R*=w;G*=w;F*=w*.79+.165
       }
       if(id===gilt){
         let reflec=Math.pow(Math.max(.0,.5+.5*S(14.5*n.x+3.1*n.z+x*6.2+z*4.1)),5)
         let gold=reflec*(.44+2.*Math.min(1,R))+.067+.096*bounce
         R+=gold;G+=gold*.91;F+=gold*.73
       }
       ao*=edge
     }
     if(i===2){
       // Silvery rain replaces warm diffuse light towards the conservatory.
       let wet=Math.exp(-.211*((x-1.684)**2+(z+7.621)**2))
       let spot=Math.exp(-.491*((x+1.48)**2+(z+6.41)**2))
       R*=.52;G*=.628;F*=.69+.4*wet
       if(id===0){R*=.445;G*=.46;F*=.651}
       if(id===11){
          let v=.53+.363*spot
          R=(R+.088)*v;G=(G+.105)*v*1.19;F=(F+.058)*v*1.48
       }
       if(id===gilt && y>1.66){
         let g=Math.pow(.5+.5*C((x+y*.6)*7.2+12*n.x+9*n.z),6)
         R+=g*.64;G+=g*.407;F+=g*.13
       }
       if(y<.076){
          let shaft=Math.pow(.5+.5*S(6.683*x+2.62*z),4)*wet
          R+=.3*spot+.37*shaft;G+=.19*spot+.71*shaft;F+=shaft
       }
     }
     if(i===3){
        // Thin rain glass, cool bounce from wet timber and warm edges on the brass.
        let moon=Math.exp(-.203*((x+1.542)**2+(z+6.01)**2))
        let sun=Math.exp(-.41*((x-2.842)**2+(z+5.76)**2))
        if(y>2.15&&id===wood){R*=.451;G*=.545;F*=.71}
        if(id===wood3){
           R=R*.707+.244*sun;G*=.794;F=F*.879+.406*moon
        }
        if(y<.054){
           let lattice=.45+.55*Math.pow(Math.max(0,C(5.41*x+1.63*z)*S(3*z)),.387)
           F+=moon*.829*lattice;G+=moon*.466*lattice;R+=.171*moon*lattice
           R+=sun*.488;G+=sun*.284
        }
        if(id===gilt){
           let glint=(.5+.5*C(n.x*11+n.z*3.27+5*y))**7
           R+=1.023*glint;G+=.618*glint;F+=.474*glint
        }
     }
     if(i===6){
       if(y<.031&&n.y>.5){
         const shaft=Math.max(0,C((x+.09*(z+6))*2.02))
         R+=1.8*shaft;G+=1.49*shaft;F+=1.23*shaft
       }
       if(y>0.08&&id===gilt){R*=.93;G*=.96;F*=1.12}
     }
     if(i===4&&z<-3.53){
       let bar=.5+.5*Math.sin(21*(y+.48*x+.29*z))
       let a=.89*bar*bar*Math.exp(-.087*(z+5.97)**2)*Math.max(0,.78-.22*x)
       R+=a*.029;G+=a;F+=a*.579
       if(z<-6.3&&x>-.83&&y>.26){
          let gold=Math.pow(Math.max(0,Math.cos(29*(y+.43*x+.265*z))),2)*Math.max(0,1-.32*Math.abs(x-.62))
          R+=gold*1.09;G+=gold*.65;F+=gold*.26
       }
     }
     let filter= i===1?.405:i===3?.602:i===5?.447:i===0?.614:.761
     if(id===wood)filter*=.737
     if(id===slate)filter*=1.283
     if(y<.03&&n.y>.7)filter*=.86
     if(i===3&&Math.abs(z+8.71)<.19)filter*=.73
     ao*=filter
     R*=.924;F=F*1.068+.022;G+=.012
     rgb[j++]=b.r*R*ao;rgb[j++]=b.g*G*ao;rgb[j++]=b.b*F*ao
    }
    a.setAttribute('color',new T.BufferAttribute(rgb,3));delete a.userData.base
    if(!a.index)list[idx]=a
    idx++
   }
   let gs=list
   const merged=T.mergeGeometries(gs,false);
   mesh(g,merged,m)
   
   for(let a of list)a.dispose()
  }
 }
 const b=(x,y,z,w,h,d,c=oak,k=wood,rx=0,ry=0,rz=0,q=.44)=>add(new T.BoxGeometry(w,h,d,Math.ceil(w/q),Math.ceil(h/q),Math.ceil(d/q)),x,y,z,c,k,rx,ry,rz)
 const pad=(x,y,z,w,h,d,c,k,r=.054,rz=0)=>add(new T.RoundedBoxGeometry(w,h,d,1,r),x,y,z,c,k,0,0,rz)
 const oval=(x,y,z,w,h,d,c,k=gilt,rot=0,n=10)=>add(new T.SphereGeometry(1,n,7).scale(w,h,d),x,y,z,c,k,0,0,rot)
 const drum=(x,y,z,r,h,c=brass,k=gilt,r2=r,rx=0,n=14)=>add(new T.CylinderGeometry(r,r2,h,n,Math.ceil(h/.5)),x,y,z,c,k,rx)
 const arc=(x,y,z,r,a,c=brass,k=gilt,p=2*P,rx=0,ry=0)=>add(new T.TorusGeometry(r,a,5,Math.ceil(15*p/P),p),x,y,z,c,k,rx,ry)
 const line=(pts,thick,c=brass,k=gilt,s=16)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),s,thick,5),0,0,0,c,k)
 const flat=(x,y,z,w,h,c,k,ry=0,rx=0,q=.13)=>add(new T.PlaneGeometry(w,h,Math.ceil(w/q),Math.ceil(h/q)),x,y,z,c,k,rx,ry)
 const pool=(x,z,w,d,a=.97)=>{let v=shade(g,w,d,a);v.position.set(x,.026,z)}
 const flame=lit(0xffe396),light=(x,y,z,r=.085,l=1.5,co=0xffab43)=>{
   mesh(g,new T.SphereGeometry(r,12,10),flame,x,y,z)
   glow(g,x,y,z+.044,r*(i===1?12:18),co,i===1?.48:.74,x+z)
   warm(x,y,z,l,r*12)
 }
 function frame(x,y,z,w,h,d=.038,c=brass,k=gilt){
    for(let j of [-1,1]){
      b(x+j*w/2,y,z,d,h+d,d,c,k)
      b(x,y+j*h/2,z,w,d,d,c,k)
    }
 }
 function column(x,z,h,c=oak,k=wood,r=.122){
    drum(x,h/2,z,r*.92,h,c,k,r)
    for(let [y,s,a]of [[.106,1.48,.203],[.252,1.24,.072],[.331,1.19,.058],[h-.228,1.08,.092],[h-.131,1.36,.079],[h-.052,1.59,.096]]){
      drum(x,y,z,r*s,a,c,k);drum(x,y+a/2,z,r*s+.006,.016,brass)
    }
    pool(x,z,.96,.96)
 }
 function curl(x,y,z,r,d=1,c=brass){
   line(Array.from({length:22},(_,j)=>{let a=.319*j;return [x+d*r*C(a)*(1-j/26),y+r*S(a)*(1-j/26),z]}),.014,c,gilt,23)
 }
 function chandelier(x,h,z,n=6,R=.468){
   drum(x,(h+4.34)/2,z,.015,4.34-h)
   for(let y of [h,h+.09,h+.37,h+.53])oval(x,y,z,.087,.088,.087,brass)
   for(let j=0;j<n;j++){
     const a=j*P*2/n,dx=C(a)*R,dz=S(a)*R
     line([[x,h+.132,z],[x+dx*.56,h-.016,z+dz*.56],[x+dx,h+.14,z+dz]],.019)
     line([[x+dx,h+.138,z+dz],[x+dx*.52,h+.243,z+dz*.52],[x,h+.57,z]],.01,brass)
     drum(x+dx,h+.151,z+dz,.077,.051,brass,gilt,.032)
     drum(x+dx,h+.25,z+dz,.026,.151,white)
     oval(x+dx*.62,h-.091,z+dz*.62,.029,.094,.029,white)
     mesh(g,new T.SphereGeometry(.033,7,6).scale(1,2,1),flame,x+dx,h+.374,z+dz)
     glow(g,x+dx,h+.375,z+dz,.733,0xffac45,.791,j)
   }
   warm(x,h+.363,z,3,1.64);glow(g,x,h+.245,z,3.53,0xffaf5a,.293)
 }
 function seat(x,z,w,c,k=9){
   pool(x,z,w*1.48,2)
   if(i>=2){
    // Welted upholstery with continuous overstuffed profiles and pulled stitches.
    const textile=i===2?leather:i===4?velour:cloth
    const tint=i===2?0xffdfb6:i===4?0xb06040:0xe3bec1
    const span=w*.49-.105,roll=span+.036
    pad(x,.252,z,w-.095,.18,1.093,0x623626,wood,.078)
    pad(x,.408,z+.055,w-.392,.297,1.08,tint,textile,.138)
    const size=Math.max(4,Math.round(w/.301))
    const point=(u,v)=>{
       const a=2*u-1,corner=.24*a**4
       let h=(i===5?.946:1.028)+.038*C(a*P*1.9)+.066*a**4
       let d=Math.sin(P*v)*.061+.122*Math.sqrt(Math.max(0,Math.sin(u*P)))
       if(i===2){
         let r=3.88*v,k=Math.round(r),b=u*size+(k%2)*.5
         let du=b-Math.round(b),dv=r-k,dd=du*du+dv*dv
         d+=.031-.087*Math.exp(-18*dd)-.018*Math.exp(-53*(Math.abs(du)-Math.abs(dv))**2)
       }else if(i===4)d+=.002*S(149*u)+.011*C(4*P*u)
       return [a*span,.39+v*h,-.38+corner+d]
    }
    let sheet=new T.PlaneGeometry(1,1,size*11,38)
    const {position:p,uv}=sheet.attributes
    for(let k=0;k<p.count;k++)p.setXYZ(k,...point(uv.getX(k),uv.getY(k)))
    sheet.computeVertexNormals()
    add(sheet,x,0,z,tint,textile)
    pad(x,1.012,z-.536,w-.189,.886,.165,tint,textile,.077)
    for(let v of [0,.979,1.012]){
       line(Array.from({length:30},(_,j)=>{let [a,b,d]=point(j/29,v);return [x+a,b,z+d]}),v===1.012?.033:.015,v===1.012?bronze:tint,v===1.012?gilt:textile,48)
    }
    if(i===2)for(let row=1;row<4;row++)for(let j=0;j<size;j++){
       let u=(j+.5*(row%2))/size
       if(u<=0)continue
       let [a,b,d]=point(u,row/3.88)
       oval(x+a,b,z+d+.021,.021,.018,.021,bronze)
    }
    for(let d of [-1,1]){
       let ax=x+d*roll
       pad(ax,.618,z,.272,.619,1.089,tint,textile,.119)
       drum(ax,.837,z,.153,1.148,tint,textile,.163,H,28)
       for(let r of [.062,.123,.144])arc(ax,.837,z+.576,r,.009,bronze)
       oval(ax,.838,z+.587,.042,.042,.018,brass)
       for(let q of [-1,1]){
         drum(ax,.149,z+q*.454,.038,.272,bronze,gilt,.066)
         oval(ax,.127,z+q*.454,.065,.037,.058,brass)
       }
       line([[ax,.832,z+.542],[ax,.836,z+.27],[ax,.868,z-.097],[ax,.964,z-.31],[ax,1.474,z-.314]],.019,bronze)
    }
    for(let v of [.282,.516])line([[x-span+.107,v,z+.537],[x-span+.19,v,z+.591],[x,v,z+.608],[x+span-.19,v,z+.591],[x+span-.107,v,z+.537]],.009,tint,textile,26)
    return
   }
   const h=1.028
   for(let d of [-1,1]){
     for(let v of [-1,1])drum(x+d*(w/2-.158),.134,z+v*.355,.061,.264,oak,wood,.039)
     pad(x+d*(w*.5-.13),.6,z,.306,.68,1.04,c,k,.136)
     oval(x+d*(w*.5-.13),.799,z,.162,.162,.575,c,k)
     arc(x+d*(w*.5-.13),.799,z+.567,.077,.014)
   }
   pad(x,.269,z,w-.12,.164,.95,oak,wood,.06)
   pad(x,.43,z+.046,w-.335,.238,.972,c,k,.103)
   pad(x,.826,z-.406,w-.091,.994,.368,c,k,.159)
   let l=Math.round((w-.38)/.26)
   for(let j=0;j<l;j++){
     let a=x+(j-(l-1)/2)*(w-.38)/l
     for(let r=0;r<3;r++){
       oval(a,.665+r*.223,z-.246,.173,.159,.084,c,k,.31,10)
       oval(a-.109,.557+r*.223,z-.169,.019,.019,.012,bronze)
     }
   }
   line([[x-w*.5+.084,1.21,z-.394],[x-.24*w,1.336,z-.39],[x,1.398,z-.375],[x+.24*w,1.336,z-.39],[x+w*.5-.084,1.21,z-.394]],.032)
 }
 function table(x,z,r=.473,y=.78){
   pool(x,z,2.6*r,2*r)
   for(let [h,s,f] of [[.05,.55,.061],[.11,.29,.09],[y*.5,.102,y-.16],[y-.099,.421,.086],[y,.995,.097]]){
    drum(x,h,z,r*s,f,oak,wood,r*s,0,42);drum(x,h+f/2,z,r*s+.001,.018,brass,gilt,r*s,0,42)
   }
 }
 function fern(x,z,h){
   pool(x,z,h*.76,h*.71)
   drum(x,h*.16,z,h*.144,h*.313,0xab5134,slate,h*.093)
   for(let y of [.029,.254,.292])drum(x,h*y,z,h*(.097+.17*y),h*.011)
   for(let j=0;j<23;j++){
     let a=j*2.4,U=.18+.54*rand(),Y=.34+.57*rand(),W=.036+.065*rand()
     let p=new T.PlaneGeometry(1,1,2,9),A=p.attributes.position
     for(let q=0;q<A.count;q++){
      let f=p.attributes.uv.getY(q),w=(p.attributes.uv.getX(q)-.5)*W*S(P*f),d=(.052+f*U)*h
      A.setXYZ(q,d*C(a)+h*w*S(a),h*(.273+Y*(.738*S(f*2.37)+.245*f)-.327*U*f*f-Math.abs(w)*.74),d*S(a)-h*w*C(a))
     }
     p.computeVertexNormals()
     add(p,x,0,z,[0x5b862c,0x446533,0x88a244,0x224832,0x607851][j%5],gilt)
   }
 }
 const wallCol=[0x538272,0xcdb192,0xc7f9d4,0xedac91,0xfa9568,0xb96348,0xfff7dd][i]
 const wallMap=[0,stone,0,wood3,wood,wood,gilt][i]
 const floorMap=[3,stone,wood,wood,wood,wood,gilt][i]
 const floorCol=[0xcebb9b,0xddc3aa,0xae8b61,0xeead77,0xac7146,0xc88a61,0xe2cfb1][i]
 const midZ=(z1+z0)/2,len=z1-z0
 flat(xc,-.008,midZ,width*2,len,floorCol,floorMap,0,-H,.112)
 for(let [s,x] of [[1,left],[-1,right]]){
   if(i!==0||s===-1)flat(x,2.19,midZ,len,4.39,wallCol,wallMap,H*s)
   for(let y of [.112,.209,.986,1.038,3.951,4.072,4.237]){
     b(x+s*.025,y,midZ,.116,y===.112?.192:.073,len,oak,wood)
     b(x+s*.086,y+.033,midZ,.014,.014,len,brass,gilt)
   }
 }
 flat(xc,4.335,midZ,width*2,len,wallCol,i===1?stone:i===6?6:1,0,H)
 if(i){
   flat(0,1.962,-1.721,2.943,1.249,oak,wood,0,H).translate(0,2.29,0)
   for(let s of [-1,1]){
    const x=s*2.819
    flat(x,2.158,-2.371,3.832,4.33,wallCol,wallMap,P)
    for(let y of [.129,.997,1.056,3.611])b(x,y,-2.422,3.768,.056,.086,brass,gilt)
    for(let j=0;j<3;j++){
      const xx=s*(1.566+1.222*j)
      frame(xx,2.189,-2.442,1.013,1.883,.038,oak,wood)
      frame(xx,2.189,-2.468,.925,1.799,.013)
    }
    column(4.465*s,-3.454,3.07,oak,wood,.149)
    column(4.465*s,-7.956,3.07,oak,wood,.149)
    warm(1.18*s,1.99,-1.935,1.853,.643)
   }
   lamp(0,2.017,-3.037,[0,0xff9055,0x4eb49e,0x6ce3ee,0x62ffab,0xb6abff,0x9dafff][i],1.07,1.79)
   if(i!==6&&i!==2&&i!==4)flat(0,2.176,z0,width*2,4.39,wallCol,wallMap)
   for(let y of [.09,.19,3.858,3.994])if(i!==6)b(0,y,-8.631,9.49,.072,.127,oak,wood)
 }

 if(i===0){
   for(let [x,w]of [[-3.426,4.831],[1.926,1.867]]){
     flat(x,2.165,1.17,w,4.35,0x508979,0)
     for(let y of [.106,.921,1.034,3.784,3.907,4.13])b(x,y,1.211,w,.046,.068,brass,gilt)
   }
   flat(-1.49,2.16,9.85,8.68,4.349,0xc9ecaf,0,P)
   for(let s of [-1,1]){
     let x=s*1.118
     column(x,1.347,2.617,0x68b399,marble,.132)
     column(x*1.202,1.259,3.153,iron,gilt,.081)
     for(let j=0;j<3;j++){
       b(x*.818+j*s*.057,1.39,1.314,.028,2.782,.049,iron,gilt)
       for(let k of [.316,.765,1.65,2.397,2.52])oval(x*.818+j*s*.057,k,1.314,.033,.066,.033,j===1?brass:iron)
     }
     for(let a=0;a<7;a++)curl(s*(.845+.182*S(a*.62)),.236+a*.363,1.329,.109,s,iron)
     line([[.883*s,1.96,1.321],[.861*s,2.37,1.329],[.74*s,2.776,1.323],[0,3.144,1.329]],.041,iron)
     curl(.594*s,2.922,1.348,.191,s,iron)
     curl(.353*s,3.088,1.371,.12,-s)
     warm(1.318*s,2.079,1.846,1.168,1.63)
   }
   for(let r of [1.03,1.106,1.192,1.331,1.39]){
     arc(0,2.508,1.306,r,r===1.331?.107:.034,r===1.106||r===1.39?brass:iron,gilt,P)
   }
   for(let j=0;j<=22;j++){
     let a=P*j/22
     arc(1.231*C(a),2.508+1.231*S(a),1.353,.081,.014,brass)
     oval(1.055*C(a),2.508+1.055*S(a),1.38,.027,.027,.023,brass)
   }
   const clock=drawing(512,512,(a)=>{
     a.fillStyle='#ffdc96';a.fillRect(0,0,512,512);a.translate(256,256)
     for(let i=0;i<60;i++){a.fillStyle='#563320';a.fillRect(-3,-243,6,i%5?12:21);if(!(i%5)){a.font='bold 56px Georgia';a.textAlign='center';a.fillText(String(i/5||12),0,-157)}a.rotate(P/30)}
     a.rotate(-.204);a.fillRect(-6,-168,12,203);a.rotate(.195);a.fillRect(-9,-126,18,156)
   })
   mesh(g,new T.CircleGeometry(.188,40),new T.MeshBasicMaterial({map:clock}),0,3.311,1.414)
   arc(0,3.311,1.424,.2,.036)
   glow(g,0,3.312,1.432,1.59,0xffad4c,.375)
   for(let [x,z] of [[-4.677,1.339],[-4.704,5.256],[1.752,5.256],[-4.704,8.98],[1.752,8.98]]){
     column(x,z,2.63,0x78a498,marble)
     line([[x,2.077,z],[x,2.022,z+.206],[x,2.192,z+.203]],.018)
     flameLamp(x,2.242,z+.206)
   }
   for(let z of [5.256,8.98]){
     for(let w of [3.193,3.266]){
       line(Array.from({length:27},(_,j)=>[-1.476+w*C(j*P/26),2.619+1.677*S(j*P/26),z]),w<3.2?.078:.035,w<3.2?0x735441:brass,w<3.2?wood:gilt,34)
     }
   }
   const window=panel(g,-6.38,2.023,5.501,10.32,5.83,t.paris,[0,0,1,1],0x92b2c4);window.rotation.y=H
   drops(g,-5.732,2.105,5.45,8.723,4.223).rotation.y=H
   for(let j=0;j<4;j++){
      let z=2.266+j*2.159
      arc(-5.674,2.752,z,1.011,.065,iron,gilt,P,0,H)
      arc(-5.672,2.752,z,.931,.018,brass,gilt,P,0,H)
      for(let x of [-1,0,1]){
        b(-5.712,1.883,z+1.078*x,.134,3.77,x?.133:.043,iron,wood)
      }
      lamp(-5.12,1.573,z,0x43afff,2.13,2.09)
   }
   for(let y of [.231,.424,2.749,3.856])b(-5.724,y,5.493,.201,.083,8.637,oak,wood)
   for(let j=0;j<4;j++){
     let z=2.327+j*2.134
     b(right-.056,1.983,z,.112,3.128,1.913,0x67553f,wood)
     for(let d of [-1,1]){
       b(right-.139,1.983,z+.864*d,.034,2.931,.046,brass,gilt)
       b(right-.139,1.983+1.459*d,z,.034,.046,1.76,brass,gilt)
     }
     flameLamp(right-.337,2.137,z)
   }
   b(-3.034,1.927,1.281,2.342,1.766,.174,0x3c231b,wood)
   for(let j=0;j<10;j++){
     let x=-4.144+j*.249
     b(x,1.911,1.428,.047,1.683,.206,oak)
     for(let a=0;a<6&&j<9;a++){
       let y=1.29+.269*a
       oval(x+.126,y+.038,1.402,.021,.021,.023,brass)
       if(rand()<.57){
         arc(x+.128,y+.03,1.452,.029,.007);b(x+.126,y-.034,1.454,.012,.111,.009,brass,gilt)
         oval(x+.123,y-.085,1.457,.024,.042,.013,rand()<.5?0x863024:brass)
       }
     }
   }
   for(let j=0;j<=6;j++)b(-3.028,1.125+j*.269,1.4,2.395,.041,.316,oak)
   frame(-3.034,1.931,1.555,2.363,1.758,.068)
   frame(-3.034,1.931,1.551,2.477,1.865,.067,oak,wood)
   for(let x of [-4.311,-1.63]){
     column(x,1.642,2.551,oak,wood,.063);flameLamp(x,2.18,1.737)
   }
   for(let [x,y,z]of [[-3.646,1.055,1.957]]){
     drum(x,y+.02,z,.177,.048);drum(x,y+.239,z,.022,.452)
     for(let h of [.095,.354,.448])oval(x,y+h,z,.046,.066,.046,brass)
     oval(x,y+.487,z,.269,.118,.136,0x3e9957,slate)
     flameLamp(x,y+.422,z+.049,.058)
   }
   for(let y of [.051,.131,.894,.975])b(-2.973,y,2.208,2.873,.023,.03,bronze,gilt)
   for(let x of [-4.326,-3.449,-2.582,-1.654]){
     b(x,.527,2.182,.063,.941,.093,oak)
     for(let y of [.156,.821,.89])b(x,y,2.19,.104,.029,.104,brass,gilt)
   }
   pool(-2.933,2.058,5.13,1.66)
   lamp(-2.319,1.393,2.612,0x70e9da,1.232,1.45)
   warm(-.095,2.039,1.526,1.86,1.51)
   fern(1.956,2.202,2.174);fern(-4.91,2.991,1.3)
   chandelier(-1.575,2.931,3.759,7,.474)
   chandelier(-1.49,3.116,7.261,8,.581)
   flat(-.491,.003,5.431,3.753,7.239,0x732e2b,carpet,0,-H)
   panel(g,-.491,.006,5.431,3.635,7.239,t.hall,[.26,.855,.774,.99],0xb99270).rotation.x=-H
   for(let x of [-4.41,-1.6])lamp(x,1.947,2.142,0xffaf4d,2.26,1.22)
   for(let r of [1.414,1.495,1.531])arc(-3.003,2.61,1.617,r,.042,0x61402b,wood,P)
   for(let n=0;n<17;n++){
     let a=(n+.5)*P/17
     pad(-3+1.544*C(a),2.613+1.415*S(a),1.476,.311,.204,.219,0x438574,marble,.028,a+H)
   }
   light(-2.963,3.081,1.914,.121,2.3)
   drum(-2.963,3.677,1.914,.014,1.06,bronze)
   for(let q of [-1,1]){
      for(let d of [.411,.498,.586]){
        let x=q*(.431+d)
        line([[x,.34,1.256],[x*1.36,1.366,1.263],[x,2.363,1.26],[x*.39,2.783,1.256]],.014,iron,gilt)
      }
      for(let a=0;a<5;a++)curl(.783*q,.351+a*.413,1.351,.125,q,iron)
   }
   for(let d of [-1,1]){
     for(let w of [1.838,1.774,1.584,1.559])b(-.491+w*d,.005,5.431,.021,.005,7.219,brass,gilt)
     for(let j=0;j<34;j++)b(-.491+1.674*d,.006,1.998+j*.21,.089,.004,.089,0xd59157,gilt,0,P/4)
   }
   for(let j=0;j<6;j++)for(let k=0;k<2;k++)b(-.491,.008,2.456+j*1.188,.785-k*.131,.004,.785-k*.131,k?0x803323:0x9c6038,carpet,0,P*.25)
 }
 function flameLamp(x,y,z,r=.081){
   flameBase(x,y,z,r)
   light(x,y,z,r,1.81)
 }
 function flameBase(x,y,z,r){
   for(let d of [-1,1])drum(x,y+r*d,z,r*.632,.033,bronze)
 }

 if(i===1){
   // Barrel vault and three ribs. The stones use the same metric scale down the nave.
   for(let j=0;j<24;j++){
     let a=(j+.5)*P/24
     b(4.44*C(a),1.41+2.775*S(a),midZ,.632,.203,len,0xaa967d,stone,0,0,Math.atan2(2.77*C(a),-4.44*S(a)))
   }
   for(let z of [-3.626,-5.99,-8.23]){
     for(let d of [-1,1]){
       column(4.279*d,z,1.791,0xc89c7c,stone,.229)
       flameLamp(3.991*d,1.698,z+.149)
     }
     for(let q=0;q<23;q++){
       let a=(q+.5)*P/23
       pad(4.254*C(a),1.641+2.365*S(a),z,.137*Math.hypot(4.254*S(a),2.365*C(a)),.327,.434,0xd0a887,stone,.061,Math.atan2(2.365*C(a),-4.254*S(a)))
     }
   }
   for(let d of [-1,1]){b(d*1.176,1.26,-8.288,.166,2.59,.25,oak);flameLamp(d*1.179,1.77,-8.081,.065)}
   arc(0,2.447,-8.288,1.177,.114,oak,wood,P)
   for(let k=-8;k<=8;k++){
     let ht=2.458+Math.sqrt(1.26-.0169*k*k)
     oval(k*.131,ht/2,-8.419,.112,ht*.58,.126,0x621633,slate)
   }
   // A recessed arcade, hand-registered sections of the painted stone vault.
   const detail=(x,y,z,w,h,rect,c=0xf6ece6)=>panel(g,x,y,z,w,h,t.cellar,rect,c)
   detail(.01,2.245,-8.566,3.52,3.533,[.318,.055,.67,.55],0xbbb5b6)
   detail(-2.773,1.912,-8.534,2.986,2.924,[.107,.067,.373,.535],0xf9e0c9)
   {
     const m=new T.MeshBasicMaterial({map:t.cellar,side:T.DoubleSide,color:0xb5aac5})
     grid(g,m,60,10,(u,v)=>{
       let h=1.72+1.39*Math.sqrt(Math.max(0,1-(u*2-1)**2))
       let y=h+(.58-h)*v
       return [1.44+2.76*u,y,-8.418,.706+.128*u,.576-.102*y]
     })
     for(let x of [1.449,4.18])column(x,-8.184,1.748,0x967462,stone,.151)
     for(let q=0;q<17;q++){
       let a=(q+.5)*P/17
       pad(2.82+1.353*C(a),1.719+1.34*S(a),-8.151,.266,.263,.391,0xbc9175,stone,.044,a+H)
     }
     b(2.82,.309,-8.299,2.766,.62,.38,0x604439,stone)
     b(2.82,.618,-8.227,2.766,.08,.53,0x9f7652,stone)
   }
   arc(-2.683,2.003,-8.009,1.309,.076,iron,wood,P)
   for(let r of [1.251,1.33])arc(-2.683,2.003,-7.987,r,.023,0xf8c891,gilt,P)
   for(let x of [-3.955,-1.409])column(x,-8.013,2.073,0x54362e,wood,.118)
   // Rounded mahogany bar, brass foot rest, shelves, bottles and juke box.
   for(let [h,r,f,c,k]of [[.593,1.231,1.086,oak,wood],[1.167,1.338,.118,brass,gilt],[1.233,1.324,.029,oak,wood]]){
     drum(-2.93,h,-6.834,r,f,c,k,r,0,112)
   }
   for(let y of [.176,.318,.982,1.124])arc(-2.93,y,-6.834,y===.318?1.431:1.241,.029,brass,gilt,2*P,H)
   pool(-2.93,-6.227,4.7,4)
   // Individually wrapped veneered panels, curved apron and turned edge mouldings.
   const curved=(a,b,lo,hi,r,rc,c)=>{
     const m=new T.MeshBasicMaterial({map:t.cellar,side:T.DoubleSide,color:c})
     grid(g,m,42,4,(u,v)=>[-2.93+r*S(a+(b-a)*u),hi+(lo-hi)*v,-6.834+r*C(a+(b-a)*u),rc[0]+u*(rc[2]-rc[0]),rc[1]+v*(rc[3]-rc[1])])
   }
   for(let j=0;j<12;j++){
      const a=j*P/6-.309
      curved(a,a+.518,.109,1.054,1.237,[.226,.649,.326,.812],0xe5cbb4)
      drum(-2.93+1.245*S(a),.631,-6.834+1.245*C(a),.019,.969,brass)
   }
   for(let a of [.057,.147,.223,1.031,1.104,1.192,1.231]){
      let r=a>1.07?1.329:1.252
      arc(-2.93,a,-6.834,r,.017,0xc08745,gilt,2*P,H)
   }
   for(let j=0;j<5;j++){
     let a=j*P*.4
     curved(a,a+P*.4,1.114,1.218,1.345,[.236,.593,.327,.624],0xe7c9aa)
   }
   for(let a of [.62,1.216,2.067,-.061]){
     let x=-2.93+1.13*S(a),z=-6.834+1.13*C(a)
     drum(x,1.282,z,.061,.059,0xffdf9c,gilt,.047)
     drum(x,1.335,z,.046,.067,0xffcf8a)
     light(x,1.397,z,.019,2.389)
     glow(g,x,1.394,z,.605,0xffc55c,.448)
     warm(x,1.425,z,1.766,.67)
   }
   // Fresh glass highlights at the lip and the shoulder.
   for(let k=0;k<7;k++){
    let x=-2.7+k*.14,z=-7.18+S(k)*.11
    drum(x,1.316,z,.052,.125,k%3===0?0xe99445:0x633111,gilt,.039)
    arc(x,1.381,z,.054,.006,0xffdeb0,gilt,P*2,H)
   }
   warm(-1.59,1.953,-5.734,2.97,1.044)

   for(let j=0;j<3;j++){
      let y=.929+j*.481
      b(-2.683,y,-8.357,2.81,.091,.474,oak)
      b(-2.683,y+.032,-8.127,2.81,.021,.041,brass,gilt)
      for(let l=0;l<13;l++){
        const x=-3.84+.194*l+rand()*.019,h=.146+rand()*.13
        const c=[0x4e4831,0x784727,0x744c1d,0x492620][(l+j)%4]
        drum(x,y+h/2+.06,-8.297,.063,h,c,gilt);oval(x,y+h+.06,-8.297,.063,.053,.064,c)
        oval(x-.024,y+h+.074,-8.23,.008,.018,.006,0xffebb1);arc(x,y+h+.139,-8.297,.027,.005,brass,gilt,2*P,H)
        drum(x,y+h+.099,-8.297,.026,.115,c,slate,.049)
        drum(x,y+h+.161,-8.297,.024,.044)
        drum(x,y+h*.5+.036,-8.297,.064,.068,l%4===0?0xefce82:0xb27a3a,gilt)
      }
   }
   warm(-2.369,2.56,-7.784,1.44,.923)
   // Walnut jukebox with a semi-cylindrical hood, inset face and brass handles
   let jt=-1.824,jz=-5.198
   pad(jt,.672,jz,1.054,1.328,.544,oak,wood,.088)
   drum(jt,1.297,jz,.527,.542,oak,wood,.527,H,42)
   for(let k of [-1,1]){
     drum(jt+k*.485,.701,jz+.251,.049,1.222,brass)
     for(let y of [.166,.389,.414,1.017,1.166,1.254])drum(jt+k*.485,y,jz+.253,.061,.035,0xf5c077)
   }
   let jm=new T.MeshBasicMaterial({map:t.cellar,color:0xffe8cf,side:T.DoubleSide})
   grid(g,jm,42,10,(u,v)=>[jt+(u-.5)*.984,1.296-1.226*v,jz+.281+.023*S(P*u),.040+.148*u,.477+.39*v])
   grid(g,jm,50,14,(u,v)=>[jt+(u-.5)*.986,1.296+.493*S(Math.acos(2*u-1))*(1-v),jz+.281+.023*S(P*u),.04+.148*u,.477-.218*S(Math.acos(2*u-1))*(1-v)])
   for(let r of [.519,.488,.357])arc(jt,1.297,jz+.306,r,.015,0xffd08b,gilt,P)
   glow(g,jt,1.44,jz+.36,1.357,0xff973d,.24)
   warm(jt,1.385,jz+.379,1.43,.73)
   /*
   panel(g,-2.442,.806,-4.515,1.051,1.576,t.cellar,[.076,.388,.202,.879])
   panel(g,-2.45,1.68,-4.518,1.03,.255,t.cellar,[.076,.366,.202,.416])
   arc(-2.447,1.459,-4.762,.521,.047,brass,gilt,P)
   glow(g,-2.43,1.39,-4.269,2.369,0xff932a,.468);warm(-2.01,1.33,-4.206,2.463,1.41)
   */
   for(let [x,z] of [[1.587,-7.473],[2.843,-5.466],[1.79,-4.432]]){
      table(x,z)
      drum(x,.889,z,.064,.122,white)
      arc(x,.943,z,.065,.008,brass,gilt,2*P,H)
      oval(x,.99,z,.024,.059,.025,0xffda86)
      arc(x,.81,z,.469,.011,0xffcb81,gilt,2*P,H)
      for(let m=0;m<4;m++){
        let a=m*H;drum(x+.186*C(a),.279,z+.186*S(a),.019,.411,0x62341b)
      }
      light(x,.995,z,.034,1.61)
      for(let d of [-1,1]){
         let u=x+.598*d
         for(let k=0;k<4;k++){let a=P*.25+H*k;drum(u+.151*C(a),.214,z+.294+.151*S(a),.026,.381,oak,wood,.022)}
         arc(u,.154,z+.294,.161,.014,brass,gilt,2*P,H)
         drum(u,.43,z+.294,.257,.134,0x691d2e,velour)
         arc(u,.389,z+.294,.246,.014,brass,gilt,2*P,H)
      }
      warm(x,1.221,z+.12,1.37,.776)
   }
   chandelier(-2.37,2.677,-7.714,7,.477)
   lamp(.71,1.386,-6.941,0x605dba,1.042,1.81)
   // A tenor sax, caught in the second pool of amber light.
   let f=2.283,z=-7.04
   line([[f-.211,1.325,z],[f-.192,.981,z],[f-.113,.694,z],[f+.067,.581,z],[f+.142,.728,z],[f+.34,1.59,z],[f+.454,1.768,z],[f+.59,1.754,z]],.044,brass,gilt,32)
   line([[f+.59,1.754,z],[f+.65,1.747,z],[f+.706,1.648,z]],.027,iron)
   for(let j=0;j<8;j++){
      let h=.761+.102*j
      drum(f+.147+j*.016,h,z,.056,.027,bronze)
      oval(f+.106+j*.016,h+.013,z+.037,.026,.026,.021,brass)
   }
   for(let j=0;j<=9;j++){
     let n=j/9
     drum(f-.211,1.193+.221*n,z,.048+.131*n**3,.027,brass,gilt)
   }
   drum(f-.211,1.439,z,.157,.021,iron)
   arc(f-.211,1.45,z,.176,.014,brass,gilt,P*2,H)
   warm(2.118,1.605,-6.59,3.886,1.157)
   for(let x of [-.712, .703])for(let r of [.05,.133,.216]){
      arc(x,1.831,-8.216,r,.012,brass,gilt)
   }
   // Indigo folds catch a spot through the bottles.
   lamp(-.729,1.69,-7.446,0x594fa3,.464,1.9)
   for(let k=0;k<13;k++){
     let vx=-.58+k*.091
     b(vx,2.783+.022*C(k),-8.203,.042,.335+.143*S(k*3.),.087,bronze,gilt)
   }
   label(g,-.015,2.379,-8.197,1.204,.267,'LE CAVEAU','#f3bd79','#260f15')
   warm(.164,2.336,-7.431,.741,1.115)
 }
 if(i===2){
   flat(-2.886,2.165,-8.691,3.721,4.33,0x8edda7,0)
   panel(g,1.979,2.038,-9.55,6.661,5.42,t.garden,[.652,.136,.948,.482],0xacc2e6)
   const cloche=new T.MeshBasicMaterial({map:t.garden,side:T.DoubleSide,color:0x91b4db})
   grid(g,cloche,6,22,(u,v)=>[-.981+u*5.661,3.046+1.206*C(v*H),-6.838-1.556*S(v*H),.554+u*.379,.025+v*.176])
   for(let j=0;j<4;j++){
       let a=H*j/4
       b(1.835,3.032+1.21*C(a),-6.844-1.488*S(a),5.666,.042,.064,iron)
   }
   for(let d of [1, -1])for(let n=0;n<4;n++){
     let a=-4.59+n*1.143
     b(a,2.088,-8.361,.065,3.995,.081,oak,wood)
     b(a+.047*d,2.088,-8.308,.014,3.995,.018,brass)
   }
   lamp(.918,2.72,-7.423,0x95d7ec,1.296,2.1)
   
   drops(g,1.875,2.061,-8.382,5.728,4.213)
   lamp(1.782,2.513,-7.739,0x679ce2,2.73,2.238)
   for(let k=0;k<=6;k++){
     let x=-.984+.937*k
     b(x,1.548,-8.34,.069,3.097,.093,iron,slate)
     b(x,1.546,-8.29,.021,3.122,.019,brass,gilt)
     line([[x,3.037,-8.333],[x,3.749,-8.142],[x,4.152,-7.555],[x,4.291,-6.611]],.048,iron)
     if(k<6){
      arc(x+.468,2.576,-8.337,.466,.033,iron,gilt,P)
      for(let d of [-1,1])curl(x+.467+.234*d,.56,-8.257,.197,d,iron)
     }
   }
   for(let y of [.113,.773,2.538,3.116])b(1.884,y,-8.34,5.781,.048,.106,iron,gilt)
   for(let j=0;j<3;j++){
     let x=-4.02+j*1.123
     pad(x,2.371,-8.514,.968,2.179,.141,brass,gilt,.09)
     let roi=[[.054,.129,.147,.58],[.225,.246,.296,.601],[.348,.292,.402,.571]][j]
     panel(g,x,2.389,-8.429,.886,2.048,t.garden,roi,0xcbccb9)
     for(let r of [.432,.464])arc(x,3.224,-8.349,r,.017,brass,gilt,P)
     for(let d of [-1,1])for(let j=0;j<8;j++)oval(x+.466*d,1.455+.24*j,-8.344,.019,.058,.025,brass)
     frame(x,2.389,-8.388,.901,2.058)
     for(let d of [-1,1]){curl(x+.306*d,3.457,-8.36,.118,d);curl(x+.376*d,1.337,-8.366,.109,d)}
     oval(x,3.516,-8.386,.054,.164,.041,brass)
   }
   seat(-2.079,-6.956,2.965,0xe9b582,gilt);table(.037,-6.429,.439)
   for(let z of [-7.982])for(let h of [2.693,2.734]){
      for(let j=0;j<8;j++){
        let u=1.449+j*.376
        arc(u,h,z-.273,.166,.009,brass,gilt,P)
      }
   }
   for(let k=0;k<7;k++){
      let x=-.864+k*.829
      for(let d of [-1,1])curl(x+.158*d,2.961,-8.295,.163,d,iron)
   }
   for(let [x,z,h] of [[3.26,-7.931,2.67],[2.493,-6.911,1.78],[3.23,-5.81,1.664],[1.619,-7.835,1.222]]){
     for(let j=0;j<9;j++){
       let a=2.4*j,dx=.498*C(a)*h,dz=.498*S(a)*h
       function Q(m){return [x+dx*m,h*(.396+.434*Math.sin(m*2.588)+.043*j),z+dz*m]}
       line([Q(0),Q(.38),Q(.69),Q(1)],.006,0x928243,wood,9)
       for(let k=1;k<12;k++)for(let d of [-1,1]){
         let u=.087*k,[a,b,c]=Q(u)
         let r=.124*h*S(P*u)
         let geo=new T.PlaneGeometry(1,1,2,4)
         let {position,uv}=geo.attributes
         for(let l=0;l<position.count;l++){
          let m=uv.getY(l),w=(uv.getX(l)-.5)*.046*h*S(m*P)
          position.setXYZ(l,-dz*d*m*r+.146*m*dx+w,b*.006+.026*S(P*m)-.268*m*m*r*3.313-Math.abs(w),dx*d*m*r+.146*m*dz+w)
         }
         geo.computeVertexNormals();add(geo,a,b,c,[0x57632d,0x536a34,0x869246,0x476b45][k%4],0)
       }
     }
   }
   lamp(2.646,1.882,-6.332,0xffca69,2.495,1.67)
   warm(.079,1.613,-5.798,.753,.995)
   for(let k=0;k<11;k++)oval(.019+.115*S(k*2.399),.918+.024*k,-6.446,.025,.026,.023,brass)
   
   drum(.033,.935,-6.449,.104,.212,brass,gilt,.074)
   for(let d=-2;d<=2;d++){
     let a=-6.36+rand()*.128,h=1.27+rand()*.297
     line([[.033,.939,-6.447],[.046+d*.051,1.153,-6.435],[.045+d*.129,h,a]],.008,0x5b7723)
     for(let j=0;j<7;j++)oval(.045+d*.129+C(j)*.046,h+S(j)*.044,a,.037,.036,.034,d%2?0xbe362f:0xffdd9e)
   }
   for(let a of [[3.393,-7.448,2.471],[1.991,-7.734,1.724],[3.993,-5.64,1.731],[2.897,-5.032,1.273],[-3.614,-4.898,1.997],[-3.889,-6.174,.977],[1.339,-6.472,.948]])fern(...a)
   warm(-2.149,1.895,-5.794,1.1,1.06)
   chandelier(-.817,2.473,-6.219,9,.597)
   for(let j=0;j<42;j++){
    let a=j*P/21,y=2.546+.297*C(2*a)
    line([[-.817,3.399,-6.219],[-.817+.772*C(a),2.985,-6.219+.772*S(a)],[-.817+.697*C(a),y,-6.219+.697*S(a)]],.004,brass,gilt,7)
    oval(-.817+.699*C(a),y-.051,-6.219+.697*S(a),.017,.077,.017,0xffdfa2)
   }
   
 }
 if(i===3){
   // Oak parquet, angled rafters and a real roof opening.
   // Individual opposing oak staves in the French broken bond.
   const edge=.199
   for(let j=-5;j<=5;j++)for(let k=-21;k<=21;k++){
     for(let side of [1,-1]){
       let u=8*j+k+(side>0?2:4.5),v=k+(side>0?.5:2)
       let x=(u+v)*edge/Math.SQRT2,z=-5.55+(v-u)*edge/Math.SQRT2
       if(Math.abs(x)>4.66||z<-8.69||z>-2.478)continue
       let tone=new T.Color(0xcd9a6f).multiplyScalar((side<0?.81:1)*(.76+.302*rand()))
       b(x,.001,z,edge*4-.006,.009,edge-.004,tone,wood2,0,side*P/4,0,.22)
     }
   }
   for(let d of [-1,1]){
     let zz=-5.574
     for(let z of [-3.053,-4.647,-7.413,-8.573]){
       b(2.418*d,3.36,z,5.228,.196,.172,oak,wood,0,0,-d*.386)
       b(3.878*d,2.65,z,1.467,.177,.152,oak,wood,0,0,-d*.948)
     }
     if(d>0)b(2.379*d,3.531,zz,5.169,.148,6.379,0xbd9278,wood,0,0,-d*.386)
     else for(let [x,y,w] of [[-3.786,2.918,2.179],[-.179,4.405,.46]])b(x,y,zz,w,.142,6.379,0xbd9278,wood,0,0,.386)
   }
   const window=panel(g,-1.543,3.827,-6.066,2.773,2.782,t.studio,[.343,.047,.509,.222])
   window.rotation.order='ZXY';window.rotation.x=H;window.rotation.z=.386
   const wet=drops(g,-1.543,3.766,-6.066,2.77,2.782)
   wet.rotation.copy(window.rotation)
   for(let k=0;k<=5;k++)b(-2.801+k*.509,3.221+.207*k,-6.061,.06,.066,2.848,oak)
   for(let k=0;k<=3;k++)b(-1.542,3.751,-4.638-.949*k,2.938,.071,.076,oak,wood,0,0,.386)
   lamp(-1.742,3.319,-6.617,0x77a4ff,3.911,2.08)
   lamp(-.54,.743,-6.761,0x759aff,.714,1.117)
   // Curved brass bed and a loose, scalloped counterpane.
   let X=-2.35
   // Brass oil font, reflector and ribbed amber glass above the bedside cabinet.
   arc(-3.791,1.37,-6.498,.189,.016,brass,gilt,P*2,H)
   arc(-3.791,1.616,-6.498,.094,.013,bronze,gilt,P*2,H)
   drum(-3.791,1.667,-6.498,.061,.127,bronze,gilt,.101)
   for(let y of [.924,.997,1.091,1.247])arc(-3.791,y,-6.498,.126,.012,brass,gilt,P*2,H)
   lamp(-3.46,1.432,-6.297,0xff982f,2.946,1.223)
   for(let i=0;i<5;i++)b(-.966,3.948-.222*i,-7.62-.056*i,2.627,.046,.081,0x74401d,wood,0,0,.384)
   for(let x of [-3.37,-2.781,-2.219,-1.654])for(let y of [1.52,1.59])oval(x,y,-7.83,.044,.027,.041,brass)
   
   pool(X,-6.341,3.827,5.27)
   pad(X,.498,-6.472,1.986,.359,2.803,0xe6ccb8,silk,.137)
   pad(X,.754,-7.425,1.399,.26,.733,0xffebc8,silk,.122,.058)
   for(let z of [-5.09,-7.895]){
     const ht=z<-6?1.446:.916
     for(let d of [-1,1]){
       drum(X+d*.994,ht/2,z,.037,ht,bronze)
       for(let y of [.147,.496,ht-.063,ht+.044])oval(X+d*.994,y,z,.062,.073,.062,brass)
     }
     for(let n=-4;n<=4;n++){
       const x=X+.215*n
       drum(x,(ht+.439)/2,z,.016,ht-.402,bronze)
       oval(x,ht-.081,z,.035,.046,.035,brass)
     }
     line([[X-.994,ht-.144,z],[X-.871,ht+.014,z],[X,ht+.093,z],[X+.871,ht+.014,z],[X+.994,ht-.144,z]],.032,brass)
     b(X,.417,z,2.007,.082,.052,oak)
   }
   let cover=new T.PlaneGeometry(1,1,48,38),a=cover.attributes.position
   for(let j=0;j<a.count;j++){
     let u=cover.attributes.uv.getX(j)*2-1,v=cover.attributes.uv.getY(j)
     let drape=Math.max(0,Math.abs(u)-.705)*3.32
     a.setXYZ(j,1.064*Math.sin(u*1.565)+.052*S(v*51)*drape,.706+.034*C(u*5+v*15)+.016*S(52*u-v*6)-.457*drape,-5.104-2.03*v+.023*C(u*9))
   }
   cover.computeVertexNormals();add(cover,X,0,0,0xf1dbcf,silk)
   table(-3.791,-6.498,.378,.877)
   drum(-3.791,1.117,-6.498,.134,.422,brass,gilt,.098)
   flameLamp(-3.791,1.486,-6.498,.178)
   lamp(-.773,2.519,-7.207,0x578cfc,1.45,2.18);warm(-2.978,1.406,-6.358,1.895,1.073)
   // Large study of the reception, with a brush pot standing beside it.
   let ex=1.259
   pool(ex,-6.479,3.283,2.261)
   for(let d of [-1,1]){
     b(ex+.417*d,1.229,-6.66,.106,2.546,.085,0xe7a365,wood,-.116,0,d*.147)
     b(ex+.203*d,1.254,-7.074,.073,2.607,.078,0xcb873f,wood,.331,0,d*.083)
   }
   b(ex,1.34,-6.696,.074,2.603,.086,oak)
   b(ex,1.533,-6.523,1.635,1.124,.071,0xffdaa5,gilt,-.111)
   panel(g,ex,1.536,-6.477,1.556,1.057,t.hall,[.087,.014,.858,.941],0xfed1aa).rotation.x=-.111
   b(ex,.941,-6.431,1.896,.102,.276,0xe3b777,wood)
   for(let dx of [-1,1])for(let y of [.924,2.066])oval(ex+dx*.674,y,-6.352,.019,.021,.018,metalTint())
   function metalTint(){return 0xb27a39}
   for(let j=0;j<6;j++){
     let x=ex-.704+j*.089
     oval(x,1.006,-6.362,.044,.022,.034,[0xba3432,0xfe7323,0x277c4a,0x2853a1,0xffbb45,0xffead1][j])
   }
   for(let h of [1.017,1.053,1.071]){
      b(ex+.473,h,-6.342,.621,.013,.015,bronze,wood,0,0,.11)
   }
   b(ex,2.109,-6.544,.442,.123,.152,oak)
   table(2.77,-5.736,.559)
   drum(2.875,.997,-5.775,.103,.343,0x2a5449,slate,.122)
   for(let j=0;j<12;j++){
     let x=2.69+.401*rand(),y=1.259+.323*rand()
     line([[2.858,1.046,-5.773],[x,y,-5.788]],.01,brass,gilt,2);oval(x,y,-5.788,.018,.051,.019,0xffc580)
   }
   oval(2.606,.867,-5.563,.316,.022,.172,0xddaf82,wood)
   for(let j=0;j<6;j++)oval(2.613+C(j)*.211,.9,-5.563+S(j)*.104,.044,.019,.028,[0xff8443,0x7c0d0d,0x253a85,0xd09e27,0x269156,white][j])
   warm(1.887,2.67,-5.309,2.442,1.63)
   // Skylight dust, cold secondary rays fall behind the easel.
   let image=drawing(400,384,(ctx,w,h)=>{
    let g=ctx.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'rgba(133,194,255,.16)');g.addColorStop(.81,'rgba(117,178,255,.025)');g.addColorStop(1,'rgba(108,169,245,0)')
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    ctx.globalCompositeOperation='destination-in'
    const fade=ctx.createLinearGradient(0,0,w,0)
    for(let [x,n] of [[0,0],[.08,.83],[.18,1],[.217,.277],[.38,.85],[.415,.102],[.57,.86],[.62,.247],[.75,.93],[.8,.139],[.903,.89],[1,0]])fade.addColorStop(x,'rgba(0,0,0,'+n+')')
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
   })
   const veil=new T.MeshBasicMaterial({map:image,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
   grid(g,veil,4,5,(u,v)=>[-2.77+2.45*u+v*1.822,3.211+.827*u-3.62*v,-6.15-.56*v,u,v])
   flight.push(t=>veil.opacity=.651+.041*S(.689*t))
   
   warm(3.417,1.457,-6.862,1.311,1.25);flameLamp(3.246,1.331,-5.791)
 }

 if(i===4){
   flat(1.728,2.14,-8.691,6.023,4.35,0xda7b59,wood)
   panel(g,-3.006,2.222,-9.142,4.393,4.913,t.paris,[.014,.177,.631,.81],0x6dc2b5)
   for(let d of [0,1]){
      b(-2.622,2.23,-8.893,d?.218:1.42,d?1.42:.218,.044,0x3fffac,gilt)
      mesh(g,new T.BoxGeometry(d?.197:1.406,d?1.406:.197,.046),lit(0x45ffbe),-2.622,2.23,-8.881)
   }
   drops(g,-3.006,2.061,-8.527,3.465,4.221)
   for(let n=0;n<26;n++)b(-3.006,.187+n*.157,-8.412,3.473,.041,.131,0x976f45,wood,-.279)
   for(let x of [-4.572,-3.436,-2.301,-1.218])b(x,2.157,-8.312,.081,4.271,.176,oak)
   glow(g,-2.61,2.319,-8.221,4.965,0x09ff8b,.467)
   lamp(-2.571,2.012,-7.99,0x21ffab,2.121,2.273)
   for(let x of [-1.179,1.916,4.316])column(x,-8.4,3.814)
   seat(.995,-7.074,3.676,0xe06e3e,slate)
   panel(g,1.092,2.468,-8.413,2.301,1.473,t.disc,[.562,.067,.831,.421])
   frame(1.092,2.468,-8.391,2.349,1.521,.077,oak,wood)
   frame(1.092,2.468,-8.363,2.283,1.452,.017)
   chandelier(2.236,2.953,-5.652)
   table(-1.01,-5.976,.69,.858)
   warm(-.57,1.72,-5.239,1.427,1.374)
   // Iridescent disc with rotating label and a transparent lid.
   const x=-1.125,z=-5.829
   drum(x,.953,z,.264,.106,0x75afce,gilt)
   for(let yy of [.907,.925,.988,1.005])arc(x,yy,z,.264,.005,yy===.925?iron:0xabc4c8,gilt,P*2,H)
   for(let k=-2;k<=2;k++){
     let a=.21*k
     b(x+.264*S(a),.956,z+.264*C(a),.041,.023,.013,k===2?0xff6a44:0x254b63,gilt,0,a)
   }
   line([[x-.243,.948,z+.111],[x-.318,.885,z+.213],[x-.221,.891,z+.338],[x+.104,.884,z+.357],[x+.245,.899,z+.258],[x+.232,.931,z-.059]],.005,iron)
   for(let d of [-1,1]){oval(x+.32+d*.129,.94,z-.072,.032,.052,.078,bronze);oval(x+.32+d*.154,.945,z-.072,.013,.035,.043,0x99b6ba)}
   for(let yy of [.824,.867,.888])arc(-1.01,yy,-5.976,.691,.008,brass,gilt,P*2,H)
   let disk=drawing(384,384,(a)=>{
     let f=a.createConicGradient(0,192,192)
     for(let j=0;j<=12;j++)f.addColorStop(j/12,['#99aecb','#effffd','#82bfcb','#f9aed4','#fdebab','#7590ae'][j%6])
     a.fillStyle=f;a.fillRect(0,0,384,384);a.fillStyle='#234764';a.font='bold 33px Georgia';a.fillText('NUIT  99',118,105)
     for(let j=73;j<187;j+=4){a.beginPath();a.arc(192,192,j,0,2*P);a.strokeStyle='#e3ecfd67';a.stroke()}
   })
   let lp=mesh(g,new T.CircleGeometry(.227,52),new T.MeshBasicMaterial({map:disk}),x,1.011,z)
   lp.rotation.order='XYZ';lp.rotation.x=-H;flight.push(tt=>lp.rotation.z=-tt*1.885)
   arc(x,1.029,z,.244,.014,0x9bd9ec,gilt,P*2,H)
   drum(x,1.026,z,.043,.042,iron)
   mesh(g,new T.CylinderGeometry(.241,.241,.013,45),lit(0x68cfee,.218),x,1.043,z)
   for(let d of [-1,1])oval(x+.32+d*.087,.939,z-.072,.062,.063,.084,iron)
   line([[x+.218,.941,z-.077],[x+.157,.944,z-.313],[x+.32,.956,z-.416],[x+.49,.962,z-.289],[x+.399,.94,z-.072]],.013,iron)
   drum(x-.334,1.077,z-.29,.077,.112,0x54bd84,slate,.041)
   drum(x-.334,.974,z-.29,.012,.152)
   arc(x-.334,1.152,z-.29,.084,.007,white,gilt,P*2,H)
   fern(3.734,-6.182,1.716)
 }
 if(i===5){
   for(let x of [-4.537,-1.994,.51,2.75,4.569]){
     column(x,-8.464,3.737)
     if(x>.25){
       for(let j=-3;j<=3;j++)oval(x+.057*j,2.266,-8.17,.072,.327-Math.abs(j)*.029,.031,white,gilt,-j*.242)
       light(x,2.21,-8.122,.094,2.818);drum(x,1.941,-8.159,.097,.148,brass,gilt,.036)
     }
   }
   for(let j=0;j<2;j++){
     let x=-3.141+j*2.39
     let a=new T.CircleGeometry(.967,48),uv=a.attributes.uv
     for(let k=0;k<uv.count;k++)uv.setXY(k,.035+.16*uv.getX(k),.387+.389*uv.getY(k))
     let pane=new T.MeshBasicMaterial({map:t.train})
     const drift={value:0}
     pane.onBeforeCompile=shader=>{
       shader.uniforms.span=drift
       shader.fragmentShader='uniform float span;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       vec2 uv=vMapUv;
       float travel=uv.x*6.25+span*.56;
       uv.x+=.007*sin(span*.99)+.012*cos(span*.51+1.01);
       uv.y+=.0035*sin(span*1.4);
       vec4 sampleDeck=texture2D(map,uv);
       float lamp=length(vec2((fract(travel)-.5)*.52,(uv.y-.664)*3.42));
       float post=1.-smoothstep(.015,.04,abs(fract((travel+.64)*.493)-.5));
       sampleDeck.rgb*=1.-.81*post;
       sampleDeck.rgb+=vec3(.7,.47,.23)*(.74*exp(-lamp*16.)+2.*exp(-lamp*109.));
       diffuseColor*=sampleDeck;`)
     }
     flight.push(tt=>drift.value=tt-j*1.819)
     mesh(g,a,pane,x,2.007,-8.474)
     for(let r of [1.122,1.057,.969])arc(x,2.007,-8.416,r,r===1.057?.083:.038,r===1.057?bronze:brass)
     for(let k=0;k<21;k++)oval(x+1.061*C(k*.2992),2.007+1.061*S(k*.2992),-8.322,.026,.026,.027,brass)
     lamp(x,2.011,-7.873,0x8476fb,2.843,1.616)
     glow(g,x,2.013,-8.256,3.222,0x988aff,.26)
   }
   for(let x of [1.589,3.641]){
     for(let w of [1.448,1.527]){
       arc(x,2.842,-8.53,w/2,.021,brass,gilt,P)
       for(let d of [-1,1])b(x+d*w/2,1.654,-8.53,.034,2.393,.043,brass,gilt)
       b(x,.455,-8.53,w,.039,.043,brass,gilt)
     }
   }
   for(let yy of [.329,.375,3.256,3.343,3.583])b(0,yy,-8.451,9.138,.035,.045,brass,gilt)
   for(let zi of [-8.08,-6.97,-5.86,-4.75,-3.64]){
       b(0,3.829,zi,7.232,.116,.126,0x501e13,wood)
       b(0,3.761,zi,7.232,.029,.07,brass,gilt)
       for(let d of [-1,1]){
          line([[d*3.579,3.802,zi],[d*4.064,3.695,zi],[d*4.354,3.39,zi],[d*4.553,2.714,zi]],.091,bronze)
          line([[d*3.579,3.731,zi],[d*3.967,3.628,zi],[d*4.254,3.31,zi],[d*4.49,2.692,zi]],.021,brass)
       }
   }
   for(let x of [-1.953,-.128,1.599,3.738])warm(x,3.03,-7.136,.633,1.8)
   flat(.01,.008,-5.742,5.768,5.306,0xffdfb6,carpet,0,-H)
   for(let j=-3;j<=3;j++)for(let d of [-1,1])b(.784*j,.012,-5.758,.046,.004,4.968,0x64251d,gilt,0,d*.635)
   seat(-1.81,-6.787,1.495,0xdcb08f,slate)
   seat(2.021,-6.716,1.512,0xdcb08f,slate)
   table(.162,-6.819,.557);warm(.152,1.688,-6.224,2.399,1.495)
   for(let d of [-1,1]){
     pad(.13+d*.171,.952,-6.611,.344,.055,.324,0xffe9c4,gilt,.015,d*.071)
     for(let k=0;k<8;k++)b(.136+d*.175,.992,-6.49-.034*k,.22,.005,.006,0x65372d)
   }
   for(let j=0;j<3;j++){
     let x=2.279-.263*j,z=-5.157+j*.103
     pad(x,.205+j*.357,z,1.036,.331,.554,j%2?0x77452a:0xb57440,wood,.077)
     for(let d of [-1,1]){b(x+d*.339,.208+j*.357,z,.068,.342,.557,iron)
     b(x+d*.333,.254+j*.357,z+.289,.073,.056,.016,brass,gilt)}
   }
   chandelier(.288,2.819,-5.976,5,.456)
 }
 if(i===6){
   for(let j=-7;j<=7;j++)for(let k=0;k<10;k++){
     let x=j*.635,z=-2.674-k*.635
     if(z>-6.749)b(x,.005,z,.63,.014,.63,(j+k)%2?0x171e28:0xe7dbc5,gilt,0,0,0,.16);else if(z>-7.98)b(x,.005,z,.632,.014,.632,0xb1a38e,plaster,0,0,0,.16)
   }
   const water=panel(g,0,1.833,-16.291,27.86,11.613,t.mer,[0,0,1,1],0xb7c4d1)
   const tide={value:0}
   water.material.onBeforeCompile=s=>{
     s.uniforms.tide=tide
     s.fragmentShader='uniform float tide;\n'+s.fragmentShader.replace('#include <map_fragment>',`
       vec2 p=vMapUv;
       vec4 azur=texture2D(map,p);
       float nearWater=smoothstep(.0,.23,.5-p.y);
       float line=.5+.5*sin(877.*p.y+1.76*sin(p.x*344.+tide*1.7)+2.1*sin(p.y*220.-tide*.71));
       float moon=exp(-abs(p.x-.5)*24.);
       float flares=exp(-abs(p.x-.403)*50.-abs(tide-86.8)*1.88)+exp(-abs(p.x-.618)*65.-abs(tide-87.9)*1.5);
       azur.rgb+=vec3(1.,.57,.2)*pow(line,7.)*nearWater*(.42*moon+.71*flares);
       azur.rgb*=1.+.64*(line-.58)*nearWater;
       diffuseColor*=azur;`)
   }
   flight.push(time=>tide.value=time)
   
   for(let x of [-3.085,0,3.085]){
     for(let k=0;k<27;k++){
       let a=(k+.5)*P/27
       let xpos=x+1.498*C(a),y=2.269+1.613*S(a)
       b(xpos,(y+4.483)/2,-6.594,.022+.179*S(a),4.483-y,.399,0xe9d4b7,gilt)
     }
     for(let r of [1.473,1.545])arc(x,2.379,-6.365,r,.067,r<1.5?0xffe6ce:0xcfaa79,gilt,P)
     if(x)for(let d of [-1,1]){
       let u=x+1.174*d
       b(u,1.319,-6.603,.546,2.686,.219,0x443528,wood)
       for(let xx of [-.267,.267])b(u+xx,1.326,-6.185,.037,2.65,.074,0x392e26,wood)
       for(let y of [.158,.341,1.463,2.55])b(u,y,-6.182,.502,.04,.07,0x2a2628,wood)
       for(let y of [.41,2.45])b(u-.201*d,y,-6.135,.066,.078,.038,bronze)
       b(u,1.328,-6.304,.542,2.658,.089,0x6c879b,slate)
       for(let y=.428;y<2.51;y+=.089)b(u,y,-6.221,.46,.051,.048,0x62839a,slate,.395)
       frame(u,1.336,-6.207,.504,2.662,.056,0x74939d,slate)
     }
   }
   for(let d of [-1,1])for(let j of [1.546,4.626]){
     column(d*j,-6.576,2.427,0xf1dbc7,gilt,.173)
     if(j>2){flameLamp(d*(j-.214),2.03,-6.222);warm(d*3.522,1.083,-5.204,1.877,1.557)}
     else {warm(j*d,2.437,-5.377,1.849,1.618);glow(g,j*d,2.139,-6.12,2.292,0xffad59,.194)}
   }
   for(let y of [.104,.756,.953])b(0,y,-7.92,9.473,.039,.055,iron,gilt)
   for(let k=-13;k<=13;k++){
     let x=k*.348
     drum(x,.484,-7.914,.014,.941,iron)
     oval(x,.931,-7.914,.03,.066,.031,bronze)
     for(let d of [-1,1])curl(x+.084*d,d===1?.612:.271,-7.913,.085,d,iron)
   }
   table(2.628,-7.199,.438,.864)
   for(let k=-6;k<=6;k++){
     let x=k*.694
     for(let y of [.187,.846]){
       for(let d of [-1,1])curl(x+.1*d,y,-7.893,.116,d,iron)
       oval(x,y,-7.892,.025,.041,.028,brass)
     }
     for(let d of [-1,1])line([[x,.244,-7.91],[x+d*.085,.428,-7.907],[x+d*.155,.537,-7.907],[x+.171*d,.731,-7.909]],.01,iron)
   }
   lamp(.17,2.973,-7.818,0x7cbeff,2.239,2.19)
 }
 finish()
 }
 return {dress,flight}
}

