import {acts} from './score.js'
const pi=Math.PI
function texture(T,w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return {tex,c,ctx:c.getContext('2d')}
}
export function exhibition(T,root,scene){
 const {c,tex,ctx:g}=texture(T,2112,1008),reflection=texture(T,704,336)
 const screen=new T.Mesh(new T.PlaneGeometry(4.40,2.10),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
 screen.position.set(0,2,-4.68);screen.name='主展幕 · 4400 × 2100 mm';root.add(screen)
 const reflected=new T.PlaneGeometry(1,1,36,24)
 const sourceUV=reflected.attributes.uv.clone()
 const mirror=new T.Mesh(reflected,new T.MeshBasicMaterial({map:reflection.tex,transparent:true,opacity:.37,
   side:T.DoubleSide,depthWrite:false,toneMapped:false}))
 mirror.name='幕像 · 视点反投影';mirror.frustumCulled=false;mirror.material.forceSinglePass=true;scene.add(mirror)
 const light=new T.PointLight(0xffb883,5,6.1,1.55)
 light.position.set(0,1.49,-3.91);scene.add(light)
 const palette=['#263b43','#cd3619','#095665','#a64d22']
 const font='Georgia,"Noto Serif CJK SC","Songti SC",serif'
 function draw(i,t){
  const ink=i===2?'#effffc':'#161b20',paper=['#ece9e1','#fff2d9','#11232b','#f6f5ed'][i]
  g.fillStyle=paper;g.fillRect(0,0,c.width,c.height)
  const line=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  const disk=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,pi*2);g.fillStyle=col;g.fill()}
  const red=palette[i]
  const phase=2*pi*t/5760,cy=Math.sin(phase*4)
  for(let j=0;j<24;j++)line(87+j*84,72,2,865,ink+'0d')
  if(i===0){
   for(let j=0;j<23;j++){
    const x=774+47*j,y=163+j*18+45*Math.sin(j*.33+phase*3)
    g.fillStyle=j%2?'#637477':'#263c42'
    g.beginPath();g.moveTo(x,y);g.lineTo(x+23,y-55);g.lineTo(x+19,774);g.lineTo(x,823);g.fill()
   }
   disk(1620,386,176,'#da4b29')
  }
  if(i===1){
   const x=1445+40*cy,y=430+21*cy
   const ds=g.createLinearGradient(x-120,y-336,x+80,y+310)
   ds.addColorStop(0,'#ff6930');ds.addColorStop(.72,'#de3217');ds.addColorStop(1,'#921d19')
   disk(x,y,324,ds)
   for(let j=0;j<39;j++){
    const u=j/38,px=652+u*1292,py=461-151*Math.cos(u*5.4+.06*cy)+146*(1-u)
    const fold=116*Math.sin(u*4.4+phase*2)
    const dx=65-fold*.35,dy=836-98*u+fold*.48-py
    const norm=40*dy/(dx*dx+dy*dy)
    const grad=g.createLinearGradient(px,py,px+dy*norm,py-dx*norm)
    grad.addColorStop(0,'#101f29');grad.addColorStop(.58,'#3d5059');grad.addColorStop(.6,'#c7bab0');grad.addColorStop(1,'#fff1d5')
    g.beginPath();g.moveTo(px,py);g.lineTo(px+33,py-14);g.lineTo(px+87-fold*.35,836-98*u+fold*.48);g.lineTo(px+46-fold*.35,855-98*u+fold*.48);g.fillStyle=grad;g.fill()
   }
   for(let j=0;j<11;j++)line(1004+82*j,147,2,11,'#571c17')
  }
  if(i===2){
   for(let j=0;j<99;j++){
    const a=j/98
    g.beginPath();g.ellipse(780+a*980,493+125*Math.sin(phase*8+a*6),144+70*a,245-82*Math.cos(a*8),a*3+phase,0,2*pi)
    g.strokeStyle=j<55?'#50e0e7':'#ffa066';g.lineWidth=3.1;g.stroke()
   }
  }
  if(i===3){
   line(922,126,7,754,'#1b383f')
   disk(1160,441+49*cy,99,'#e15d35')
   for(let j=0;j<47;j++)line(1095+16*j,720-8*j,260,1.4,'#2e475c')
  }
  line(82,82,1948,3,ink);line(82,911,1948,3,ink)
  g.fillStyle=ink;g.font='500 33px monospace';g.fillText('M  0 4    /    G A L L E R Y',91,151)
  g.font='600 178px '+font;g.fillText(acts[i].split('').join(' '),80,476)
  g.font='500 45px '+font;g.fillText(['STILLNESS','DIMENSION','RESONANCE','INTERVAL'][i],93,559)
  g.font='600 41px monospace';g.fillText('0'+(i+1)+'   —   04',92,851)
  line(90,619,81,8,i===2?'#eeeee0':red)
  for(let j=0;j<4;j++)line(1810+j*56,949,40,8,j===i?ink:ink+'44')
 }
 let previous='',last=''
 const temp=document.createElement('canvas');temp.width=c.width;temp.height=c.height
 function update(v,eye,mode){
  const xray=mode==='xray'
  mirror.visible=mode==='game'||mode==='scene'
  light.visible=!xray;light.intensity=[2.4,3.8,3.25,3.3][v.act]
  light.color.setHex([0xfff3ce,0xffbc82,0x7cccee,0xffe9bc][v.act])
  const id=[v.phase,v.screen].join()
  if(previous!==id){
   previous=id
   const i=Math.floor(v.screen),blend=v.screen-i
   draw(i,v.phase)
   if(blend>0){
    temp.getContext('2d').drawImage(c,0,0)
    draw(i+1,v.phase)
    g.globalAlpha=1-blend;g.drawImage(temp,0,0);g.globalAlpha=1
   }
   tex.needsUpdate=true
   const h=reflection.ctx;h.clearRect(0,0,704,336);h.filter='blur(9px)';h.drawImage(c,0,0,704,336)
   h.filter='none';h.globalCompositeOperation='destination-in'
   const fade=h.createLinearGradient(0,0,0,336)
   fade.addColorStop(0,'#ffffff55');fade.addColorStop(.7,'#ffffffee');fade.addColorStop(1,'#fff')
   h.fillStyle=fade;h.fillRect(0,0,704,336);h.globalCompositeOperation='source-over';reflection.tex.needsUpdate=true
  }
  const P=eye.position,sig=P.toArray().join()
  if(mirror.visible&&last!==sig){
   last=sig
   const {uv,position}=reflected.attributes
   // 反射面只到地坪切口。先沿 z 求出最高可见幕行，再逐行反算两侧的裁切 UV。
   const maxV=P.z<=5.16?1:Math.max(0,((P.y-.006)*(P.z+4.68)/(P.z-5.16)-P.y-.95)/2.10)
   for(let j=0;j<uv.count;j++){
    const v=Math.min(sourceUV.getY(j),maxV)
    const a=(Math.max(.08,P.y)-.006)/(Math.max(.08,P.y)+.95+2.10*v)
    const lim=x=>.5+((x-P.x)/a+P.x)/4.4
    const u=Math.max(lim(-5.95),Math.min(lim(5.95),sourceUV.getX(j)))
    uv.setXY(j,u,v)
    position.setXYZ(j,P.x+((u-.5)*4.4-P.x)*a,.006,P.z+(-4.68-P.z)*a)
   }
   position.needsUpdate=uv.needsUpdate=true
  }
  if(P.y<.08||P.z<-4.68)mirror.visible=false
 }
 return {screen,update,mirror}
}
