// The texture grid matches the 5 arc-minute distribution raster.
const W=4320,H=2160,rad=Math.PI/180
export async function surface(runs){
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d',{willReadFrequently:true})
  async function pixels(file){
    const img=new Image()
    img.src=file
    await img.decode()
    c.drawImage(img,0,0,W,H)
    return c.getImageData(0,0,W,H).data
  }
  const [day,sky]=await Promise.all([pixels('planet.jpg'),pixels('sky.jpg')])
  for(let i=0;i<day.length;i+=4){
    // NASA relief, VIIRS city lights, cloud opacity and the distribution mask.
    const ocean=day[i+2]>day[i+1]*1.41+6
    day[i]=ocean?day[i+1]*.28:26+day[i+1]*.89
    day[i+1]=Math.max(0,sky[i]-35)
    day[i+2]=sky[i+1]
    day[i+3]=0
  }
  for(const [row,a,b] of runs)for(let j=a;j<b;j++)day[4*(row*W+j)+3]=1
  canvas.width=1
  return day
}

// Cache the illuminated disk between camera movements. Project labels and the stars separately.
export function disk(ctx,texture,cx,cy,radius,lon,lat,scale,range){
  const {width:w,height:h}=ctx.canvas
  const r=radius*scale,x0=Math.max(0,Math.floor(cx*scale-r)),x1=Math.min(w,Math.ceil(cx*scale+r))
  const y0=Math.max(0,Math.floor(cy*scale-r)),y1=Math.min(h,Math.ceil(cy*scale+r))
  const pic=ctx.createImageData(x1-x0,y1-y0),p=pic.data
  const c=Math.cos(lat*rad),s=Math.sin(lat*rad),center=W/2+lon*12
  const arc=W/(Math.PI*2),detail=Math.min(1,340/radius)
  for(let j=y0;j<y1;j++){
    const y=(cy*scale-j-.5)/r,dy=1-y*y
    let k=4*((j-y0)*(x1-x0))
    for(let i=x0;i<x1;i++,k+=4){
      const x=(i+.5-cx*scale)/r,d=dy-x*x
      if(d<=0)continue
      const z=Math.sqrt(d),v=H/2-arc*Math.asin(Math.min(1,Math.max(-1,y*c+z*s)))
      const u=center+arc*Math.atan2(x,z*c-y*s)
      const offset=4*(Math.min(H-1,v|0)*W+((u+W)%W|0))
      const terrain=texture[offset],glow=texture[offset+1],cloud=texture[offset+2]
      const side=.59*y-.74*x+.18*z
      const dawn=Math.min(1,Math.max(.0,side*2.3+.4))
      const sun=dawn*dawn*(3-2*dawn)
      const power=.16+sun*(.43+side*.39)
      const ground=power*terrain
      const vapor=cloud*(.038+.39*sun)*detail
      const rim=1-z, scatter=rim*rim*rim*(.47+.6*sun)*detail
      const beam=scatter*scatter*2.5
      const night=glow*(1.72-1.58*sun)*detail
      const green=range&&texture[offset+3]?1:0
      p[k]=2+ground*.67+vapor*.83+scatter*35+beam*36+night*1.36
      p[k+1]=10+ground*.92+vapor*.98+scatter*136+beam*49+night*.81+green*77
      p[k+2]=20+ground*1.1+vapor*1.14+scatter*247+beam*50+night*.35+green*37
      p[k+3]=Math.min(255,255*d*r*.59)
    }
  }
  ctx.putImageData(pic,x0,y0)
}
export function dot(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function arc(c,x,y,r,from,to,color,width=1){
  c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.arc(x,y,r,from*rad,to*rad);c.stroke()
}
export function sky(c,w,h,cx,cy,r){
  c.fillStyle='#01050b';c.fillRect(0,0,w,h)
  if(r>Math.hypot(w,h)*.65)return
  c.save()
  c.globalCompositeOperation='lighter'
  let seed=19049
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<180;i++){
    const u=rnd()*w
    glow(c,u,h*.78-u*.62+(rnd()-.5)*h*.63,rnd()*r*.54,'#0d37770d')
  }
  for(let i=0;i<Math.min(w*h/420,3200);i++){
    const x=rnd()*w,y=rnd()*h,b=rnd()**4
    if(b>.97)glow(c,x,y,4,'#5d93e045')
    dot(c,x,y,.22+.69*b,'rgba(187,218,255,'+(.17+b*.7)+')')
  }
  const halo=c.createRadialGradient(cx,cy,r*.99,cx,cy,r*1.45)
  for(const [d,color] of [[0,'#52baffbb'],[.03,'#137dff69'],[.12,'#1a69ed3c'],[.4,'#16408e1f'],[1,'#00000000']])halo.addColorStop(d,color)
  c.fillStyle=halo;c.fillRect(0,0,w,h)
  c.translate(cx,cy)
  // Narrow ion plumes at the limb.
  for(const [angle,L] of [[-163,.18],[-138,.26],[-132,.16],[-65,.11],[-49,.35],[-46,.21],[-32,.24],[-9,.18],[8,.08],[52,.21],[55,.15],[60,.28],[93,.095],[126,.19],[141,.32],[143,.24],[157,.21]]){
    c.save();c.rotate(angle*rad);c.translate(r,0)
    const len=r*L
    glow(c,0,0,16,'#00a9ffd9')
    for(let k=0;k<4;k++){
      const g=c.createLinearGradient(0,0,len,0)
      g.addColorStop(0,k===3?'#e2ffff':'#079dff65')
      g.addColorStop(.37,k===3?'#3cc6ffb7':'#287aff25')
      g.addColorStop(1,'#0474ff00')
      c.fillStyle=g;c.beginPath()
      const size=[8,4,1.9,.54][k]
      c.moveTo(-2,-size);c.lineTo(len,-size*1.65);c.lineTo(len,size*1.65);c.lineTo(-2,size);c.fill()
    }
    c.restore()
  }
  const a=-134*rad
  c.translate(r*Math.cos(a),r*Math.sin(a))
  glow(c,0,0,r*.53,'#1165e29c');glow(c,0,0,76,'#ff90467f')
  glow(c,0,0,29,'#ffcd90ee');glow(c,0,0,10,'#ffffff')
  c.scale(1,.023);glow(c,0,0,r*.64,'#ffc18295')
  c.restore()
}

