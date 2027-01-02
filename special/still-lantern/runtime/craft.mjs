import * as T from './three.webgpu.js'
import {seed} from './field.mjs'
const {PI,cos,sin}=Math,V=T.Vector3,Y=new V(0,1,0),TAU=PI*2
const wood=0x744630,oak=0xa26d43,tar=0x362c29,iron=0x4c4140,brass=0xb47a35,snow=0xc2d6d9,hemp=0xae885e,red=0xac3920
// Join static components with identical lighting into one indexed draw per moving joint.
export class Carve{
 constructor(){this.values={position:[],normal:[],uv:[],pigment:[],finish:[]};this.indices=[]}
 part(g,at,color,k=0,rot){
  if(rot?.isQuaternion)g.applyQuaternion(rot)
  else if(rot){g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2])}
  g.translate(...at)
  const a=this.values,first=a.finish.length,n=g.attributes.position.count
  const tint=[(color>>16)/255,(color>>8&255)/255,(color&255)/255]
  for(let i=0;i<n;i++){a.pigment.push(...tint);a.finish.push(k)}
  for(const name of ['position','normal','uv'])for(const v of g.attributes[name].array)a[name].push(v)
  if(g.index)for(const i of g.index.array)this.indices.push(first+i)
  else for(let i=0;i<n;i++)this.indices.push(first+i)
  g.dispose()
 }
 box(p,size,col,k=1,rot){this.part(new T.BoxGeometry(...size),p,col,k,rot)}
 egg(p,size,col,k=0,rot){this.part(new T.SphereGeometry(1,16,12).scale(...size),p,col,k,rot)}
 rod(a,b,r,col,k=1,r2=r,n=12){
  const u=new V(...a),v=new V(...b),axis=v.clone().sub(u)
  this.part(new T.CylinderGeometry(r2,r,axis.length(),n),u.lerp(v,.5).toArray(),col,k,new T.Quaternion().setFromUnitVectors(Y,axis.normalize()))
 }
 rope(arr,r,col=hemp,k=0,segs=30,n=6){
  this.part(new T.TubeGeometry(new T.CatmullRomCurve3(arr.map(v=>new V(...v))),segs,r,n),[0,0,0],col,k)
 }
 ring(p,r,t,col,k=2,rot=[PI/2,0,0],n=32){this.part(new T.TorusGeometry(r,t,7,n),p,col,k,rot)}
 lathe(p,shape,col,k=2){
  this.part(new T.LatheGeometry(shape.map(v=>new T.Vector2(...v)),48),p,col,k)
 }
 patch(nx,ny,at,col,k){
  const g=new T.PlaneGeometry(1,1,nx,ny)
  for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)g.attributes.position.setXYZ(i+j*(nx+1),...at(i/nx,j/ny))
  g.computeVertexNormals();this.part(g,[0,0,0],col,k)
 }
 // Elliptical sections follow the tangent. Widths, depths and centre lines vary independently.
 sweep(path,color,k=0,sides=12,steps=18,up=[0,0,1]){
  const curve=new T.CatmullRomCurve3(path.map(q=>new V(...q)),false,'catmullrom',.43)
  const axis=new V(...up)
  const rings=Array.from({length:steps+1},(_,i)=>{
   const t=i/steps,u=t*(path.length-1),j=Math.min(path.length-2,Math.floor(u)),f=u-j
   const p=curve.getPoint(t),d=curve.getTangent(t),a=d.clone().cross(axis).normalize(),b=a.clone().cross(d)
   const radius=m=>(path[j][m]??path[j][3])*(1-f)+(path[j+1][m]??path[j+1][3])*f
   return [p,a.multiplyScalar(radius(3)),b.multiplyScalar(radius(4))]
  })
  this.patch(sides,steps,(u,v)=>{
   const [p,a,b]=rings[Math.round(v*steps)]
   return p.clone().addScaledVector(a,cos(u*TAU)).addScaledVector(b,sin(u*TAU)).toArray()
  },color,k)
 }
 bead(p,r,col,k=2){this.part(new T.SphereGeometry(r,8,5),p,col,k)}
 geometry(){
  const g=new T.BufferGeometry()
  for(const [name,array] of Object.entries(this.values))
   g.setAttribute(name,new T.Float32BufferAttribute(array,name==='finish'?1:name==='uv'?2:3))
  g.setIndex(this.indices);return g
 }
 mesh(mat,parent,pos=[0,0,0]){
  const o=new T.Mesh(this.geometry(),mat);parent.add(o);o.position.set(...pos);return o
 }
}
function post(b,x,z,h,r=.123){
 b.rod([x,-.58,z],[x,h,z],r,wood,1,r*.88,19)
 b.egg([x,h,z],[r*.981,.035,r],snow)
 for(let i=0;i<6;i++)b.ring([x,h-.095-i*.032,z],r*.92,.018,i%2?hemp:oak,8,[PI/2,0,0],18)
 b.ring([x,h-.39,z],r,.015,iron)
 b.ring([x,h-.36,z],r*.983,.012,brass)
 for(let j=0;j<8;j++){
  const a=TAU*j/8
  b.bead([x+r*cos(a),h-.389,z+r*sin(a)],.012,brass)
 }
}
// Lay three strands around a sagging centre line, keeping their cross section over the span.
function hawser(b,x,z){
 const p=t=>[x+.057*sin(PI*t),1.548-.307*sin(PI*t),z-2.46*t]
 for(let j=0;j<3;j++){
  const points=Array.from({length:92},(_,i)=>{
   const t=i/91,a=TAU*(j/3+13*t),q=p(t)
   return [q[0]+.013*cos(a),q[1]+.013*sin(a),q[2]]
  })
  b.rope(points,.014,[0xbd9054,0x957045,0x6f5031][j],8,96,5)
 }
}
function dock(b,start,end,width,offset,rand){
 const detail=seed(123)
 for(let s of [-1,1]){
  const x=offset+s*(width*.5-.13)
  b.box([x,.81,(start+end)*.5],[.18,.22,end-start],tar)
  for(let z=end-.26;z>start;z-=2.46){
   post(b,x,z,1.68+rand()*.22)
   b.rod([x,-.05,z],[x,.87,z-.92],.072,tar)
   if(z-2.46>start&&!(s===-1&&z<4&&z>0))hawser(b,x,z)
  }
 }
 for(let i=0,z=start+.153;z<end;z+=.31,i++){
  const x=offset+(rand()-.5)*.07,w=width+rand()*.105,tilt=(rand()-.5)*.011
  const tone=[0x85624b,0x694431,0x74513a,0x694733,0x71523d][i%5]
  b.box([x,.963,z],[w,.113,.299],tar,13,[0,tilt,0])
  b.patch(29,7,(u,v)=>{
   const dx=(u-.5)*w
   return [x+dx,1.031-.013*Math.pow(Math.abs(v*2-1),5)+.002*sin(u*17)+.003*detail(),z+(v-.5)*.289-dx*tilt]
  },tone,13)
  for(const sign of [-1,1]){
   for(const ofs of [-.082,.083]){
    const v=x+sign*w*.347,q=z+ofs-(v-x)*tilt
    b.rod([v,1.031,q],[v,1.035,q],.025,0x251f1f,2,.023,9)
    b.rod([v,1.035,q],[v,1.042,q],.016,0x806659,2,.012,7)
    b.rod([v-.01,1.042,q-.002],[v+.01,1.042,q+.002],.0019,tar,0,.002,4)
   }
   for(let j=0;j<3;j++){
    const q=x+sign*(w*.48-rand()*.24)
    const dz=z+(rand()-.5)*.172,sw=.089+rand()*.175
    b.patch(6,5,(u,v)=>[q+(u-.5)*sw*2+(rand()-.5)*.062,1.034+.036*sin(u*PI)*sin(v*PI)+.01*rand(),dz+(v-.5)*.223+rand()*.046],0xacc1cb,10)
   }
   const at=x+sign*(w*.49),p=z+detail()*.17-.085
   b.patch(7,1,(u,v)=>[at-u*sign*(.19+.29*detail()),1.036,p+sin(u*11)*.002+.009*(1-u)*v],tar,0)
  }
 }
}
export function quay(){
 const b=new Carve(),rand=seed(807)
 dock(b,1.32,9.85,2.63,-.24,rand)
 dock(b,-9,-3.57,2.15,0,rand)
 dock(b,-17.77,-15,2.22,0,rand)
 const x=-1.06,z=2.54
 b.box([x,1.114,z],[.67,.163,.88],tar)
 for(const s of [-1,1]){
  b.box([x+.18*s,1.43,z],[.115,.612,.24],oak)
  b.box([x+.18*s,1.72,z],[.138,.094,.259],iron,2)
  b.rod([x+.18*s,1.19,z+.39],[x+.18*s,1.62,z],.047,wood)
 }
 for(let i=0;i<6;i++)b.ring([.42,1.057+i*.009,3.54],.158+i*.025,.023,hemp,0)
 for(const [x,z,s] of [[-3,-5,1],[3.52,-11,1],[-2.6,-17,.8],[3.34,-25,.76],[-3.16,2.4,.48]]){
  post(b,x,z,2.38*s,.145);post(b,x+.9,z-.44,1.51*s,.113)
  for(let i=0;i<4;i++)b.box([x+.39,1.39*s+i*.044,z-.33*i],[2.85,.119,.3],wood,1,[.08,-.15,-.59+i*.055])
  b.rod([x+.83,-.3,z-.2],[x+1.5,2.2*s,z-.22],.094,tar,1,.06)
  b.rope([[x,2.12*s,z],[x+.5,1.47*s,z],[x+.94,.33*s,z-.44]],.024)
 }
 for(let i=0;i<54;i++){
  const x=(rand()<.5?-1:1)*(2.05+rand()*9),z=rand()*46-37,s=.14+.64*rand()
  const poly=Array.from({length:9},(_,i)=>{
   const a=i*TAU/9,l=s*(.725+.298*sin(i*46+x))
   return new T.Vector2(l*cos(a),l*.67*sin(a))
  })
  for(let j=0;j<2;j++){
   const shape=new T.Shape(poly.map(v=>v.clone().multiplyScalar(j?.931:1)))
   const g=new T.ExtrudeGeometry(shape,{depth:s*(j?.042:.291),bevelThickness:s*.032,bevelSize:.037*s,bevelSegments:2})
   b.part(g,[x,(j?.144:-.15)*s,z],j?snow:0x66a9b6,j?10:3,[-PI/2,.04*sin(x),.126*sin(z)])
  }
 }
 return b.geometry()
}
function winch(){
 const b=new Carve()
 b.rod([-.39,0,0],[.38,0,0],.067,brass,2)
 for(let i=0;i<8;i++)
  b.ring([-.1+.028*i,0,0],.119,.016,hemp,0,[0,PI/2,0])
 for(const x of [-.27,.27]){
  b.ring([x,0,0],.314,.047,oak,1,[0,PI/2,0])
  b.ring([x,0,0],.334,.017,brass,2,[0,PI/2,0])
  b.rod([x-.045,0,0],[x+.045,0,0],.105,iron,2)
  for(let j=0;j<8;j++){
   const t=j*PI/4
   b.rod([x,0,0],[x,.402*cos(t),.402*sin(t)],.025,oak,1,.03)
   b.egg([x+.034,.311*cos(t),.311*sin(t)],[.017,.019,.019],brass,2)
  }
 }
 b.rod([.28,.29,0],[.48,.29,0],.037,brass,2)
 return b
}
function hull(shelter){
 const b=new Carve()
 const W=t=>.83*Math.pow(Math.max(.001,1-t*t),.55)+.055
 for(const side of [-1,1]){
  for(let i=0;i<6;i++)b.patch(52,3,(u,v)=>{
   const t=u*2-1,f=(i+v)/6
   return [t*2.73,f*.846-.23+.41*t**4,side*(W(t)*(.445+f*.57)+.009*sin(PI*v))]
  },[0x312323,tar,0x5b3823,0x633623,0x78412b,0x45271c][i],13)
  for(let j=-11;j<=11;j++){
   const t=j/12
   for(let i=2;i<=5;i++){
    const f=(i+.5)/6
    b.bead([t*2.73,f*.846-.23+.41*t**4,side*(W(t)*(.445+f*.57)+.011)],.011,i===5?brass:iron)
   }
   if(j%4===0)b.rod([t*2.73,.597+.41*t**4,side*W(t)*.89],[t*2.73,.682+.41*t**4,side*W(t)],.027,iron,2)
  }
  const gunwale=Array.from({length:21},(_,i)=>{
   const t=i*.1-1
   return [t*2.73,.634+.41*t**4,side*W(t)]
  })
  b.rope(gunwale,.056,oak,1,51,8)
  b.rope(gunwale.map(([x,y,z])=>[x,y-.055,z*1.011]),.016,0x922b16,6,51)
  b.rope(gunwale.map(([x,y,z])=>[x,y-.39,z*.776]),.018,tar,1,51)
  b.rope(gunwale.map(([x,y,z])=>[x,y+.043,z]),.022,snow,0,51,7)
  b.rope(gunwale.map(([x,y,z])=>[x,y-.14,z*.94]),.014,brass,2,51)
 }
 for(let i=-12;i<=12;i++)b.box([i*.21,.545+.41*(i/13)**4,0],[.203,.064,1.82*W(i/13)],i%3?wood:0x805136,13)
 for(const s of [-1,1]){
  b.rod([s*2.54,.56,0],[s*2.8,1.29,0],.073,tar)
  b.rod([s*1.96,.53,0],[s*1.96,1.23,0],.047,wood)
 }
 b.rod([-2,1.15,.45],[2.4,.31,1.45],.037,oak,1,.044)
 b.egg([2.32,.335,1.445],[.442,.035,.108],oak,1,[0,-.212,-.17])
 for(const x of [-1.73,1.55]){
  b.box([x,.686,0],[.214,.062,1.57*W(x/2.73)],0x724529,13)
  for(let j=0;j<4;j++)b.ring([x<0?-1.96:1.96,1.092-j*.032,0],.052,.012,j%2?hemp:tar,8,[PI/2,0,0],14)
 }
 for(let j=0;j<6;j++){
  const f=j/6
  b.ring([1+.13*f,.577-.0227*f,1.1318+.0296*f],.046,.008,hemp,8,[0,PI/2,-.15],16)
 }
 if(shelter){
  for(let i=0;i<22;i++){
   const x=-1.52+i*.113
   b.patch(3,26,(u,v)=>[x+.119*u,.69+1.22*sin(v*PI),.852*cos(v*PI)],i%2===0?0x49352a:0x372d2a,6)
  }
  for(let x of [-1.52,-1.39,-.76,-.13,.49,.87,.97]){
   b.rope(Array.from({length:13},(_,i)=>[x,.67+1.26*sin(i*PI/12),.861*cos(i*PI/12)]),.038,oak,1)
  }
  for(let j=0;j<5;j++){
   const a=.36+.583*j
   b.rod([-1.542,.69+1.244*sin(a),.872*cos(a)],[.976,.69+1.244*sin(a),.872*cos(a)],.013,hemp,8)
  }
  b.patch(42,8,(u,v)=>{
   const a=1.57+(v-.5)*(.65+.082*sin(u*27)+.144*cos(u*39))
   return [-1.46+2.36*u,.707+1.26*sin(a)+.013*sin(u*17+v*6),.90*cos(a)]
  },snow,10)
  b.rod([1.8,.55,-.4],[1.8,2.4,-.4],.033,oak)
  b.rope([[1.8,2.31,-.41],[1.04,2.04,-.41],[-1.52,1.94,-.41],[-2.46,1.07,0]],.013)
  b.patch(15,4,(u,v)=>[1.8+u*.94,2.37-v*.135-u*.22+.086*sin(u*6+v*.4),-.43+.14*sin(7*u)],red,6)
 }
 return b
}
function angler(b){
 const rand=seed(47),indigo=0x283848,hem=0x374954,umber=0x593221
 const reeds=[0x67442a,0x986339,0xb98548,0x81603b,0x785032,0xca9952]
 // Low seated posture. Folded boots meet the deck, both sleeves terminate at the cane.
 b.sweep([[-.66,.579,.06,.19,.23],[-.565,.737,.045,.322,.318],[-.6,1.028,.04,.253,.277],[-.698,1.311,.088,.266,.292],[-.79,1.503,.083,.178,.21],[-.81,1.53,.089,.11]],indigo,6,24,23)
 for(const s of [-1,1]){
  const z=.062+s*.181
  b.sweep([[-.63,.73,z,.154],[-.947,.83,z+.04*s,.146],[-1.21,.894,z+.08*s,.152],[-1.299,.822,z+.08*s,.126],[-1.392,.679,z+.096*s,.092]],hem,6,17,21)
  b.sweep([[-1.342,.664,z+.092*s,.064],[-1.432,.661,z+.092*s,.092],[-1.555,.627,z+.094*s,.051],[-1.603,.654,z+.096*s,.033],[-1.618,.681,z+.096*s,.001]],0x2e2721,11)
  const hand=s>0?[-1.222,1.12,.333]:[-1.453,1.267,.453]
  b.sweep([[-.704,1.402,z,.14],[-.876,1.27,z+.165*s,.136],[-1.009,1.107,z+.158*s,.13],[-1.084,1.086,z+.125*s,.119],[hand[0]+.096,hand[1]-.011,hand[2]-.03,.101],[...hand,.056]],indigo,6,15,24)
  b.egg(hand,[.081,.068,.058],umber,11)
  for(let i=0;i<4;i++)b.egg([hand[0]-.04+.019*i,hand[1]+.02-.009*i,hand[2]+.039],[.014,.038,.021],0x976346,11,[0,.2,.18])
 }
 b.sweep([[-.855,1.415,.083,.071],[-.899,1.508,.085,.123],[-.897,1.596,.083,.147],[-.88,1.732,.08,.153],[-.86,1.84,.081,.063]],0x724735,11,19,15)
 b.sweep([[-.987,1.646,.089,.042],[-1.04,1.548,.096,.041],[-1.075,1.525,.086,.01]],0x835136,11)
 // Bent straw in three overlapping courses. Each strip narrows and droops independently.
 const surface=(a,t,d=0)=>{
  const r=.138+.346*(1-(1-t)**2)+d
  return [-.792+.21*t+cos(a)*r,1.551-.781*t+.088*sin(3*a+t*2)*t+.086*cos(a+PI)*t,.064+sin(a)*r*1.095]
 }
 b.patch(62,9,(u,v)=>surface(u*TAU,.04+v*.852,-.012),0x533824,9)
 for(let i=0;i<3;i++){
  const start=[.23,.097,0][i],end=[1,.724,.408][i],count=[109,95,72][i]
  for(let j=0;j<count;j++){
   const a=(j+.28*rand())*TAU/count,offset=rand()*.021+i*.028,lean=(rand()-.5)*.194
   const long=.917+rand()*.144,c=reeds[Math.floor(rand()*6)]
   b.patch(2,6,(u,v)=>{
    const t=start+v*(end-start)*long
    const angle=a+lean*v+(u-.5)*(.139-.063*v*v)
    return surface(angle,t,offset+.01*sin(v*PI)+.007*sin(u*PI))
   },c,9)
  }
 }
 for(let j=0;j<48;j++){
  const a=j*TAU/48,t=.34+rand()*.51
  b.rope([surface(a,.074,.07),surface(a+.055,.24,.085),surface(a+.104,t,.047)],.0049,j%5?0xc08848:snow,9,7,4)
 }
 for(let j=0;j<4;j++)b.ring([-.797,1.479+.024*j,.079],.226-.014*j,.04,j%2?0x852818:0x9d341e,6,[1.566,0,.167],29)
 // Short grey beard below the brim.
 for(let j=0;j<39;j++){
  const d=rand()-.5,l=.123+.149*rand()
  b.sweep([[-1.039+Math.abs(d)*.058,1.535,.132+.2*d,.017],[-1.158,1.429,.103+.15*d,.013],[-1.29+rand()*.092,1.494-l,.109+.14*d,.001]],j%4?0xabaca0:0x69767b,9,4,5)
 }
 const brim=(a,r,h=0)=>[-.93+cos(a)*r,1.982-.563*r+.205*r*cos(a)+.028*sin(3*a)*r+h,.087+sin(a)*r]
 b.patch(84,10,(u,v)=>brim(u*TAU,.013+.503*v),0xa47540,9)
 for(let j=0;j<78;j++){
  const a=j*TAU/78
  b.rod(brim(a,.021,.005),brim(a,.518,.006),.0047,j%5?hemp:umber,9,.0062,5)
 }
 for(const r of [.063,.105,.229,.352,.445,.485,.511]){
  b.rope(Array.from({length:50},(_,j)=>brim(j*TAU/49,r,.009)),r>.507?.013:.0053,r>.48?umber:oak,8,56,6)
 }
 // Windward cap of snow leaves a visible woven margin.
 b.patch(65,6,(u,v)=>brim(u*TAU,.018+v*(.261+.06*sin(7*u)+.023*cos(97*u)+.027*sin(127*u)),.017+.008*(1-v)),snow,0)
 b.bead(brim(0,0,.014),.039,0x674423,9)
 b.rope([brim(1.55,.386,-.006),[-.897,1.486,.229],[-1.023,1.45,.096]],.007,tar,8,15,5)
 // Copper-bound bamboo fishing pole, fine line and float.
 const pt=t=>[-.964-3.993*t, .95+2.728*t-1.535*t*t, .226+1.225*t]
 for(let j=0;j<15;j++){
  const t=j/15,r=.024-.017*t
  b.rod(pt(t),pt(t+1/15),r,0xab7132,1,r-.0011)
  b.rod(pt(t),pt(t+.005),r+.004,j<7?0x603422:0xb3894c,8,r+.005)
 }
 const tip=pt(1)
 b.rope([tip,[-4.919,1.43,1.46],[-4.792,.02,1.45]],.0025,0xbececb,0,12,4)
 b.rod([-4.797,.015,1.45],[-4.815,.241,1.45],.015,red,6,.005)
}
function mast(){
 const b=new Carve()
 b.rod([0,0,0],[0,0,-6.52],.27,oak,1,.143,24)
 for(let i=0;i<10;i++){
  const a=TAU*i/10
  b.rod([.26*cos(a),.26*sin(a),-.3],[.136*cos(a),.136*sin(a),-6.46],.018,wood)
 }
 for(let z of [-.21,-1.22,-3.76,-5.67,-6.13]){
  for(let i=0;i<5;i++)b.ring([0,0,z-.03*i],.277+z*.019,.018,i===0?brass:hemp,i===0?2:0,[0,0,0])
 }
 b.rod([-.87,0,-5.53],[.87,0,-5.53],.053,wood)
 for(let s of [-1,1]){
  b.rope([[s*.82,0,-5.53],[s*.68,-.23,-4.29],[s*.26,0,-1.23]],.018)
  b.patch(22,4,(u,v)=>[s*(.8+v*.13+.1*sin(u*8)),.04-.35*u+.048*sin(u*14+v),-5.54+1.32*u],red,6)
 }
 return b
}
function block(){
 const b=new Carve(),rand=seed(7)
 const pts=[[-1.37,-.57],[-1.18,-1.12],[-.78,-1.22],[-.41,-1.56],[.44,-1.63],[.93,-1.3],[1.26,-.62],[1.22,-.28],[1.45,.47],[.74,1.41],[.32,1.46],[-.07,1.33],[-.71,1.65],[-.99,1.29],[-1.28,1.21],[-1.55,.54],[-1.42,.18],[-1.48,-.39]]
 const h=new T.Shape(pts.map(p=>new T.Vector2(...p)))
 b.part(new T.ExtrudeGeometry(h,{depth:.469,bevelThickness:.095,bevelSize:.084,bevelSegments:3}),[0,-.599,0],0x5599ad,3,[-PI/2,0,0])
 b.part(new T.ExtrudeGeometry(h,{depth:.035,bevelThickness:.019,bevelSize:.027,bevelSegments:2}),[0,-.054,0],snow,10,[-PI/2,0,0])
 for(let i=0;i<pts.length;i++){
  const [x,y]=pts[i],next=pts[(i+1)%pts.length]
  for(let j=0;j<4;j++){
   const u=rand(),X=(x*(1-u)+u*next[0])*1.04,Z=-(y*(1-u)+u*next[1])*1.036
   b.rod([X,-.32,Z],[X+.023,-.56-rand()*.77,Z+.027],.046+.055*rand(),0x80c6d6,3,.003,7)
  }
  if(i%2)continue
  const len=.32+rand()*.4
  const at=t=>[x*(1-len*t)+.07*sin(15*t+i),.0015,-y*(1-len*t)+.042*sin(t*23+i)]
  b.patch(14,1,(u,v)=>{
   const [a,h,z]=at(u)
   return [a+.025*y*v*(1-u),h,z+.023*x*v*(1-u)]
  },0x4588ab,3)
  for(let j=0;j<5;j++){
   const [a,h,z]=at((j+1)/7)
   b.rod([a,h,z],[a+(rand()-.58)*.33,h,z+(rand()-.59)*.34],.005,0x649ebb,3,.0001,4)
  }
 }
 return b
}
export function lantern(b,origin,kind=4){
 const [x,y,z]=origin,patina=0x473324,bronze=0xbe8745,gilt=0xe8b765,black=0x251d1a
 const at=(a,r,h)=>[x+r*cos(a),y+h,z+r*sin(a)]
 const band=(h,r,t,col=bronze)=>b.ring([x,y+h,z],r,t,col,2,[PI/2,0,0],48)
 // Spun brass oil reservoir, crimped skirt and fluted ventilator.
 b.lathe(origin,[[0,-.197],[.096,-.197],[.103,-.19],[.129,-.19],[.138,-.181],[.138,-.17],[.132,-.165],[.125,-.159],[.125,-.141],[.133,-.134],[.127,-.126],[.104,-.118],[.098,-.099],[.067,-.096],[.058,-.083],[0,-.083]],patina)
 b.lathe(origin,[[.073,-.113],[.087,-.098],[.102,-.078],[.108,-.046],[.109,-.015],[.106,.013],[.099,.047],[.09,.074],[.089,.101],[.076,.111]],0x573318,kind)
 b.lathe(origin,[[0,.089],[.09,.089],[.099,.096],[.111,.101],[.115,.114],[.146,.119],[.15,.125],[.148,.131],[.129,.132],[.101,.145],[.08,.169],[.069,.189],[.083,.195],[.08,.203],[.063,.207],[.061,.234],[.07,.237],[.069,.244],[.035,.254],[0,.259]],patina)
 for(const [h,r,t,col] of [[-.19,.124,.004],[-.179,.138,.003,gilt],[-.166,.133,.002],[-.146,.126,.002],[-.133,.132,.004],[-.122,.116,.003,black],[-.104,.105,.005],[.093,.098,.004],[.103,.115,.002,gilt],[.118,.145,.003,black],[.129,.15,.004],[.148,.097,.003,gilt],[.193,.078,.003],[.201,.078,.002,gilt],[.239,.069,.003]])band(h,r,t,col)
 for(let i=0;i<32;i++){
  const a=i*TAU/32
  b.rod(at(a,.127,-.161),at(a+.09,.127,-.149),.0029,i%4?bronze:gilt,2,.0024,6)
  if(i%2===0)b.rod(at(a,.061,.21),at(a,.06,.231),.007,black,0,.007,6)
  const line=[at(a,.126,.133),at(a,.104,.147),at(a,.084,.162),at(a,.07,.188)]
  b.rope(line,i%4===0?.0036:.0016,i%4===0?gilt:bronze,2,7,5)
 }
 // A repeated cloud-scroll guard around the chimney leaves the centre of each panel clear.
 for(let i=0;i<8;i++){
  const a=(i+.5)*PI/4
  const rails=[at(a,.123,-.138),at(a,.119,-.09),at(a,.126,-.007),at(a,.118,.073),at(a,.131,.123)]
  b.rope(rails,.0077,patina,2,15,8)
  b.rope(rails.map(([u,v,w])=>[u+.007*cos(a),v,w+.007*sin(a)]),.0016,gilt,2,13,4)
  for(const s of [-1,1]){
   const h=s===1?.101:-.116
   b.rod(at(a,.124,h-.014),at(a,.124,h+.014),.011,bronze,2,.011,10)
   b.bead(at(a,.136,h),.006,gilt)
   const curve=[[.0,.012],[.03,.034],[.10,.056],[.18,.067],[.267,.065],[.293,.053],[.25,.047],[.21,.052]]
   b.rope(curve.map(([d,v])=>at(a+d,.125,s*v)),.00275,bronze,2,15,5)
   b.rope([at(a,.125,s*.017),at(a-.103,.124,s*.054),at(a-.26,.121,s*.074),at(a-PI/8,.118,s*.092)],.0022,bronze,2,9,4)
  }
  b.rod(at(a,.126,-.023),at(a,.126,.021),.009,black,2,.009,8)
  b.bead(at(a,.136,0),.0072,gilt)
 }
 b.ring([x,y+.274,z],.024,.0058,bronze,2,[0,0,0])
 const bail=[[x-.141,y+.111,z],[x-.17,y+.217,z],[x-.131,y+.342,z],[x-.049,y+.398,z],[x+.055,y+.402,z],[x+.137,y+.337,z],[x+.17,y+.217,z],[x+.141,y+.111,z]]
 b.rope(bail,.009,patina,2,54,9)
 for(let s of [-1,1]){
  b.rod([x+s*.114,y+.115,z],[x+s*.153,y+.115,z],.019,bronze,2)
  b.bead([x+s*.154,y+.115,z],.012,gilt)
 }
 if(kind!==4)return
 const r=seed(132)
 const handle=new T.CatmullRomCurve3(bail.map(a=>new V(...a)))
 for(let j=0;j<21;j++){
  const t=.175+j*.009
  b.rod(handle.getPoint(t).toArray(),handle.getPoint(t+.0086).toArray(),.0119,j%6?0x843926:gilt,8,.011,9)
 }
 // Knotted silk lanyard and jade bead on the near hinge.
 const silk=0xbd3520
 b.rope([[-.146,.123,.007],[-.166,.098,.027],[-.165,.052,.05],[-.166,.016,.044]],.0048,silk,8,15,6)
 for(let s of [-1,1])b.rope([[-.167,.066,.046],[-.167+.014*s,.05,.046],[-.167,.033,.042],[-.167-.012*s,.018,.046],[-.167,.005,.046]],.0045,silk,8,14,5)
 b.egg([-.167,-.005,.046],[.015,.016,.015],0x49aa95,3)
 b.rod([-.167,-.014,.046],[-.166,-.043,.048],.009,gilt,2,.013)
 for(let j=0;j<26;j++){
  const d=r()-.5
  b.rope([[-.166+.019*d,-.037,.047],[-.172+.031*d,-.078,.049],[-.182+.042*d,-.139+r()*.031,.046+r()*.019]],.0029,j%3?silk:0xfe6a31,6,5,4)
 }
}
function gauntlet(b){
 const shade=0x382926,hide=0x63402b,russet=0x855038,thread=0xcf9667
 const points=[[.006,.39,-.006,.016],[.072,.384,0,.067,.063],[.122,.37,.003,.084,.081],[.188,.346,.016,.085,.077],[.249,.327,.04,.103,.088],[.32,.297,.082,.113,.109],[.55,.225,.245,.162,.162]]
 b.sweep(points,shade,11,26,24)
 // Bent fingers tuck behind the bail. Stitches follow the outer knuckles.
 for(let i=0;i<4;i++){
  const x=-.038+.044*i,y=.411-.005*i-.003*i*i
  const p=[[x+.052,y-.038,-.04,.025],[x+.03,y+.038,-.031,.028],[x+.012,y+.052,.006,.029],[x,y+.026,.035,.027],[x-.002,y-.007,.039,.023],[x+.002,y-.031,.017,.019],[x+.003,y-.036,-.006,.003]]
  b.sweep(p,i%2?hide:0x573528,11,12,19,[1,0,0])
  b.rope([[x+.021,y+.076,.004],[x+.01,y+.052,.049],[x+.008,y+.012,.062],[x+.008,y-.006,.058]],.0015,russet,11,9,4)
  b.rope([[x-.02,y+.004,.047],[x,y+.002,.062],[x+.02,y+.004,.048]],.0014,shade,11,6,4)
 }
 b.sweep([[.208,.322,.039,.038],[.151,.343,.062,.046],[.099,.365,.068,.042],[.056,.37,.065,.037],[.028,.389,.064,.026],[.023,.399,.049,.006]],hide,11,15,23)
 b.rope([[.188,.318,.08],[.131,.343,.105],[.073,.36,.104],[.029,.38,.087]],.0026,russet,11,14)
 for(let i=0;i<12;i++){
  const a=.043+i*.011
  b.rod([a,.397-a*.38,.106-.7*(a-.105)**2],[a+.006,.395-a*.38,.106-.7*(a-.105)**2],.0015,thread,6,.0014,5)
 }
 const wrist=t=>[.216+t*.235,.34-.09*t,.032+.133*t]
 b.rod(wrist(0),wrist(1.95),.114,0x20303c,6,.171,36)
 for(const [a,c,r,h] of [[0,shade,.119,.067],[.062,thread,.12,.015],[.08,0x74281d,.12,.079],[.157,thread,.122,.014],[.17,hide,.122,.12],[.29,shade,.127,.036],[.32,0x27323d,.133,.32],[.62,0x172937,.143,.032]]){
  b.rod(wrist(a),wrist(a+h),r,c,11,r+h*.03,30)
 }
 for(let i=0;i<5;i++)b.rod(wrist(.356+.044*i),wrist(.38+.044*i),.136+.0015*i,0x374350,6,.137+.0015*i,26)
}
export function makeCraft(scene,mat,dockGeometry,studio){
 scene.add(new T.Mesh(dockGeometry||quay(),mat))
 const wind=winch().mesh(mat,scene,[-1.06,1.57,2.54])
 const ferry=hull(true).mesh(mat,scene)
 const tree=mast().mesh(mat,scene,[0,1.03,-9])
 const ice=block().mesh(mat,scene,[0,4.46,-19.62])
 const boat=hull(false)
 angler(boat)
 // Willow creel with split bamboo ribs, rope handle and a second coil of line.
 const ox=.38,oz=.19
 boat.lathe([ox,.576,oz],[[.164,0],[.201,.069],[.224,.189],[.181,.316],[.114,.345],[.112,.415],[.087,.412],[.095,.289]],0x76512d,9)
 for(let j=0;j<24;j++){
  const a=j*TAU/24
  const p=(r,h)=>[ox+r*cos(a),.576+h,oz+r*sin(a)]
  boat.rope([p(.168,0),p(.227,.173),p(.189,.302),p(.12,.356),p(.12,.414)],.0067,hemp,8,11,5)
 }
 for(let i=0;i<13;i++){
  const h=i*.024
  boat.ring([ox,.595+h,oz],.227-.049*((h-.145)/.153)**2,.0086,i%4?oak:tar,8)
 }
 boat.ring([ox,.983,oz],.12,.016,hemp,8)
 boat.rope([[ox-.193,.87,oz],[ox-.19,1.071,oz+.017],[ox,1.134,oz+.045],[ox+.196,1.058,oz+.016],[ox+.197,.87,oz]],.012,oak,8)
 for(let j=0;j<6;j++)boat.ring([.885,.604+j*.014,.153],.148+j*.018,.017,hemp,8)
 for(let j=0;j<3;j++)boat.rod([1.21,.58+j*.13,0],[1.21,.69+j*.13,0],.072,j%2?wood:iron,2,.06)
 for(let j=0;j<9;j++)boat.ring([1.21,2.348+j*.02,0],.053,.011,j%3?hemp:tar,8)
 boat.rope([[1.21,2.381,0],[1.54,1.456,-.157],[1.956,1.2,0]],.012,hemp,8)

 boat.rod([1.21,.58,0],[1.21,2.56,0],.041,tar)
 boat.rod([1.21,2.43,0],[1.79,2.43,0],.03,wood)
 boat.rod([1.21,2.14,0],[1.57,2.43,0],.022,wood)
 lantern(boat,[1.634,2.014,0],5)
 const skiff=boat.mesh(mat,scene,[-.61,0,-24.45])
 let hand
 if(studio){hand=new T.Mesh(studio.lamp,mat);scene.add(hand)}
 else{
  const lamp=new Carve()
  lantern(lamp,[0,0,0]);gauntlet(lamp)
  hand=lamp.mesh(mat,scene)
 }
 hand.name='提梁风灯';skiff.name='江心孤舟';wind.name='黄铜绞盘';ferry.name='乌篷渡船';ice.name='浮冰';tree.name='断桅'
 const line=new T.Mesh(new T.CylinderGeometry(.019,.019,1,8),new T.MeshBasicMaterial({color:0x947150}))
 scene.add(line)
 const old=new V(-1.07,1.59,2.54),end=new V()
 return {wind,ferry,tree,ice,skiff,hand,rig(){
  end.set(-2.38,.91,.23).applyQuaternion(ferry.quaternion).add(ferry.position)
  line.position.copy(old).lerp(end,.5);line.scale.y=old.distanceTo(end)
  line.quaternion.setFromUnitVectors(Y,end.sub(old).normalize())
 }}
}
