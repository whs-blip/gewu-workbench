import * as T from '../three.js'

// A single set of concentric rounded profiles describes the case, rebate,
// rubber lip and the phosphor. Coordinates are local metres, +Z faces the guest.
export function reception({lobby,t,group,box,orb,wire,mesh,mat,lit,drawing,glow,shade,batch,panel,ring}){
 const {sin,cos,PI,abs,sqrt,exp,pow}=Math
 const unit=group(lobby,-2.475,1.055,1.839)
 unit.rotation.y=-.018
 const height=.395,ivory=0xc5ad84,iron=0x1b1713
 const stone=shade(lobby,1.21,.741,.93);stone.position.set(-2.502,1.0545,1.843)
 const feet=shade(lobby,.944,.692,.9);feet.position.set(-2.481,1.056,1.86)
 const canvas=drawing(1024,768,(a,w,h)=>{})
 canvas.anisotropy=4
 const paint=drawing(1024,1024,(a,w,h)=>{
   const src=t.desk.image
   let state=7342
   const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
   a.fillStyle='#d7ba89';a.fillRect(0,0,w,h)
   // Sample the strokes on the ivory upper rim of the supplied still life.
   for(let j=0;j<9;j++)for(let k=0;k<5;k++){
     a.save();a.translate(222*k,121*j);if(j%2){a.translate(0,122);a.scale(1,-1)}
     if(k%2){a.translate(222,0);a.scale(-1,1)}
     a.drawImage(src,.197*src.width,.078*src.height,.104*src.width,.05*src.height,-1,-1,224,123)
     a.restore()
   }
   a.fillStyle='#ddc49636';a.fillRect(0,0,w,h)
   for(let i=0;i<14000;i++){
     let x=rand()*w,y=rand()*h,L=1+rand()**3*32
     a.fillStyle=rand()>.5?'#67402318':'#fff8c527'
     a.fillRect(x,y,L,.8+rand()**3*2)
   }
 })
 paint.wrapS=paint.wrapT=T.RepeatWrapping
 paint.anisotropy=4
 const enamel=new T.MeshBasicMaterial({map:paint,vertexColors:true,side:T.DoubleSide})
 const segments=36, count=segments*4
 // The same points, in the same order, bound both surfaces at their joint.
 function corner(x,y,w,h,r){
   const bx=w-r,by=h-r,xx=Math.max(0,abs(x)-bx),yy=Math.max(0,abs(y)-by)
   if(xx*xx+yy*yy<=r*r)return [x,y]
   const k=r/Math.hypot(xx,yy)
   return [Math.sign(x)*(bx+xx*k),Math.sign(y)*(by+yy*k)]
 }
 const glass=(x,y)=>.234+.033*(1-.58*(x/.259)**2-.42*(y/.19425)**2)
 const edge=(w,h,r,q)=>{
    let j=Math.floor(q/segments)%4,k=q/segments-Math.floor(q/segments)
    let c=sin((k-.5)*PI)
    return corner([w,-w*c,-w,w*c][j],[h*c,h,-h*c,-h][j],w,h,r)
 }
 function shell(table,base){
   let pos=[],rgb=[],uv=[],ix=[]
   for(let j=0;j<table.length;j++){
     let [z,w,h,r,hue,elev,shade]=table[j]
     for(let i=0;i<=count;i++){
       let [x,y]=edge(w,h,r,i),b=elev+y,a=typeof z==='number'?z:glass(x,y)
       pos.push(x,b,a)
       let rim=.862+.14*y/h+.17*x/w,amber=.43*exp(-((x-.31)**2+(b-.38)**2)*15)
       let m=(shade||1)*rim*(.90+.16*cos(i*.088-.38))
       let d=new T.Color(hue)
       rgb.push(d.r*(m+amber),d.g*(m+.195*amber),d.b*m)
       if(j>=13)uv.push(.51+x*.91,.59-y*.982);else uv.push(i/count*3.55,a*1.66+.09*j+.34*y)
       if(j&&i){let k=j*(count+1)+i,n=k-count-1;ix.push(n-1,n,k-1,k-1,n,k)}
     }
   }
   let geo=new T.BufferGeometry()
   for(let [name,array,stride] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(name,new T.Float32BufferAttribute(array,stride))
   geo.setIndex(ix);geo.computeVertexNormals()
   mesh(base,geo,enamel)
 }
 // Depth, half width, half height, corner radius, pigment, optical centre, value.
 shell([
  [-.287,.206,.181,.037,0x664f36,.335],[-.275,.236,.205,.052,0xb9a277,.335],
  [-.194,.251,.219,.05,0xb99d7c,.336],[-.092,.293,.243,.054,0xe4c895,.34],
  [.005,.338,.278,.052,0xc6a775,.346],[.032,.345,.285,.052,0xffe8be,.346],
  [.047,.346,.287,.055,0xdebc94,.346],[.049,.343,.284,.051,0x604332,.346],
  [.055,.343,.284,.051,0x43301d,.346],[.059,.349,.29,.057,0xb8a683,.346],
  [.069,.352,.294,.06,0xffebca,.346],[.192,.352,.294,.06,0xfff4d8,.346],
  [.23,.349,.291,.058,0xfde6bf,.346],[.25,.34,.283,.049,0xfff5e0,.346,1.16],
  [.257,.327,.271,.044,0xfff0d2,.346],[.258,.319,.266,.045,0xf3ebdd,.346],
  [.258,.291,.224,.048,0xf7e8da,height],[.256,.282,.215,.046,0xfff3df,height],
  [.25,.275,.209,.045,0x917552,height],[.239,.27,.205,.044,0x54402e,height],
  [.229,.265,.201,.043,0x151511,height],[null,.259,.19425,.043,0x13241f,height]
 ],unit)
 box(unit,0,.333,-.273,.421,.368,.035,0x544130,.015)
 // A convex, indexed glass patch whose perimeter is welded to the lip.
 const pts=[0,height,glass(0,0)],uv=[.5,.5],idx=[]
 for(let k=1;k<=34;k++){
   let start=(k-1)*count+1
   for(let i=0;i<count;i++){
     let [x,y]=edge(.259,.19425,.043,i);x*=k/34;y*=k/34
     pts.push(x,height+y,glass(x,y));uv.push(.5+x/.518,.5+y/.3885)
     let b=start+i,n=start+(i+1)%count
     if(k===1)idx.push(0,b,n)
     else idx.push(b-count,b,n,n,n-count,b-count)
   }
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals()
 mesh(unit,geo,new T.MeshBasicMaterial({map:canvas,side:T.DoubleSide}))
 // Tilt foot, shadow gap, ridged vents, three inset tactile switches and status LED.
 box(unit,0,.012,.019,.513,.024,.358,0x271f19,.009)
 box(unit,0,.043,.022,.58,.046,.394,0x947856,.016)
 box(unit,0,.057,.022,.599,.019,.404,0xcfab7e,.008)
 box(unit,0,.115,.259,.544,.057,.008,0x604b37,.006)
 box(unit,0,.115,.264,.532,.045,.009,0x2e2519,.004)
 for(let i=0;i<3;i++){
   let x=-.03+i*.057
   box(unit,x,.114,.27,.052,.034,.013,0xb89d74,.004)
   box(unit,x,.116,.278,.048,.029,.004,0xd9bd8e,.001)
   box(unit,x,.115,.281,.014,.002,.001,iron)
   if(i===1)box(unit,x,.115,.281,.002,.013,.001,iron)
 }
 for(let x of [-.306,.306]){
   for(let j=0;j<3;j++)box(unit,x,.182+j*.009,.259,.019,.002,.003,0x97734e,.0008)
 }
 for(let i=0;i<14;i++)box(unit,-.23+i*.009,.114,.27,.004,.028,.004,0x090f0d,.001)
 for(let q of [-1,1])for(let i=0;i<11;i++){
   box(unit,.352*q,.392,.076+i*.014,.003,.113,.006,0x513e2a,.001)
   box(unit,.352*q,.252,.076+i*.014,.003,.081,.006,0x513e2a,.001)
 }
 for(let i=0;i<24;i++)box(unit,-.242+i*.021,.6405,.131,.008,.002,.114,0x846647,.001)
 box(unit,.19,.115,.27,.091,.036,.016,0xbda680,.006)
 ring(unit,.187,.114,.279,.009,.0015,0x4a3c28)
 box(unit,.188,.123,.281,.002,.012,.001,0x463621)
 orb(unit,.118,.114,.274,.006,.005,.002,lit(0x79ffd3))
 glow(unit,.118,.114,.29,.065,0x4dffc3,.63)
 glow(unit,.02,.36,.279,.71,0x7ff9d4,.112)
 const wash=glow(unit,0,.047,.303,.478,0x46dabe,.148)
 wash.scale.y=.109
 batch(unit)
 let value=''
 const digits=['0e11131519110e','040c040404040e','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e11110f01010e']
 function face(s){
   const next=s.t>=86?'00:00':s.t>=43?'23:59':'23:58'
   if(value===next)return
   value=next
   let c=canvas.image.getContext('2d')
   let haze=c.createRadialGradient(478,389,22,494,402,599)
   haze.addColorStop(0,'#185949');haze.addColorStop(.72,'#123b34');haze.addColorStop(1,'#051616')
   c.fillStyle=haze;c.fillRect(0,0,1024,768)
   const wave=(y,gain,num,m)=>{
     for(let j=0;j<num;j++){
       c.beginPath()
       for(let x=0;x<=1024;x+=4){
         const a=.011*x-.049*j
         let h=y+gain*(.42*cos(1.75*a+.35)+.75*sin(a*.73)+.25*cos(.023*x+1.114+.19*j))+.9*j
         c.lineTo(x,h)
       }
       c.lineWidth=j%5?1.09:2.3;c.strokeStyle='rgba(124,244,197,'+m+')';c.stroke()
     }
   }
   wave(634,54,36,.158);wave(91,39,28,.099)
   const text=(str,y,d,space)=>{
     const glyphs=[...str].map(c=>c===':'?'00010100010100':c==='.'?'00000000000101':digits[Number(c)])
     const width=Array.from(str,ch=>ch===':'||ch==='.'?1:5)
     const start=(1024-(width.reduce((a,b)=>a+b,0)+space*(width.length-1))*d)/2
     let x=start
     c.beginPath()
     for(let i=0;i<str.length;i++){
       for(let r=0;r<7;r++){
         let bits=parseInt(glyphs[i].slice(2*r,2*r+2),16)
         for(let j=0;j<width[i];j++)if(bits&(1<<j)){
          let xx=x+(width[i]-j-1)*d,yy=y+d*r
          c.roundRect(xx,yy,.94*d,.934*d,Math.min(2,.155*d))
         }
       }
       x+=(width[i]+space)*d
     }
     c.shadowColor='#6affbd';c.shadowBlur=d*.75;c.fillStyle='#83ffd2';c.fill()
     c.shadowBlur=d*.13;c.fillStyle=d<15?'#8af2ce':'#c0ffe2';c.fill();c.shadowBlur=0
   }
   text(s.t>=86?'01.01.2000':'31.12.1999',194,9.8,1.74)
   c.fillStyle='#68d7b46b';c.fillRect(183,309,658,2)
   text(value,363,23.7,1.64)
   let l=c.createRadialGradient(893,111,0,890,114,117)
   l.addColorStop(0,'#fff9d7bf');l.addColorStop(.17,'#ffdd9d9f');l.addColorStop(.27,'#ffad623e');l.addColorStop(1,'#ffcb6500')
   c.fillStyle=l;c.fillRect(0,0,1024,768)
   let bounce=c.createLinearGradient(0,30,404,612)
   bounce.addColorStop(0,'#b2f7d737');bounce.addColorStop(.44,'#bef9f809');bounce.addColorStop(.48,'#b5eee900')
   c.fillStyle=bounce;c.fillRect(0,0,1024,768)
   c.fillStyle='#011b1745';for(let y=0;y<768;y+=5)c.fillRect(0,y,1024,1.3)
   canvas.needsUpdate=true
 }
 // Turned brass reading lamp. The amber reflector is separate from the bell.
 const task=group(lobby,-1.839,1.054,1.675)
 const patina=new T.MeshBasicMaterial({map:paint,vertexColors:true,side:T.DoubleSide})
 function turn(parent,path){
    const geo=new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),54)
    let p=geo.attributes.position,n=geo.attributes.normal,rgb=[]
    for(let j=0;j<p.count;j++){
      const a=Math.atan2(p.getX(j),p.getZ(j)),h=p.getY(j)
      let l=sin(4.86*a+1.32*sin(h*24))*.23+.68
      let q=pow(.5+.5*cos(5*a-.9+n.getY(j)*2),12)
      let v=l*(.29+.31*n.getY(j))+.64*q+.086*cos(115*h)
      rgb.push(Math.max(.03,v*1.26),Math.max(.014,v*.58+q*.24),Math.max(.006,v*.158+q*.12))
      geo.attributes.uv.setXY(j,(a+PI)*.46,h*3.7)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    return mesh(parent,geo,patina)
 }
 turn(task,[[.001,.001],[.127,.001],[.134,.009],[.13,.019],[.123,.022],[.119,.025],[.118,.031],[.083,.037],[.074,.042],[.068,.05],[.072,.06],[.051,.064],[.036,.072],[.027,.089],[.035,.103],[.028,.114],[.017,.123],[.016,.404],[.027,.429],[.022,.445],[.007,.456]])
 wire(task,[[0,.4,0],[.016,.499,.031],[.022,.563,.112],[.007,.545,.174],[-.018,.478,.199]],.012,0xb18145)
 for(let y of [.132,.153,.393,.403])orb(task,0,y,0,.023,.006,.023,0xb78041)
 orb(task,.003,.506,.04,.026,.029,.026,0x876532)
 let bell=group(task,-.015,.478,.199)
 bell.rotation.set(-.474,.191,-.187)
 turn(bell,[[.001,.019],[.029,.018],[.031,.005],[.046,-.004],[.066,-.009],[.09,-.027],[.114,-.066],[.138,-.091],[.14,-.099],[.134,-.103],[.131,-.096]])
 let innerShade=new T.LatheGeometry([[.002,-.018],[.059,-.029],[.085,-.048],[.13,-.099]].map(v=>new T.Vector2(...v)),40)
 mesh(bell,innerShade,lit(0xffc16b))
 orb(bell,0,-.079,0,.065,.039,.065,lit(0xfff4b1))
 for(let [r,y] of [[.139,-.101],[.126,-.077],[.087,-.025]])ring(bell,0,y,0,r,.0035,0xe8a65a).rotation.x=PI/2
 glow(task,-.018,.363,.26,.734,0xff9b3d,.535)
 glow(task,-.042,.303,.255,.288,0xffc572,.248)
 batch(bell);batch(task)
 const foot=shade(lobby,.48,.47,.94);foot.position.set(-1.836,1.0547,1.685)
 const deskGlow=drawing(512,512,(a,w,h)=>{
   let grad=a.createRadialGradient(258,245,5,258,245,245)
   grad.addColorStop(0,'#ffeaaa');grad.addColorStop(.42,'#f8b665ab');grad.addColorStop(1,'#c8914300')
   a.fillStyle=grad;a.fillRect(0,0,w,h)
 })
 let flare=panel(lobby,-1.883,1.054,1.94,.684,.63,deskGlow,[0,0,1,1],0xffcf6b,true)
 flare.rotation.x=-PI/2
 flare.material.blending=T.AdditiveBlending;flare.material.opacity=.39
 let mint=panel(lobby,-2.331,1.055,2.11,.883,.223,deskGlow,[0,0,1,1],0x42f6f2,true)
 mint.rotation.x=-PI/2;mint.material.blending=T.AdditiveBlending;mint.material.opacity=.36
 // The hotel ledger has a leather cover and two ruled paper leaves.
 let ledger=group(lobby,-3.104,1.059,1.967)
 ledger.rotation.y=-.138
 box(ledger,0,.009,0,.457,.025,.322,0x602716,.012)
 for(let d of [-1,1]){
    let paper=group(ledger,.107*d,.031,0)
    paper.rotation.z=-d*.055
    box(paper,0,0,0,.21,.016,.294,0xe4b072,.005)
    const leaf=drawing(384,512,(a,w,h)=>{
       a.fillStyle='#ead0a1';a.fillRect(0,0,w,h);a.fillStyle='#603525';a.font='italic 22px Georgia';a.textAlign='center'
       a.fillText(d<0?'Livre des voyageurs':'31 · Décembre · 1999',192,52)
       for(let j=0;j<=12;j++){
         a.fillStyle='#825c4588';a.fillRect(27,78+30*j,330,1)
         if(j>0&&(d<0||j<=6)){
           a.strokeStyle='#553225';a.beginPath()
           for(let q=0;q<137;q++){let x=q*1.19+43,y=68+30*j+3*sin(.31*q)+4*sin(j*4+q*.62)-8*pow(.5+.5*sin(q*.13+j),9);a.lineTo(x+3*cos(.45*q),y)}
           a.lineWidth=1.7;a.stroke()
         }
       }
       for(let x of [236,314])a.fillRect(x,78,1,360)
    })
    panel(paper,0,.0085,0,.207,.293,leaf).rotation.x=-PI/2
 }
 let ribbon=box(ledger,.066,.055,.055,.012,.003,.266,0x741f1b)
 ribbon.rotation.y=.23
 batch(ledger)


 face({t:0})
 return face
}
