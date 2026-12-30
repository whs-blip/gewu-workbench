import * as T from 'three'
import {randomSource} from '../../../labs/recoil-risk/sim.js'
import {surface,face,daylight,light,velvet,drawText as type,shade,grain} from './studio.js'
// Project the same inspection assembly as an inked field drawing. Hidden lines are
// resolved per texel, with close-spaced hatching in the shadowed areas.
function etching(kit){
 const w=1632,h=908,D=new Float32Array(w*h).fill(-10),L=new Float32Array(w*h)
 const {c,map}=surface(w,h),rand=randomSource(26)
 const {create}=kit,g=new T.Group()
 for(let part of ['body','slide','cell'])create(part,g)
 for(let i=0;i<3;i++)create('resonator'+i,g,0,0,[-.426,-.51,-.59][i])
 g.updateMatrixWorld()
 g.traverse(m=>{
  if(!m.isMesh||m.name==='glass')return
  let geo=m.geometry,idx=geo.index,P=geo.attributes.position,v=new T.Vector3()
  const pt=i=>{
    v.fromBufferAttribute(P,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld)
    return [1370+1611*v.z+650*v.x,303-1510*v.y+495*v.x+111*v.z,-v.x+.31*v.y+.39*v.z]
  }
  for(let k=0;k<(idx?idx.count:P.count);k+=3){
    let [x,y,z]=pt(k),[a,b,d]=pt(k+1),[A,B,C]=pt(k+2)
    let lo=Math.max(0,Math.floor(Math.min(x,a,A))),hi=Math.min(w-1,Math.ceil(Math.max(x,a,A)))
    let bottom=Math.min(h-1,Math.ceil(Math.max(y,b,B)))
    a-=x;b-=y;A-=x;B-=y;d-=z;C-=z
    let det=a*B-A*b;if(Math.abs(det)<.00001)continue
    let nx=(d*B-C*b)/det*1410,ny=(C*a-d*A)/det*1410
    let lam=(.39+ny*.7+.23*nx)/Math.hypot(nx,ny,1)
    for(let j=Math.max(0,Math.floor(Math.min(y,y+b,y+B)));j<=bottom;j++)for(let i=lo;i<=hi;i++){
      let u=((i-x)*B-(j-y)*A)/det,s=((j-y)*a-(i-x)*b)/det
      if(u<0||s<0||s+u>1)continue
      let f=j*w+i,q=z+u*d+s*C
      if(D[f]<q){D[f]=q;L[f]=lam}
    }
  }
 })
 let data=c.createImageData(w,h)
 for(let i=0;i<D.length;i++){
   let x=i%w,y=Math.floor(i/w),edge=false
   for(let j of [-2,-2*w,2,2*w])if(Math.abs(D[i+j]-D[i])>.005||Math.abs(L[i+j]-L[i])>.32){edge=true;break}
   if(D[i]<-1&&!edge)continue
   let a=L[i],hatch=(x+y)%9<2&&a<.38||(x-y+w)%10===0&&a<.09
   data.data.set([45,49,39,edge?228:hatch?174:Math.max(0,(.61-a)*86)+rand()*24],4*i)
 }
 c.putImageData(data,0,0);map.dispose();return c.canvas
}
const ink='#292820',ver='#962e1a',brown='#715030',cyan='#20544e',w=1440,h=1640
function line(c,x,y,a,b,t=2,col=brown){
 c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=t;c.strokeStyle=col;c.stroke()
}
function paper(c,right){
 const r=randomSource(2221+(right?17:0))
 c.fillStyle=right?'#ebdcb9':'#e7d8b4';c.fillRect(0,0,w,h)
 for(let i=0;i<300;i++)shade(c,r()*w,r()*h,r()*180+25,r()*157+2,.038,i%3?'120,81,33':'255,248,201')
 for(let i=0;i<6000;i++){
   let x=r()*w,y=r()*h
   line(c,x,y,x+r()*25-8,y+r()*9-4,r()*2,'#80572b18')
 }
 for(let k of [0,w]){let g=c.createLinearGradient(k,0,k?0:w,0);g.addColorStop(0,'#76401d80');g.addColorStop(.025,'#723b1522');g.addColorStop(.132,'#8f431000');c.fillStyle=g;c.fillRect(0,0,w,h)}
 c.strokeStyle='#814921';c.lineWidth=2;c.strokeRect(48,48,w-96,h-96)
 c.lineWidth=4;c.strokeRect(57,57,w-114,h-114)
 c.fillStyle='#88431f34';c.fillRect(59,813,w-118,2)
 c.fillStyle='#ffffed4c';c.fillRect(59,816,w-118,2)
 grain(c,w,h,12)
 for(let x of [74,w-74])for(let y of [74,h-74]){
   c.save();c.translate(x,y);c.scale(x===74?1:-1,y===74?1:-1)
   c.lineWidth=4;c.beginPath();c.moveTo(59,1);c.lineTo(1,1);c.lineTo(1,37);c.lineTo(27,37);c.lineTo(27,14);c.lineTo(15,14);c.lineTo(15,23);c.moveTo(1,37);c.lineTo(1,59);c.stroke();c.restore()
 }
 type(c,right?'子 夜 水 闸    /    调  校  表':'格 物 工 坊    /    水 工 志',132,122,32,brown)
 type(c,right?'乙 卷　•　〇 二':'甲 卷　•　〇 一',1304,122,31,brown,'right')
 line(c,130,165,1304,165,2)
}
function stamp(c,x,y,t){
 c.save();c.translate(x,y);c.rotate(-.075);c.strokeStyle=ver;c.lineWidth=6
 c.strokeRect(-76,-76,152,152);c.lineWidth=2;c.strokeRect(-68,-68,136,136)
 for(let i=0;i<4;i++)type(c,t[i],i%2?32:-32,i<2?-33:30,59,ver,'center')
 c.restore()
}
function instructions(c,kit){
 paper(c,false)
 type(c,'守闸卷',126,286,128,ink)
 type(c,'子夜水闸考据与守夜手记',570,314,44,brown)
 stamp(c,1224,281,'觀水有術')
 type(c,'看水要看闸前，也要看闸后。闸下水急，消力池要接住这股劲。',130,437,40,ink)
 const img=etching(kit)
 for(let i=0;i<12;i++)line(c,152,505+40*i,1290,505+40*i,1,'#4d686029')
 for(let i=0;i<29;i++)line(c,156+i*40,505,156+i*40,945,1,'#4d686029')
 c.drawImage(img,226,550,1001,541)
 for(let [text,x,y,a,b,d] of [['谐振环',141,551,496,591,1],['回弹滑套',622,520,836,600,1],['水压表',1093,556,961,589,-1],['充能液柱',421,906,877,645,1],['倍率窗',1114,925,1121,728,-1]]){
   type(c,text,x,y,37,cyan);let end=x+text.length*37
   line(c,x,y+30,end,y+30,3,cyan);line(c,d<0?x:end,y+30,a,b,3,cyan)
   c.fillStyle=ver;c.beginPath();c.arc(a,b,6,0,7);c.fill()
 }
 type(c,'图  壹    /    观澜声波稳控仪',147,1005,34,brown)
 line(c,130,1069,1304,1069,3)
 const rows=[['起 闸','空格、F 或 J 拉闸。拖动画面或用方向键转头。'],['稳 控','瞄金核得双分。到 ×2 按 B 存分，过载电量留着。'],['换 挡','1 定流　 2 投锚　 3 或 G 抛导流标　 T 满电缓流'],['行 走','W A S D 漫步　 Q E 转头　 L 锁定　 Esc 解锁']]
 rows.forEach(([k,v],i)=>{
   let y=1143+89*i
   type(c,k,132,y,43,ver)
   type(c,v,312,y,39,ink)
 })
 line(c,130,1470,1304,1470,2)
 type(c,'C 字幕　 H 隐屏　 P 暂停　 Shift P 留影',130,1524,35,brown)
 type(c,'查阅考据  ↗',1305,1524,39,ver,'right')
}
function register(c){
 paper(c,true)
 type(c,'调光与听水',128,271,86,ink)
 type(c,'合  卷   Tab',1307,279,42,ver,'right')
 line(c,130,361,1302,361,3)
 for(let i=0;i<2;i++){
   let x=139+i*602
   type(c,i?'贰   声场':'壹   光学',x,441,55,ver)
   type(c,'十 格 调 校',x+526,448,31,brown,'right')
 }
 line(c,723,427,723,1287,2,'#79573584')
 line(c,130,1336,1305,1336,3)
 type(c,'画质',129,1420,39,brown)
 type(c,'转动铜钮，或在刻度上拖动。归零即关。',129,1524,35,brown)
 type(c,'静止档可减轻晃动',1299,1524,35,cyan,'right')
}
export function folio(wld,handler){
 const {kit,renderer}=wld,scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,65)
 cam.position.z=21;scene.environment=wld.scene.environment;scene.environmentIntensity=.56
 daylight(scene,[-5.5,5.42,7.37],0xffedca,1.56)
 light(scene,-5.77,4.64,4.57,0xffce85,16,19)
 scene.add(new T.HemisphereLight(0xd1e5fa,0x97714a,.52))
 const {map}=surface(2600,1680,(c,W,H)=>{
   velvet(c,W,H)
   for(let i=0;i<12;i++)shade(c,1316,884,1400,832,.22)
 })
 face(scene,18,11.6,0,0,-.52,map)
 let left=surface(w,h,c=>instructions(c,kit)),base=surface(w,h,register),right=surface(w,h)
 const covers=surface(720,812,(c,W,H)=>{
   c.fillStyle='#493220';c.fillRect(0,0,W,H);grain(c,W,H,41)
   c.strokeStyle='#b68652';c.lineWidth=3;c.strokeRect(11,11,W-22,H-22);c.setLineDash([5,6]);c.strokeRect(17,17,W-34,H-34)
 })
 const pW=6.89,pH=7.83,center=3.505
 const stud=(x,y,z,s=1)=>kit.create('stud',scene,x,y,z).scale.setScalar(s)
 for(let side of [-1,1]){
   let x=side*center
   face(scene,7.71,8.42,x,0,-.361,covers.map)
   for(let i=0;i<10;i++){
     let obj=face(scene,6.97+.021*Math.sin(i*3),pH+.26-.02*i,x+side*(.12-.014*i),-.035,-.33+i*.026,null)
     obj.material.color.setHex(i%2?0x93613d:0xc1a271)
   }
   const page=new T.Mesh(new T.PlaneGeometry(pW,pH,82,28),new T.MeshStandardMaterial({map:side===1?right.map:left.map,roughness:.91}))
   const a=page.geometry.attributes.position
   for(let j=0;j<a.count;j++){
     let x=a.getX(j),y=a.getY(j),d=pW*.5+side*x
     let z=.258*Math.sin(.47*d+.04*y)*Math.exp(-d*.5)+.166*Math.exp(-((d-.53)**2)*1.63)-.072*Math.exp(-d*3)+.115*Math.exp(-((d-7)**2)*2-.18*(y+3.9)**2)
     a.setXYZ(j,x,y+.018*Math.sin(1.02*x+side),z)
   }
   page.geometry.computeVertexNormals();page.position.x=x;page.castShadow=true;page.receiveShadow=true;scene.add(page)
   for(let j=0;j<7;j++){
     let y=3.51-j*1.17
     let arc=new T.CatmullRomCurve3([new T.Vector3(-.247,y-.051,.12),new T.Vector3(-.144,y,.36),new T.Vector3(.112,y+.021,.361),new T.Vector3(.249,y+.04,.12)])
     if(side===1){let hook=new T.Mesh(new T.TubeGeometry(arc,24,.031,10,false),kit.mats.gold.clone());hook.material.vertexColors=false;scene.add(hook);hook.castShadow=true}
     stud(.255*side,y+.039*side,.169,1.23)
   }
   for(let y of [-3.97,3.97]){let cl=kit.create('clasp',scene,7.094*side,y,.067);cl.rotation.z=.73*Math.sign(y)*side}
 }
 let curve=new T.CatmullRomCurve3([[.46,3.96,-.1],[.614,3.43,.292],[.49,2.31,.26],[.61,.11,.24],[.594,-2.42,.21],[.71,-3.61,.19],[.51,-4.43,.095]].map(([x,y,z])=>new T.Vector3(-x,y,z)))
 let cord=new T.Mesh(new T.TubeGeometry(curve,94,.031,12,false),new T.MeshStandardMaterial({color:0x862312,roughness:.86}));cord.castShadow=true;scene.add(cord)
 kit.create('clasp',scene,-.53,-4.206,.098).scale.setScalar(.63)
 let knobs=[],zones=[]
 const X=x=>center+(x/w-.5)*pW,Y=y=>(.5-y/h)*pH
 const all=()=>Array.from(document.querySelectorAll('#lens input,#mix input'))
 for(let i=0;i<12;i++){
   let x=143+602*Math.floor(i/6),y=529+137*(i%6)
   let knob=kit.create('dial',scene,X(x+85),Y(y+37),i<6?.23:.095)
   knob.scale.setScalar(.63);knob.traverse(o=>o.castShadow=true);knobs.push(knob)
   zones.push([x,y-23,x+548,y+99,i])
 }
 let prev
 function refresh(){
   const inputs=all(),c=right.c
   const status=[...inputs.map(e=>e.value),document.getElementById('tier').value,document.getElementById('still').textContent,document.getElementById('cc').textContent]
   if(prev===status.join())return
   prev=status.join()
   c.drawImage(base.c.canvas,0,0)
   inputs.forEach((el,i)=>{
     let name=el.previousElementSibling.textContent,[x,Y0]=zones[i],y=Y0+23
     const v=el.value/100
     knobs[i].rotation.z=(.5-v)*4.67
     shade(c,x+94,y+51,83,79,.58)
     for(let n=0;n<=10;n++){let a=.75+n*.475;line(c,x+85-57*Math.sin(a),y+37+57*Math.cos(a),x+85-68*Math.sin(a),y+37+68*Math.cos(a),4,ink)}
     type(c,name,x+191,y+5,42,ink)
     type(c,el.value,x+526,y+7,39,cyan,'right','monospace')
     c.fillStyle='#95632e';c.fillRect(x+181,y+44,349,41)
     c.fillStyle='#37281d';c.fillRect(x+185,y+48,341,33)
     for(let j=0;j<10;j++){
       c.fillStyle=j<v*10?'#d98428':'#67503d';c.fillRect(x+191+33.6*j,y+52,27,25)
       c.fillStyle=j<v*10?'#ffe19b':'#97724b';c.fillRect(x+191+33.6*j,y+52,27,6)
     }
   })
   for(let [i,x] of [260,604,980].entries()){
      c.fillStyle=i?'#294742':'#753022';c.fillRect(x,1378,311,81)
      type(c,[{high:'高  ·  精细',med:'中  ·  均衡',low:'低  ·  省载'}[status[12]],status[13],status[14]][i],x+155,1416,37,'#fae7b0','center')
   }
   right.map.needsUpdate=true
 }
 function draw(aspect){
   refresh()
   let z=4.5*Math.max(1,1.707/aspect);cam.top=z;cam.bottom=-z;cam.left=-z*aspect;cam.right=z*aspect;cam.updateProjectionMatrix()
   let saved=renderer.shadowMap.enabled
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
   renderer.setRenderTarget(null);renderer.info.reset();renderer.render(scene,cam);renderer.shadowMap.enabled=saved
   const {calls,triangles,drawCalls}=renderer.info.render
   return {drawCalls:calls||drawCalls,triangles,rainCount:0,mirrorPasses:0,activeOpticsPasses:0}
 }
 const host=document.getElementById('vellum')
 let drag=null
 function input(e){
   let u=(e.clientX/innerWidth-.5)*2*cam.right,v=(.5-e.clientY/innerHeight)*2*cam.top
   let x=((u-center)/pW+.5)*w,y=(.5-v/pH)*h
   if(e.type==='pointerdown'){
     if(u<0&&u>-2.8&&y>1460)return location.href='explainer.html'
     if(y<375&&x>987||Math.abs(u)>7.4||Math.abs(v)>4.28)return handler('book')
     if(y>1358&&y<1486){
       if(x>220&&x<590){let el=document.getElementById('tier');el.value={high:'med',med:'low',low:'high'}[el.value];el.dispatchEvent(new Event('change'))}
       else if(x>596)handler(x<952?'still':'captions')
       draw(innerWidth/innerHeight);return
     }
     const box=zones.find(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b)
     if(!box)return
     let el=all()[box[4]];drag={el,y,x,start:+el.value,left:box[0],rot:x-box[0]<170};host.setPointerCapture(e.pointerId)
   }
   if(!drag)return
   drag.el.value=String(drag.rot?drag.start+(x-drag.x+drag.y-y)*.55:(x-drag.left-192)/3.23)
   drag.el.dispatchEvent(new Event('input'));draw(innerWidth/innerHeight)
 }
 host.onpointerdown=host.onpointermove=input;host.onlostpointercapture=host.onpointerup=()=>{drag=null}
 return {draw,dispose(){
  host.onpointerdown=host.onpointermove=host.onpointerup=host.onlostpointercapture=null
  let shared=new Set(Object.values(kit.mats))
  scene.traverse(o=>{if(o.isMesh&&!shared.has(o.material)){o.material.map?.dispose();o.material.dispose();o.geometry.dispose()}o.shadow?.dispose()})
  base.map.dispose();scene.clear()
 }}
}
