import {reception} from './tube.js'
import {sample} from './reel.mjs'
import {tailor,emulsion} from './emulsion.js'
import {atelier} from './decor.js'
import * as T from '../three.js'

import {rows,rooms,pictures,levels,framing,shot,desk,rad,mix,sat,rise,pulse} from './block.mjs'
const pi=Math.PI,H=pi/2,V=T.Vector3,vec=(...x)=>new V(...x),black=0x1a100e,brass=0xc7904b,leather=0x613620
const group=(p,x=0,y=0,z=0)=>{let g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
const mesh=(g,geo,m,x=0,y=0,z=0)=>{let a=new T.Mesh(geo,m);g.add(a);a.position.set(x,y,z);return a}
const matCache=new Map()
function mat(c){
 if(c.isMaterial)return c
 if(!matCache.has(c))matCache.set(c,new T.MeshStandardMaterial({color:c,roughness:c===brass?.39:.89,metalness:c===brass?.34:.07,side:T.DoubleSide}))
 return matCache.get(c)
}
const lit=(c,alpha=1)=>new T.MeshBasicMaterial({color:c,opacity:alpha,transparent:alpha<1,depthWrite:alpha>=1,side:T.DoubleSide})
const box=(p,x,y,z,w,h,d,c,r=0)=>mesh(p,r?new T.RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),mat(c),x,y,z)
const ring=(p,x,y,z,r,t,c)=>mesh(p,new T.TorusGeometry(r,t,6,30),mat(c),x,y,z)
const orb=(p,x,y,z,a,b,d,c)=>{let v=mesh(p,new T.SphereGeometry(1,12,9),mat(c),x,y,z);v.scale.set(a,b,d);return v}
const rod=(p,from,to,r,c)=>{let a=vec(...from),b=vec(...to),v=b.clone().sub(a),m=a.lerp(b,.5),obj=mesh(p,new T.CylinderGeometry(r,r,v.length(),7),mat(c),m.x,m.y,m.z);obj.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());return obj}
const wire=(p,points,r,c,n=13)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>vec(...a))),n,r,4),mat(c))
function grid(p,m,w,h,fn){
 const geo=new T.PlaneGeometry(1,1,w,h)
 let {position:q,uv}=geo.attributes
 for(let i=0;i<q.count;i++){
   let u=uv.getX(i),v=1-uv.getY(i)
   let [x,y,z,s=u,t=v]=fn(u,v)
   q.setXYZ(i,x,y,z);uv.setXY(i,s,1-t)
 }
 geo.computeVertexNormals()
 return mesh(p,geo,m)
}
function drawing(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const ink=(map,color=0xffffff,transparent=false)=>new T.MeshBasicMaterial({map,color,side:T.DoubleSide,transparent,depthWrite:!transparent})
function panel(p,x,y,z,w,h,t,rect=[0,0,1,1],color=0xffffff,alpha=false){
 let [a,b,c,d]=rect
 const plane=grid(p,ink(t,color,alpha),1,1,(u,v)=>[(u-.5)*w,(.5-v)*h,0,mix(a,c,u),mix(b,d,v)])
 plane.position.set(x,y,z);return plane
}
function label(p,x,y,z,w,h,msg,fg='#f1c57b',bg='#302118'){
 const t=drawing(420,Math.round(420*h/w),(a,W,H)=>{
   a.fillStyle=bg;a.fillRect(0,0,W,H);a.strokeStyle=fg;a.lineWidth=4;a.strokeRect(6,6,W-12,H-12);a.fillStyle=fg;a.font='bold '+Math.min(H*.68,W*1.27/msg.length)+'px Georgia,serif';a.textAlign='center';a.textBaseline='middle';a.fillText(msg,W/2,H*.54,W*.94)
 })
 return panel(p,x,y,z,w,h,t)
}
function batch(node){
 let sets=new Map()
 for(const a of node.children.slice()){
   if(!a.isMesh||a.material.transparent||a.material.map||a.material.isShaderMaterial||a.userData.live||!a.geometry.index)continue
   if(!sets.has(a.material))sets.set(a.material,[])
   sets.get(a.material).push(a)
 }
 for(let [m,members] of sets)if(members.length>=2){
   const geos=members.map(a=>{a.updateMatrix();node.remove(a);a.geometry.applyMatrix4(a.matrix);return a.geometry})
   mesh(node,T.mergeGeometries(geos,false),m);geos.forEach(g=>g.dispose())
 }
}
const mapURL=n=>new URL('./art/'+n+'.webp',import.meta.url).href
export async function theatre(canvas,preferGPU=false){
 const r=preferGPU?new T.WebGPURenderer({canvas,antialias:false,alpha:false}):new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
 if(preferGPU)await r.init()
 const backend=preferGPU&&r.backend.isWebGPUBackend?'WebGPU':'WebGL2'
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(47,16/9,.014,64)
 const t={},loader=new T.TextureLoader()
 await Promise.all([...pictures,'hallway','desk','lock','paris','mer','leaves','knife'].map(async n=>{
  t[n]=await loader.loadAsync(n==='leaves'?new URL('./art/leaves.png',import.meta.url).href:n==='paris'?new URL('../paris.webp',import.meta.url).href:n==='mer'?new URL('../mer.webp',import.meta.url).href:n==='costume'?new URL('./art/costume.png',import.meta.url).href:n==='knife'?new URL('../knife.webp',import.meta.url).href:mapURL(n))
  if(n!=='costume'&&n!=='knife')t[n].colorSpace=T.SRGBColorSpace
  t[n].anisotropy=1
 }))
 const sun=new T.DirectionalLight(0xffe7cb,1.57);sun.position.set(4.3,6,3);scene.add(sun,new T.HemisphereLight(0xffe8d6,0xe0af81,1.427))
 const lamp=new T.DirectionalLight(0xffc068,1.96);lamp.position.set(-2,1,-4);scene.add(lamp)
 const vmap=drawing(192,192,(a)=>{let b=a.createRadialGradient(96,96,0,96,96,96);for(const [p,n]of [[0,1],[.124,.722],[.328,.317],[.624,.078],[1,0]])b.addColorStop(p,'rgba(255,255,255,'+n+')');a.fillStyle=b;a.fillRect(0,0,192,192)})
 function shade(g,w,h,o){
  let a=mesh(g,new T.PlaneGeometry(w,h),ink(vmap,0x050100,true))
  a.rotation.x=-H;a.material.opacity=o;return a
 }
 const lights=[]
 function glow(g,x,y,z,r,c,o,phase=0){
    let a=new T.Sprite(new T.SpriteMaterial({map:vmap,color:c,blending:T.AdditiveBlending,transparent:true,opacity:o,depthWrite:false}))
    a.position.set(x,y,z);a.scale.set(r,r*.938,1);g.add(a);lights.push([a.material,o,phase]);return a
 }
 const hero={actor:new T.Group(),key:new T.Group(),shadows:[],pose:()=>{}}
 hero.actor.traverse(n=>{if(n.isBone)batch(n)})
 const sets=levels.map(y=>group(scene,0,y,0)),inner=sets.map(g=>group(g)),doors=[],spills=[],rain=[],fires=[],gauze=[]
 // The terrace is walkable. Return the painted horizon round both sides of
 // the balcony, and roll the outer strips of clouds and sea above and below it.
 const coast=group(sets[6])
 coast.visible=false
 // Return the marine painting onto two tangent flats. Follow the coast
 // from the opposite end of the canvas, with a short feather at the join.
 const seaMat=(dir)=>new T.ShaderMaterial({
   uniforms:{ocean:{value:t.mer},sideward:{value:dir}},
   side:T.DoubleSide,
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec2 st; uniform sampler2D ocean;uniform float sideward;
    void main(){
      float u=st.x,v=1.-st.y;
      float sky=max(0.,-v),deep=max(v-1.,0.);
      float e=sky+deep;
      float eddy=sin(17.*v+2.*sin(53.*u))*.003+sin(88.*v+7.*u)*.0012;
      float q=clamp(v,.0,1.)+(sky>0.?1.:-1.)*(.19-.19*exp(-4.7*e));
      float d=smoothstep(0.,.15,e);
      q+=d*eddy;
      float phase=.013*sin(24.*q+2.*sin(39.*q));
      vec2 a=vec2(u+.053*d*sin(e*6.),q),b=a;
      float weight=0.;
      if(abs(sideward)>.5){
       float across=u*.34;
       a.x=1.-.138*u;
       b.x=across+phase*smoothstep(0.,.16,u);
       weight=smoothstep(.0,.148,u+.53*phase*smoothstep(.0,.11,u));
       if(sideward<0.){a.x=1.-a.x;b.x=1.-b.x;}
      }
      vec3 col=mix(texture2D(ocean,vec2(a.x,1.-a.y)).rgb,texture2D(ocean,vec2(b.x,1.-b.y)).rgb,weight);
      col*=vec3(.474,.552,.638)*(1.-.74*d);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
 })
 for(let dir of [0,1,-1]){
   const mat=preferGPU?ink(t.mer.clone(),0xb7c4d1):seaMat(dir)
   if(preferGPU){mat.map.wrapS=mat.map.wrapT=T.MirroredRepeatWrapping;mat.map.needsUpdate=true}
   for(let [v0,v1] of [[0,1],[-3,0],[1,4]]){
      if(dir===0&&v0===0)continue
      grid(coast,mat,1,1,(u,v)=>[dir?dir*13.93:mix(-13.93,13.93,u),1.833+(.5-mix(v0,v1,v))*11.613,dir?mix(-16.291,-2,u):-16.291,u,mix(v0,v1,v)])
   }
 }
 const claret=0x4e1716,iron=0x1c1517,bronze=0x84582d
 const bulb=lit(0xffdd96)
 function surround(g,x,y,z,w,h,c,d=.026){
   for(let s of [-1,1]){box(g,x+s*w/2,y,z,d,h+d,d,c);box(g,x,y+s*h/2,z,w,d,d,c)}
 }
 function arch(g,x,y,z,r,c,d=.033,ratio=1){
   wire(g,Array.from({length:31},(_,i)=>[x+Math.cos(pi*i/30)*r,y+ratio*Math.sin(pi*i/30)*r,z]),d,c,42)
 }
 function lantern(g,x,y,z){
   rod(g,[x,y+.07,z],[x,y+.312,z],.016,bronze)
   orb(g,x,y,z,.075,.107,.075,bulb)
   for(let d of [-1,1])orb(g,x,y+d*.107,z,.06,.023,.063,brass)
   glow(g,x,y,z+.071,1.51,0xff9630,.53,x)
 }
 function drops(g,x,y,z,w,h){
   let c=drawing(512,512,(b)=>{
    for(let i=0;i<435;i++){
     let a=(Math.sin(i*121.44)*.5+.5)*512,v=(i*133.732)%512
     b.fillStyle='rgba(182,218,255,'+(.081+.198*Math.abs(Math.sin(i)))+')';b.fillRect(a,v,.74,1.2+(i%8)*.8)
    }
   });c.wrapS=c.wrapT=T.RepeatWrapping;c.repeat.set(1.8,1.27);rain.push(c)
   return panel(g,x,y,z,w,h,c,[0,0,1,1],0xffffff,true)
 }
 const {dress,flight}=atelier(t,{drawing,mesh,glow,shade,panel,grid,group,drops,label,lit})
 const lobby=sets[0];dress(inner[0],0)
 box(lobby,-2.982,.504,1.807,2.8,1.008,.706,0x174036,.018)
 panel(lobby,-2.981,.515,2.174,2.814,1.017,t.hall,[.215,.666,.515,.817])
 panel(lobby,-1.572,.515,1.835,.722,1.021,t.hall,[.416,.666,.511,.816]).rotation.y=H
 box(lobby,-2.952,1.022,1.844,2.88,.05,.744,brass,.017)
 panel(lobby,-2.952,1.052,1.844,2.888,.763,t.desk,[.109,.823,.325,.952],0x749f8c).rotation.x=-H
 const clockFace=reception({lobby,t,group,box,orb,wire,mesh,mat,lit,drawing,glow,shade,batch,panel,ring})
 const token=group(scene)
 const metal=0xb58037
 ring(token,0,0,0,.043,.006,metal)
 ring(token,0,-.061,0,.024,.005,brass)
 orb(token,0,-.096,0,.034,.043,.023,metal)
 for(let k of [-1,1])orb(token,0,-.1,.022*k,.021,.021,.004,brass)
 rod(token,[0,-.123,0],[0,-.274,0],.0084,metal)
 for(let y of [-.134,-.154,-.236,-.27]){
   orb(token,0,y,0,.013,.006,.013,metal)
   if(y<-.2)box(token,-.013,y,0,.036,.012,.009,brass)
 }
 for(let j=0;j<24;j++){
   let a=j*2.399
   wire(token,[[.018,-.027,0],[.05,-.051,0],[.069+.01*Math.sin(a),-.077,.009*Math.cos(a)],[.109+.017*Math.sin(a),-.14+.013*Math.cos(a),.017*Math.cos(a)],[.144+.017*Math.cos(3*a),-.196+.031*Math.sin(a),.019*Math.sin(a)]],.0053,j%3?0x982743:0x4e0b23)
 }
 for(let x of [.058,.065,.071])orb(token,x,-x-.008,0,.012,.011,.017,metal)
 ring(token,0,-.097,.023,.024,.0028,metal)
 for(let d of [-1,1]){ring(token,d*.021,-.082,.012,.011,.0021,brass)}
 for(let j=0;j<16;j++){
   let a=j*2.399
   wire(token,[[.012,-.018,0],[.03,-.027,.014],[.063,-.069,.004],[.097+.022*Math.sin(a),-.147+.01*Math.cos(a),.012*Math.cos(a)],[.141+.029*Math.cos(3*a),-.222+.023*Math.sin(a),.017*Math.sin(a)]],.0028,j%2?0x621124:0x9d354c)
 }
 batch(token)
 token.traverse(o=>{
   if(!o.isMesh||o.material.color.g<.054)return
   let geo=o.geometry,p=geo.attributes.position,n=geo.attributes.normal,arr=[]
   for(let i=0;i<p.count;i++){
      let a=.051+.135*(1+n.getZ(i))+.33*Math.max(n.getY(i),0)
      let h=(.5+.5*Math.cos(n.getX(i)*11+n.getZ(i)*2.92+61*p.getY(i)))**4
      arr.push(a*.71+1.29*h,a*.348+h*.824,a*.121+h*.347)
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(arr,3))
   o.material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 })
 // Separate curved scan glass, bronze key and its contact shadow.
 let under=shade(lobby,.371,.459,1);under.position.set(-1.833,1.058,1.975)
 const shine=glow(lobby,-1.828,1.094,2.109,.396,0xffb234,.138)

 for(let j=0;j<2;j++)box(lobby,j?.934:-.934,1.521,1.212,.075,3.12,.16,iron)
 arch(lobby,0,2.885,1.234,.928,iron,.056,.472)
 arch(lobby,0,2.884,1.214,.816,brass,.022,.473)
 let salon=group(lobby)
 panel(salon,0,1.51,-1.81,2.78,3.24,t.hall,[.621,.37,.705,.82],0xdda36f)
 for(let d of [-1,1]){
   let x=d*.681
   box(salon,x,1.44,-1.705,.042,2.901,.053,bronze)
   arch(salon,x*.55,1.233,-1.659,.29,black,.038,1.51)
   for(let m=0;m<6;m++)ring(salon,d*(.405+.137*Math.cos(m)),1.58+.304*Math.sin(m),-1.581,.078,.014,black)
   lantern(salon,d*.816,2.209,-1.599)
 }
 label(salon,0,1.839,-1.491,1.04,.251,'H Ô T E L   •   1 9 9 9','#ffe6a1','#421a11')
 const woods=[black,0x692227,0x224334,0x743726,0x7a2827,0x452324,0x4c5144]
 for(let i=1;i<7;i++){
   const g=sets[i];dress(inner[i],i)
   const color=woods[i]
   for(let side of [-1,1]){
     box(g,side*2.911,1.92,-2.274,3.91,3.933,.125,color)
     let a=panel(g,side*2.918,1.976,-2.185,3.881,3.98,t.hallway,side<0?[0,0,.217,1]:[.809,0,1,1],i===4?0xffefea:0x927061)
     box(g,side*1.014,1.536,-2.181,.152,3.17,.286,black)
     box(g,side*.946,1.576,-2.017,.034,3.161,.05,brass)
     for(let y of [.172,.293,2.332,2.393,2.827])box(g,side*1.018,y,-2.159,.198,.037,.338,brass)
     lantern(g,side*1.199,1.912,-2.02)
     if(i!==4)panel(g,side*1.454,1.66,-1.645,1.465,3.445,t.hallway,[.029,.047,.196,.933],0xbba289).rotation.y=-side*H
   }
   if(i===4){
     for(let side of [-1,1]){
       const c=side*3.15
       panel(g,4.79*side,1.506,-1.287,1.951,3.008,t.hallway,[.24,.15,.758,.846],0xffebdb).rotation.y=-side*H
       panel(g,c,.022,-1.29,3.377,1.85,t.hallway,[.458,.608,.56,.769],0xbb8261).rotation.x=-H
       box(g,c,3.015,-1.284,3.5,.113,1.933,0x573421)
       panel(g,c,1.485,-.357,3.653,2.994,t.hallway,[.017,.121,.173,.906],0xe0b489).rotation.y=pi
       for(let dz of [-.399,-2.133]){
         for(let y of [.12,.94,.976,2.848])box(g,c,y,dz,3.64,.038,.069,y===.976?brass:black)
         for(let x of [2.15,3.95]){
           let front=dz< -1?-1:1
           panel(g,x*side,1.171,dz-front*.044,.967,2.34,t.hallway,[.041,.214,.154,.897],0xdbac94)
           for(let t of [-1,1])box(g,x*side+t*.5,1.18,dz-front*.075,.047,2.36,.061,black)
           box(g,side*x,2.35,dz-front*.067,1.04,.056,.062,black)
           box(g,side*x,1.76,dz-front*.091,.263,.129,.036,brass)
           lantern(g,side*(x-.78),1.966,dz-front*.105)
         }
       }
     }
   }
   for(let [z,r,h] of i===4?[]:[[-1.319,1.39,1.26],[-1.741,1.38,1.244],[-2.016,1.283,1.112]]){
     arch(g,0,2.034,z,r,0x331814,.091,h);arch(g,0,2.034,z+.052,r-.067,brass,.019,h);
     for(let d of [-1,1]){rod(g,[d*r,0,z],[d*r,2.051,z],.088,0x30160f);for(let y of [.125,1.74,1.94,2.025])rod(g,[d*r,y,z],[d*r,y+.032,z],.118,brass)}
   }
   for(let d of [-1,1]){for(let n=0;n<6;n++){let a=.6+n*.17;ring(g,d*.998*Math.cos(a),2.144+.762*Math.sin(a),-1.998,.068,.013,bronze)}}
   arch(g,0,2.223,-2.009,.971,brass,.039,.726);
   for(let depth of i===1?[]:[3.274,5.161]){arch(g,0,1.762,-depth,4.52,0x412319,.102,.558);arch(g,0,1.762,-depth+.031,4.496,brass,.019,.544)}
   box(g,0,3.57,-2.243,2.13,1.521,.2,color);surround(g,0,1.416,-2.089,1.927,2.911,brass,.067)
   arch(g,0,2.208,-2.044,.915,brass,.035,.752)
   if(i===1){
     // Inside face of the lift vestibule. Arched grille over a bronze directory.
     let rear=group(g,0,0,-2.463);rear.rotation.y=pi
     panel(rear,0,3.57,0,2.16,1.544,t.cellar,[.278,.661,.353,.806],0xc4b1ad)
     panel(rear,0,3.492,.011,1.901,1.21,t.hall,[.537,.08,.78,.389],0xd7b7a2)
     for(let [y,w,h] of [[2.802,2.38,.117],[2.945,2.214,.044],[3.137,2.178,.023],[3.843,2.13,.024]]){
       box(rear,0,y,.043,w,h,.169,0x341914)
       box(rear,0,y-.027,.136,w,.014,.012,brass)
     }
     for(let d of [-1,1]){
       box(rear,.979*d,1.89,.077,.144,3.753,.162,0x271711)
       box(rear,.952*d,1.928,.183,.013,3.826,.013,brass)
       for(let y of [.143,.224,1.29,2.564,2.677,2.917,3.78])box(rear,.973*d,y,.073,.231,.031,.237,brass)
       lantern(rear,1.166*d,2.457,.157)
     }
     arch(rear,0,2.831,.075,1.209,0x281717,.106,.941)
     for(let r of [1.101,1.171,1.292])arch(rear,0,2.831,.161,r,brass,.013,.941)
     for(let d of [-1,1])for(let j=0;j<6;j++)ring(rear,d*(.268+.145*j),3.534-.012*j*j,.121,.076,.01,bronze)
     box(rear,0,3.015,.14,1.808,.312,.087,black)
     label(rear,0,3.014,.195,1.671,.239,'A S C E N S E U R','#fdcd7b','#321a14')
   }
   box(g,0,0,-1.716,2.916,.018,1.247,claret)
   for(let s of [-1,1])box(g,.899*s,.014,-1.711,.028,.006,1.239,brass)
   let handles=[]
   for(let d of [-1,1]){
     let leaf=group(g,.912*d,0,-2.229),X=-d*.455
     box(leaf,X,1.428,0,.915,2.852,.114,color,.017)
     const src=i===4?t.hallway:t.lock,range=i===4?[.741,.397,.804,.856]:d===1?[.841,.002,.985,.996]:[.006,.014,.163,.985]
     panel(leaf,X,1.433,.061,.887,2.821,src,range,[0,0xffcac9,0x78d1b8,0xfbead1,0xffdbad,0xffaa72,0x94cada][i])
     for(let [y,h]of [[.47,.734],[1.879,1.49]]){
      surround(leaf,X,y,.072,.672,h,bronze,.036);surround(leaf,X,y,.093,.606,h-.083,brass,.01)
     }
     for(let s of [-1,1])box(leaf,X+.405*s,1.428,.061,.009,2.815,.009,bronze)
     // Individually inset panels use the painted joinery and furnishings of this room.
     let enamel=[null,t.cellar,t.garden,t.studio,t.hallway,t.train,t.sea][i]
     let copper=[0,0xc7885b,0x79b6a8,0xc89568,0x92412a,0xc29460,0xc1d7d1][i]
     let inset=[[0],[.262,.681,.373,.826],[.012,.117,.157,.583],[.741,.403,.863,.677],[.728,.463,.795,.791],[.715,.189,.815,.721],[.155,.331,.191,.768]][i]
     panel(leaf,X,1.874,.091,.557,1.363,enamel,inset,0xc1ae99)
     for(let r of [.214,.234]){
       arch(leaf,X,2.204,.111,r,bronze,.007,1.18)
       for(let k of [-1,1])rod(leaf,[X+k*r,1.238,.103],[X+k*r,2.209,.103],.008,bronze)
     }
     let sign=group(leaf,X,1.556,.131)
     box(sign,0,0,0,.503,.225,.034,0x34201b,.013)
     label(sign,0,0,.022,.48,.202,d<0?rooms[i]:['','J A Z Z','J A R D I N','A T E L I E R','N U I T','E X P R E S S','M E R'][i], '#f7d59b', ['','#35201b','#103b36','#642d20','#550e24','#301c23','#173039'][i])
     for(let b of [-1,1]){
        orb(sign,.211*b,0,.029,.009,.009,.004,brass)
        ring(leaf,X+.084*b,1.956,.114,.077,.008,brass)
        ring(leaf,X+.118*b,2.016,.114,.038,.007,bronze)
     }
     wire(leaf,[[X,1.738,.122],[X-.051,1.848,.122],[X,2.129,.122],[X+.051,1.848,.122],[X,1.738,.122]],.006,brass,16)
     if(d===1){
       panel(leaf,-.771,1.04,.095,.277,.185,t.lock)
       orb(leaf,-.77,1.165,.141,.053,.053,.022,bronze)
       rod(leaf,[-.785,1.164,.065],[-.785,1.164,.158],.021,brass)
       orb(leaf,-.785,1.164,.162,.048,.048,.041,brass)
       orb(leaf,-.785,1.164,-.082,.048,.048,.041,brass)
     }
     batch(leaf);handles.push(leaf)
   }
   doors.push(handles)
   for(let d of [-1,1]){
     let hue=[0,0xff9d46,0x68cfdb,0xffbd71,0x40ed99,0xe49551,0xadccff][i]
     glow(g,d*.922,1.559,-2.121,.917,hue,.166)
   }
   label(g,0,3.04,-2.119,1.237,.167,rows[i])
   let a=glow(g,0,1.076,-2.036,2.22,[0,0xff8634,0xffb858,0x639eff,0x11fda5,0x9a67ff,0x688bff][i],.128)
   spills.push(a)
   if(i===6){
     for(let d of [-1,1]){
      let m=ink(t.sea,0xfff8f4,true);m.opacity=.846
      let o=grid(g,m,55,38,(u,v)=>[d*(1.82-(1-.48*Math.sin(v*pi*.94))*1.00*u-.287*Math.sin(v*5.03)),4.10*(1-v)+.02*Math.sin(u*26),-6.11+(.055+.035*v)*Math.sin(u*32+v),.202+.057*u,.137+v*.68])
      let tint=[]
      for(let j=0;j<=38;j++)for(let k=0;k<=55;k++){
         let w=.68+.39*Math.cos(k/55*32+j/38)+.31*(k/55)**8
         tint.push(w*1.57,w*1.46,w*1.44)
      }
      o.geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3));m.vertexColors=true
      gauze.push([o,d,o.geometry.attributes.position.array.slice()])
     }
     for(let j=0;j<2;j++){
       const root=group(g,j?1.572:-1.277,j?2.218:2.43,-11.55),count=130*11
       const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(count*3),3),lum=new T.BufferAttribute(new Float32Array(count),1)
       geo.setAttribute('position',pos);geo.setAttribute('flux',lum)
       const sparks=new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{sc:{value:1}},
        vertexShader:'attribute float flux;varying float c;uniform float sc;void main(){c=flux;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(2.1+6.5*flux)*sc;}',
        fragmentShader:'varying float c;void main(){vec2 u=gl_PointCoord-.5;float r=length(u);gl_FragColor=vec4(vec3(1.,.46+.38*c,.136+.45*c),c*(exp(-8.5*r)+.86*exp(-108.*r*r)));}'})
       let active=sparks
       if(preferGPU){
          let c=new T.BufferAttribute(new Float32Array(count*3),3);geo.setAttribute('color',c)
          active=new T.PointsMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,size:.014})
          active.userData.colors=c;sparks.dispose()
       }
       let cluster=new T.Points(geo,active);cluster.frustumCulled=false;root.add(cluster)
       const flash=glow(root,0,0,0,2,0xff9837,.01)
       fires.push([root,pos,lum,active,flash])
     }
   }
   batch(g)
 }
 const car=group(scene)
 function gate(z){
  let v=group(car,0,0,z)
  let left=group(v,-.96),right=group(v,.96)
  for(let [leaf,d] of [[left,1],[right,-1]]){
   box(leaf,.928*d,1.429,0,.042,2.853,.049,black)
   for(let k=0;k<5;k++){
     let x=(.096+k*.188)*d
     for(let j=0;j<4;j++)for(let side of [-1,1]){
       rod(leaf,[x-.094*side,.673*j,.013*side],[x+.094*side,(j+1)*.673,.013*side],.0135,iron)
     }
     for(let j=0;j<4;j++)orb(leaf,x,.337+.673*j,.018,.021,.023,.013,brass)
   }
   for(let y of [.07,2.712])box(leaf,d*.47,y,0,.97,.065,.073,bronze)
   for(let j=0;j<4;j++)box(leaf,d*(.09+.253*j),1.373,-.006,.014,2.746,.02,bronze)
   batch(leaf)
  }
  return (amount)=>{left.scale.x=right.scale.x=1-.888*amount}
 }
 const back=gate(1.055),front=gate(-1.055)
 for(let d of [-1,1]){
   for(let z of [-.957,.957]){rod(car,[d*.989,.014,z],[d*.989,2.94,z],.055,brass);for(let y of [.11,1.011,2.297,2.651])orb(car,d*.989,y,z,.062,.066,.062,bronze)}
   for(let j=-5;j<=5;j++)rod(car,[d*1.01,.001,j*.182],[d*1.01,2.953,j*.182],.014,bronze)
   for(let y of [.166,.821,.935,2.137,2.343,2.626])box(car,d*1.029,y,0,.061,.042,2.154,brass)
   box(car,d*1.051,.414,0,.059,.814,2.184,leather)
   panel(car,d*1.089,1.76,0,2.23,2.184,t.hall,[.553,.184,.607,.694]).rotation.y=-d*H
   lantern(car,d*.899,2.117,-.548)
 }
 box(car,0,-.047,0,2.2,.092,2.2,black)
 panel(car,0,.004,0,2.2,2.2,t.train,[.37,.829,.927,.988]).rotation.x=-H
 box(car,0,2.897,0,2.21,.11,2.21,black)
 for(let z of [-1,1])arch(car,0,2.324,z,.957,bronze,.043,.437)
 for(let k=-4;k<=4;k++){
   let a=ring(car,.185*k,2.683,-1.002,.09,.018,brass)
 }
 const control=group(car,.624,1.424,-.626);control.rotation.y=-.792
 box(car,.821,1.44,-.764,.334,1.255,.161,0x462b20);box(control,0,0,0,.195,1.294,.037,bronze,.013)
 panel(control,0,0,.021,.184,1.241,t.lock,[.049,.038,.143,.962],0xbd9b84)
 for(let d of [-1,1])box(control,d*.101,0,.022,.008,1.251,.014,brass)
 for(let k=0;k<7;k++){
    let py=.526-.174*k
    ring(control,0,py,.054,.072,.009,metal)
    label(control,0,py,.054,.097,.078,['5','4','3','2','1','0','SS'][k])
 }
 batch(car);batch(lobby)
 const shaft=group(scene)
 for(let k=-1;k<=5;k++){
    const y=4.4*k
    for(let z of [-1.163,1.163]){
      let h=z<0?1.536:k?4.38:1.64,mid=4.4-h/2
      let a=panel(shaft,0,y+mid,z,2.366,h,t.hall,[.845,.076,.954,.604],0xc8ae91)
      if(z<0){
        panel(shaft,0,y+3.647,z+.007,2.351,1.343,t.train,[.441,.304,.71,.661],0xd6a57e)
        let num=['S–S','R–C','I','II','III','IV','V'][k+1]
        label(shaft,0,y+3.637,z+.028,.527,.279,num,'#f8d492','#30201c')
        for(let d of [-1,1]){
           let u=.708*d
           for(let r of [.13,.228,.266])ring(shaft,u,y+3.65,z+.052,r,.011,metal)
           orb(shaft,u,y+3.65,z+.058,.046,.077,.031,bulb)
           glow(shaft,u,y+3.65,z+.092,1.164,0xff9137,.5,u)
        }
      }
      if(z>0)a.rotation.y=pi
      for(let off of [2.868,3.05,3.309,3.976,4.28])box(shaft,0,y+off,z,.02+2.196,.044,.068,bronze)
    }
    for(let d of [-1,1])rod(shaft,[d*1.068,y,-1.137],[d*1.068,y+4.438,-1.137],.045,bronze)
 }
 batch(shaft)
 const dustGeo=new T.BufferGeometry(),parts=[]
 for(let j=0;j<730;j++)parts.push(Math.sin(j*88.2)*3.37,(j*.7142)%3.81,Math.cos(j*.105)*7.892)
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(parts,3))
 const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffd491,size:.011,transparent:true,opacity:.336,blending:T.AdditiveBlending,depthWrite:false}));scene.add(dust)

 scene.background=new T.Color(0x120c10)
 let rt=new (preferGPU?T.RenderTarget:T.WebGLRenderTarget)(10,10,{depthBuffer:true});rt.texture.colorSpace=T.SRGBColorSpace
 const uniformUpdate=preferGPU?tailor(hero.actor):null
 const gpuPost=preferGPU?emulsion(rt,t.knife):null
 const lens=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{iris:{value:0},film:{value:rt.texture},knife:{value:t.knife},px:{value:new T.Vector2(1,1)},time:{value:0},amount:{value:1}},
 vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 uniform sampler2D film,knife;uniform vec2 px;uniform float time,amount,iris;varying vec2 q;
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){
   vec2 u=q-.5;
   vec2 fx=texture2D(knife,q*vec2(1.0,-1.)).rg-.5;
   vec2 p=q+fx*px*(2.21-iris*.96)*amount;
   vec3 base=texture2D(film,p).rgb;
   vec2 st=px*vec2(1.06,.84);
   vec3 p1=texture2D(film,p+st).rgb,p2=texture2D(film,p-st).rgb;
   vec3 p3=texture2D(film,p+vec2(-st.x,st.y)).rgb,p4=texture2D(film,p+vec2(st.x,-st.y)).rgb;
   vec3 edge=abs(lum(p1-p2))<abs(lum(p3-p4))?p1+p2:p3+p4;
   vec3 color=mix(base,.5*edge,.2*amount);
   vec2 normal=normalize(vec2(lum(p1-p2+p3-p4)+.0001,lum(p1-p2-p3+p4)));
   vec2 U=px*vec2(normal.y,-normal.x)*2.24,V=px*normal*1.06;
   vec3 allC=vec3(0.);
   float total=0.;
   for(int j=0;j<4;j++){
      float a=j<2?-1.:1.,b=(j==0||j==2)?1.:-1.;
      vec3 c=texture2D(film,p+a*U+b*V).rgb;
      vec3 d=(j==0?p1:(j==1?p4:(j==2?p3:p2)));
      vec3 mean=(base+c+d)*.33333;
      vec2 r=vec2(lum(c-mean),lum(base-mean));
      float u=1./(1.+dot(r,r)*550.);
      allC+=mean*u*u;total+=u*u;
   }
   color=mix(color,allC/max(total,.00001),(.463-.17*iris)*amount);
   vec2 wh=px*vec2(4.41,2.44);
   vec3 haze=.25*(texture2D(film,p+wh).rgb+texture2D(film,p-wh).rgb+texture2D(film,p+vec2(wh.x,-wh.y)).rgb+texture2D(film,p-vec2(wh.x,-wh.y)).rgb);
   color+=max(vec3(.0),haze-.31)*vec3(.22,.108,.05)*amount;
   if(iris>.5){
     // A longer amber halation outside the small specular streak.
     vec2 ds=px*vec2(10.,6.);
     vec3 warm=(texture2D(film,p+ds).rgb+texture2D(film,p-ds).rgb+texture2D(film,p+vec2(ds.x,-ds.y)).rgb+texture2D(film,p-vec2(ds.x,-ds.y)).rgb)*.25;
     color+=.055*(base-haze)+max(vec3(0.),warm-.28)*vec3(.115,.078,.044);
     color*=vec3(1.023,.999,1.004);
   }
   color*=1.-(.654*dot(u,u))*amount;
   color+=vec3(.001,.003,.0041);
   color=pow(max(vec3(.0),color),vec3(.463));
   float lightness=lum(color);
   // Shoulder compression and split dye response: cool silver toe and warm practicals.
   vec3 dye=mix(vec3(.008,.018,.021),vec3(1.043,1.012,.965),smoothstep(-.57,1.47,lightness));
   vec3 toe=vec3(.006,.014,.021)*max(0.,1.-lightness*2.);
   color=mix(color,(color+toe)*(.913+.172*smoothstep(.073,.632,lightness)),amount);
   color+=(fx.x-fx.y)*vec3(.026,.024,.021)*amount;
   float dust=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*12.)*.093,vec2(.06711,.005838))));
   color=mix(color,color*(1.077-.045*color)-.018,amount);gl_FragColor=vec4(color+amount*((dust-.5)*(.019-.009*iris)+(fx.x-fx.y)*(.039-.013*iris)),1.);
 }`})
 const screen=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),lens);screen.add(quad);quad.frustumCulled=false
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const neutral=new T.MeshStandardMaterial({color:0xc2bcb4,roughness:.29,side:T.DoubleSide})
 // A vertical drawing through the same seven plans. Cull right-hand walls
 // and the front jambs only in section mode, keeping collisions untouched.
 const diagram=group(scene),planes=[],swaps=[],pathInk=lit(0xffda7a,.838)
 let built=false,cutting=false
 pathInk.depthTest=false
 function buildSection(){
   built=true
   const labelInk=0xddae6b,probes=[]
   for(let i=0;i<7;i++){
     let y=levels[i]
     const plan=inner[i]
     plan.traverse(o=>{
       if(!o.isMesh)return
       if(o.material?.vertexColors&&o.geometry.index){
          let geo=o.geometry,idx=geo.index.array,p=geo.attributes.position,index=[]
          for(let q=0;q<idx.length;q+=3){
            let x=0,z=0,h=0
            for(let j=q;j<q+3;j++){x+=p.getX(idx[j]);z+=p.getZ(idx[j]);h+=p.getY(idx[j])}
            x/=3;z/=3;h/=3
            if(x>(i?4.08:2.255)&&h>.18||h>3.622&&x>-.6||i&&z>-2.54&&x>.46&&h>.21)continue
            index.push(idx[q],idx[q+1],idx[q+2])
          }
          let clipped=geo.clone().setIndex(index)
          swaps.push([o,geo,clipped])
       }else if(o.position.z<-10.99)planes.push(o)
     })
     if(i){
       for(let o of sets[i].children)if(o!==plan&&o.isMesh&&o.geometry?.attributes.position?.count>4){
         o.geometry.computeBoundingBox()
         const a=o.geometry.boundingBox
         if(a.max.x>3.5||a.min.x>1.27)planes.push(o)
       }
     }
     let x=5.13,z=i?-2.271:1.312
     box(diagram,0,y-.077,i?-5.448:5.521,9.68,.142,i?6.571:8.67,0x301d14)
     box(diagram,x-.344,y,z+(i?-3.192:4.093),.053,.063,i?6.514:8.821,labelInk)
     let text=label(diagram,3.4,y+1.3,i?-10.56:11.38,3.35,.588,rooms[i]+'   '+rows[i])
     text.rotation.y=1.196
     for(let k=0;k<3;k++){
        let circle=ring(diagram,i?0:-1.7,y+.264,z,.598+k*.249,.012,lit(0x83e2c4,.86-k*.178))
        circle.rotation.x=-H;circle.material.depthTest=false;circle.renderOrder=4
     }
   }
   for(let k=0;k<=1350;k++){
     let f=sample(k/15).cam,q=[f.x,f.y,-f.z]
     if(!probes.length||Math.hypot(...q.map((v,i)=>v-probes.at(-1)[i]))>.066)probes.push(q)
   }
   let trace=wire(diagram,probes,.026,pathInk,1150);trace.renderOrder=10
   batch(diagram)
 }
 function section(on){
   if(on&&!built)buildSection()
   if(cutting!==on){
     for(let [o,solid,clipped] of swaps)o.geometry=on?clipped:solid
     for(let o of planes)o.visible=!on
     cutting=on
   }
   diagram.visible=on
 }

 function render(s,w,h,opts={}){
   if(canvas.width!==w||canvas.height!==h||rt.width!==w){r.setSize(w,h,false);rt.setSize(w,h);lens.uniforms.px.value.set(1/w,1/h)}
   let f=opts.cam||framing(s),sec=!!opts.cut
   section(sec)
   if(sec){cam.position.set(39.1,16.152,9.12);cam.lookAt(0,10.844,-.344);cam.fov=48.9}
   else{
    cam.position.set(f.x,f.y,-f.z);cam.rotation.set(f.tilt,-f.heading,f.roll??.0029*Math.sin(s.t*1.937),'YXZ')
    cam.fov=360/pi*Math.atan(Math.tan(f.fov*rad*.5)/Math.min(2.92,Math.max(1.34,w/h)))
   }
   cam.aspect=w/h;cam.updateProjectionMatrix()
   const tt=s.t
   if(!opts.iris||s.i===0)clockFace(s)
   salon.visible=true
   let pick=s.pick7??rise(tt,5.02,5.656)
   let lift=s.i===0&&!sec,reach=s.reach||0
   token.visible=lift&&(!s.key||pick<1)||!lift&&reach>.04&&s.leaf>0
   under.visible=lift&&pick<.5;under.material.opacity=1-rise(pick,.015,.5);shine.visible=under.visible
   if(lift){
     token.scale.setScalar(1)
     token.rotation.order='XYZ'
     token.position.set(-1.859+.337*pick,1.079+.207*Math.sin(Math.PI*pick)-.079*pick,2.092+.264*pick)
     token.rotation.set(1.571*(1-pick*pick),-.12*pick,-.277+.242*pick+.094*Math.sin(pick*pi))
   }else{
     let d=s.d[s.leaf]||0
     const a=d*1.603,travel=.285+.102*(1-reach)
     token.scale.setScalar(.71)
     token.position.set(.912-.771*Math.cos(a)-travel*Math.sin(a)+.086*(1-reach),s.y+1.035-(1-reach)*.536,-2.229-.771*Math.sin(a)+travel*Math.cos(a))
     token.rotation.set(1.513-.441*(1-reach),-a,1.145*s.rot,'YZX')
   }
   for(let i=0;i<7;i++){
     sets[i].visible=sec||Math.abs(s.y-levels[i])<3.77
     inner[i].visible=sec||i===0&&(f.z<-.33||Math.abs(f.heading)>1.37)||i>0&&(f.z>1.78||s.d[i]>.001||s.free&&f.z>1.1)
     if(i){
       let op=s.d[i]
       doors[i-1][0].rotation.y=op*1.603;doors[i-1][1].rotation.y=-op*1.603
       spills[i-1].scale.setScalar(1.413+2.041*op)
     }
   }
   car.visible=shaft.visible=sec||f.z<1.913||Math.cos(f.heading)<.564;car.position.y=s.y
   dust.visible=!sec;dust.position.set(.037*Math.cos(tt),s.y+.11*Math.sin(.439*tt),.22*Math.sin(tt*.613))
   dust.rotation.y=.014*tt;front(s.gate);back(1-s.back)
   for(let [m,p,a]of lights)m.opacity=p*(1+.055*Math.sin(tt*2.017+a)+.046*Math.sin(tt*4.29+1.818*a))
   // The lens passes through the light spill, so reduce its apparent
   // solid angle continuously before the near plane meets its sprite.
   for(let a of spills)a.material.opacity*=1-rise(f.z,1.58,1.969)
   for(let w of rain)w.offset.set(.009*tt,-.345*tt)
   if(!opts.iris||s.i===6)for(let [o,d,A] of gauze){
      let q=o.geometry.attributes.position
      for(let i=0;i<q.count;i++){
        let a=i*3,f=1-A[a+1]/4.2,n=Math.sin(1.65*tt+d+5.63*f+2.857*A[a])
        q.setX(i,A[a]+d*f*.174*n);q.setZ(i,A[a+2]+.337*f*Math.sin(tt+f*4.81)+.157*f*n)
      }
      q.needsUpdate=true
   }
   if(!opts.iris||s.i===6)for(let i=0;i<fires.length;i++){
     const [o,pos,lum,fire,flash]=fires[i],age=tt-86.158-i*.984
     o.visible=age>-.76&&age<3.145
     if(!o.visible)continue
     const rad=i?.784:.936
     flash.material.opacity=age<0?0:.636*Math.exp(-age*4)
     if(!preferGPU)fire.uniforms.sc.value=w/1280
     for(let n=0;n<130;n++){
        let a=n*2.399964+i*.931,l=Math.sqrt(1-(n/65-1)**2)*(.748+.249*Math.sin(n*3.8))*(n<40?.729:1.03)
        let x=rad*l*Math.cos(a),y=rad*l*Math.sin(a),z=.59*(n/65-1)
        for(let k=0;k<11;k++){
          let j=n*11+k,life=age-k*.022*(1+Math.max(0,age)*.526)
          if(life<0){
             let p=sat(-life/.76)
             pos.setXYZ(j,.146*p*Math.sin(8.3+i),-p*(i?.623:.927)-p*p*.333,.086*p)
             lum.setX(j,n===0?(1-p)*1.16*Math.exp(-k*.183):0)
          }else{
             let d=1.12*(1-Math.exp(-life*2.57)),fall=life*life*.157
             pos.setXYZ(j,x*d+.033*life*life,y*d-fall,z*d)
             lum.setX(j,(1-rise(life,.47+.26*Math.cos(a*1.38),2.612+.486*Math.sin(a*6.7)))*(1+.22*Math.sin(tt*19+n*3))*Math.exp(-k*.247))
          }
        }
     }
     if(preferGPU){
        let c=fire.userData.colors
        for(let j=0;j<lum.count;j++){let v=lum.getX(j);c.setXYZ(j,v,.673*v,.378*v)}
        c.needsUpdate=true
     }
     pos.needsUpdate=lum.needsUpdate=true
   }
   for(let fn of flight)fn(tt,s)
   const hide=!!opts.passage
   coast.visible=hide&&!sec
   hero.actor.visible=hero.key.visible=!hide
   for(const o of hero.shadows)o.visible=!hide
   
   if(hide){
     cam.near=opts.iris?.008:.034;cam.updateProjectionMatrix()
     if(opts.exit){
       // Clip in the destination plane. Replace row three of the
       // projection so opaque walls behind the exit cannot cover it.
       const {x,z,a}=opts.exit
       const normal=vec(Math.sin(a),0,-Math.cos(a))
       let p=new T.Plane().setFromNormalAndCoplanarPoint(normal,vec(x,s.y,-z))
       cam.updateMatrixWorld(true)
       p.applyMatrix4(cam.matrixWorldInverse)
       let cp=new T.Vector4(p.normal.x,p.normal.y,p.normal.z,p.constant)
       let m=cam.projectionMatrix.elements
       let q=new T.Vector4((Math.sign(cp.x)+m[8])/m[0],(Math.sign(cp.y)+m[9])/m[5],-1,(1+m[10])/m[14])
       let det=cp.dot(q)
       if(det>.00001){
         cp.multiplyScalar(2/det)
         m[2]=cp.x;m[6]=cp.y;m[10]=cp.z+1;m[14]=cp.w
         cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
       }
       if(opts.fbo){
         r.setRenderTarget(opts.fbo);r.render(scene,cam);r.setRenderTarget(null)
         return canvas
       }
     }
   }
   lens.uniforms.iris.value=opts.iris?1:0;lens.uniforms.time.value=opts.iris?opts.iris.t:tt;lens.uniforms.amount.value=opts.mode?0:1
   const skip=[]
   if(opts.mode===2)scene.traverseVisible(o=>{
      if(o.isPoints||o.isSprite||o.isMesh&&o.material.transparent&&o.material.depthWrite===false){
         skip.push(o);o.visible=false
      }
   })
   scene.overrideMaterial=opts.mode===2?neutral:null
   r.setRenderTarget(rt);r.render(scene,cam);r.setRenderTarget(null);if(gpuPost)gpuPost.render(r,w,h,tt,opts.mode);else r.render(screen,ortho)
   for(const a of skip)a.visible=true
   return canvas
 }
 function dispose(){
   for(let g of [scene,screen])g.traverse(o=>{if(o.material?.map)o.material.map.dispose();o.material?.dispose();o.geometry?.dispose()})
   for(let [,g1,g2]of swaps){g1.dispose();g2.dispose()}
   for(let m of Object.values(t))m.dispose();gpuPost?.dispose();rt.dispose();return r.dispose()
 }
 return {render,backend,scene,cam,hero,shot,canvas,dispose,r}
}