export function instruments(c,cx,cy,r,now){
  c.save();c.translate(cx,cy)
  c.globalCompositeOperation='lighter'
  for(const [angle,wide,flat,speed] of [[-19,1.43,.39,.00017],[36,1.24,.68,.0001]]){
    c.save();c.rotate(angle*rad)
    const a=r*wide,b=r*flat,lim=Math.asin(Math.sqrt((a*a-r*r)/(a*a-b*b)))
    c.strokeStyle='#8dd9ff60';c.lineWidth=.8;c.beginPath()
    c.ellipse(0,0,a,b,0,-lim,Math.PI+lim);c.stroke()
    const t=now*speed%(2*Math.PI)
    if(t<Math.PI+lim||t>2*Math.PI-lim){
      const x=a*Math.cos(t),y=b*Math.sin(t)
      glow(c,x,y,11,'#70daffab');dot(c,x,y,2,'#d2f4ff')
    }
    c.restore()
  }
  for(let i=0;i<180;i++){
    c.rotate(2*rad)
    c.fillStyle=i%5?'#70b4de50':'#cdeaff9e'
    c.fillRect(r*1.088,-.45,i%5?3:8,.9)
  }
  for(const a of [-174,-87,6,104]){
    arc(c,0,0,r*1.07,a,a+56,'#b0dbff60')
    arc(c,0,0,r*1.07,a,a+7,'#91dcffca',2)
  }
  c.restore()
}
