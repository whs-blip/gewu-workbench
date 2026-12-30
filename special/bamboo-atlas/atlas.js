import {surface,disk,sky,instruments,glow,dot} from './orbit.js'
const rad=Math.PI/180, {sin,cos,abs,min,max}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const wrap=d=>d-360*Math.floor((d+180)/360)
function location(lon,lat){
  const h=cos(lat*rad)
  return {lon,lat,x:h*sin(lon*rad),y:sin(lat*rad),z:h*cos(lon*rad)}
}

export async function makeAtlas(canvas,geo,groves,data,select){
  const texture=await surface(data.runs)
  const ctx=canvas.getContext('2d'),background=document.createElement('canvas').getContext('2d')
  const surfaceLayer=document.createElement('canvas').getContext('2d'),backdrop=document.createElement('canvas').getContext('2d')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const points=data.points.map(([x,y])=>location(x,y))
  const sites=groves.map(g=>location(g.lon,g.lat))
  const position=hit=>(hit.kind==='grove'?sites:points)[hit.index]
  const paths=[]
  for(const {geometry:g} of geo.features){
    for(const polygon of g.type==='Polygon'?[g.coordinates]:g.coordinates){
      for(const ring of polygon)paths.push(ring.map(p=>location(...p)))
    }
  }
  const layers={points:true,range:true}
  let labels=[]
  let w,h,dpr,unit,cx,cy,lon=101,lat=21,z=1,r,frame,flight,active,hover,dirty=true
  let fast=false,skyRadius=0,timer,stamp=0
  const pointers=new Map()
  function resize(){
    const b=canvas.getBoundingClientRect()
    if(!b.width||!b.height)return
    w=b.width;h=b.height
    dpr=min(devicePixelRatio,2)
    for(const c of [ctx,background,backdrop]){
      c.canvas.width=Math.round(w*dpr)
      c.canvas.height=Math.round(h*dpr)
      c.setTransform(dpr,0,0,dpr,0,0)
    }
    unit=min(w*.392,h*.383)
    cx=w/2;cy=h*.501;skyRadius=0
    schedule()
  }
  function cache(){
    r=z*unit
    const rx=sin(lon*rad),rz=cos(lon*rad),sy=sin(lat*rad),sz=cos(lat*rad)
    function project(p){
      const x=p.x*rz-p.z*rx,l=p.x*rx+p.z*rz
      p.front=l*sz+p.y*sy
      p.u=cx+r*x;p.v=cy-r*(p.y*sz-l*sy)
      p.visible=p.front>0&&p.u>-10&&p.u<w+10&&p.v>-10&&p.v<h+10
    }
    const c=background
    if(r!==skyRadius){
      skyRadius=r
      sky(backdrop,w,h,cx,cy,r)
    }
    c.drawImage(backdrop.canvas,0,0,w,h)
    const scale=min(dpr,(fast?392:1390)/min(2*r,max(w,h)))
    const b=surfaceLayer.canvas,bw=Math.round(w*scale),bh=Math.round(h*scale)
    if(b.width!==bw||b.height!==bh){b.width=bw;b.height=bh}
    disk(surfaceLayer,texture,cx,cy,r,lon,lat,scale,layers.range)
    c.drawImage(b,0,0,w,h)
    c.save()
    c.beginPath();c.arc(cx,cy,r,0,2*Math.PI);c.clip()
    function path(points){
      let move=true
      for(const p of points){
        project(p)
        if(p.front<0){move=true;continue}
        if(move)c.moveTo(p.u,p.v)
        else c.lineTo(p.u,p.v)
        move=false
      }
    }
    c.beginPath()
    paths.forEach(path)
    c.lineWidth=z>2?.9:.62;c.strokeStyle=z>2?'#7bb6d090':'#9cdfff54';c.stroke()
    const step=z<4?15:z<9?5:z<36?2:1
    c.beginPath()
    const lats=min(90,Math.ceil(85/z+10)),lons=min(180,Math.ceil(125/z/max(.15,cos(lat*rad))+15))
    for(let i=Math.floor((lon-lons)/step)*step;i<lon+lons;i+=step){
      let line=[]
      for(let j=max(-90,lat-lats);j<=min(90,lat+lats);j+=1)line.push(location(i,j))
      path(line)
    }
    for(let j=-90;j<90;j+=step){
      if(abs(j-lat)>lats)continue
      let line=[]
      for(let i=lon-lons;i<=lon+lons;i+=1)line.push(location(i,j))
      path(line)
    }
    c.strokeStyle='#96d7ff2e';c.lineWidth=.66;c.stroke()
    c.restore()
    for(const p of sites)project(p)
    if(layers.points){
      const radius=clamp(.47+r/900,.76,3.4)
      c.fillStyle=z>2?'#ffb755e0':'#ffb964c2'
      c.beginPath()
      for(const p of points){
        project(p)
        if(p.visible){
          c.moveTo(p.u+radius,p.v);c.arc(p.u,p.v,radius,0,2*Math.PI)
        }
      }
      c.fill()
    }
    document.getElementById('center').textContent=abs(lat).toFixed(2)+'°'+(lat<0?'S':'N')+'   '+abs(wrap(lon)).toFixed(2)+'°'+(wrap(lon)<0?'W':'E')
    document.getElementById('zoomVal').textContent=z.toFixed(1)+'×'
  }

  function draw(now){
    frame=0
    if(!canvas.isConnected||!canvas.clientWidth)return
    if(flight){
      const t=clamp((now-flight.start)/flight.duration,0,1), f=t*t*(3-2*t)
      lon=wrap(flight.x+flight.dx*f)
      lat=flight.y+flight.dy*f
      z=flight.from*Math.pow(flight.ratio,f)/(1+flight.rise*sin(Math.PI*f))
      if(t===1)flight=null
      fast=!!flight;dirty=true
    }
    if(!dirty&&now-stamp<38&&!reduce&&z<1.54){schedule(false);return}
    stamp=now
    if(dirty){cache();dirty=false}
    ctx.drawImage(background.canvas,0,0,w,h)
    if(z<1.54)instruments(ctx,cx,cy,r,now)
    const taken=[];labels=taken
    function marker(p,selected=false){
      if(!p.visible)return
      const color=selected?'#ffb453':'#69f4ff'
      const size=selected?6.3:w>600?4.7:4.1
      glow(ctx,p.u,p.v,size*3.8,selected?'#ff8322bf':'#00beffad')
      dot(ctx,p.u,p.v,size+1.7,'#021420');dot(ctx,p.u,p.v,size,color)
      dot(ctx,p.u,p.v,size-1.3,'#073046');dot(ctx,p.u,p.v,size-2.7,'#fff')
      if(selected||p===sites[0]){
        const t=reduce?.42:(now%2100)/2100
        ctx.beginPath();ctx.arc(p.u,p.v,10+12*t,0,2*Math.PI)
        ctx.lineWidth=1;ctx.strokeStyle=color;ctx.globalAlpha=1-t;ctx.stroke();ctx.globalAlpha=1
      }
    }
    function label(hit,full){
      const p=position(hit)
      if(!p.visible)return
      const title=hit.kind==='grove'?groves[hit.index].name:data.points[hit.index][3]
      ctx.font=full?'500 15px sans-serif':'13px sans-serif'
      const wide=ctx.measureText(title).width+21
      const side=p.u<cx?-1:1
      for(const [sx,dy] of [[side,-35],[side,36],[-side,-35],[-side,36],[side,-72]]){
        const x=p.u+sx*(w<500?21:34)-(sx===1?0:wide),y=p.v+dy
        if(x<4||x+wide>w-4||y<40||y>h-27)continue
        if(taken.some(b=>x<b.x+b.w+5&&x+wide+5>b.x&&abs(y-b.y)<32))continue
        if(!full&&sites.some(q=>q.visible&&q.u>x-7&&q.u<x+wide+7&&abs(q.v-y)<20))continue
        taken.push({x,y,w:wide,hit})
        ctx.strokeStyle=full?'#ffbc72':'#90e8ffad';ctx.lineWidth=1
        ctx.beginPath();ctx.moveTo(p.u,p.v);ctx.lineTo(p.u+sx*18,y)
        ctx.lineTo(x+(sx===1?0:wide),y);ctx.stroke()
        ctx.fillStyle=full?'#331c09e6':'#021628dc'
        ctx.fillRect(x,y-13,wide,26)
        ctx.fillStyle=full?'#ffbe73':'#79deff'
        ctx.fillRect(x,y-13,2,26)
        ctx.fillStyle='#f1faff';ctx.fillText(title,x+10,y+5)
        return
      }
    }
    for(const p of sites)marker(p)
    const focus=hover||active
    if(focus){marker(position(focus),true);label(focus,true)}
    if(!flight&&!pointers.size&&!fast){
      for(const i of [0,3,9,5,20,12,18,6,14,15,22,2,21,4,17,10,1,8,11,7,13,16,19]){
        if(taken.length>=(w>680?5:2))break
        if(focus?.kind!=='grove'||focus.index!==i)label({kind:'grove',index:i},false)
      }
    }
    if(flight||(!reduce&&z<1.54))schedule(false)
  }
  function schedule(rebuild=true){
    dirty ||= rebuild
    frame ||=requestAnimationFrame(draw)
  }
  function fly(x,y,to){
    clearTimeout(timer)
    const dx=wrap(x-lon)
    flight={start:performance.now(),x:lon,y:lat,dx,dy:y-lat,from:z,ratio:to/z,rise:min(z,to)-1,duration:reduce?1:650+abs(dx)*3.5}
    hover=null;schedule()
  }
  function focus(kind,index){
    active={kind,index}
    const p=position(active)
    fly(p.lon,p.lat,kind==='point'?max(6,min(32,z)):1.69)
  }
  function fit(){
    active=null;fly(101,21,1)
  }
  function layer(key,on){
    layers[key]=on
    if(key==='points'&&!on&&active?.kind==='point')active=null
    hover=null;schedule()
  }
  function zoom(factor,x=cx,y=cy,dx=0,dy=0){
    flight=null;hover=null
    const next=clamp(z*factor,1,180),gone=1-1/(next/z)
    lon=wrap(lon+((x-cx-dx)*gone-dx*z/next)/(rad*unit*z*max(.16,cos(lat*rad))))
    lat=clamp(lat-((y-cy-dy)*gone-dy*z/next)/(rad*unit*z),-88,88)
    z=next;fast=true;clearTimeout(timer)
    timer=setTimeout(()=>{fast=false;schedule()},120)
    schedule()
  }
  function hitTest(x,y,r){
    for(const b of labels)if(x>=b.x&&x<=b.x+b.w&&abs(b.y-y)<14)return b.hit
    for(const [kind,coords] of [['grove',sites],['point',points]]){
      if(kind==='point'&&!layers.points)break
      let index=-1,best=r*r
      for(let i=0;i<coords.length;i++){
        const p=coords[i]
        if(!p.visible)continue
        const d=(p.u-x)**2+(p.v-y)**2
        if(d<best){best=d;index=i}
      }
      if(index!==-1)return {kind,index}
    }
  }
  let tap
  function gesture() {
    const [a,b=a] = pointers.values()
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]
  }
  canvas.style.touchAction = 'none'
  canvas.style.cursor = 'grab'
  canvas.onwheel = e => {
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode ? .04 : .002),-.65,.65)),e.offsetX,e.offsetY)
  }
  canvas.onpointerdown = e => {
    if (e.button !== 0) return
    flight=null;fast=false
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,[e.offsetX,e.offsetY])
    tap = pointers.size===1 ? [e.offsetX,e.offsetY] : null
    canvas.style.cursor = 'grabbing'
  }
  canvas.onpointermove = e => {
    const x=e.offsetX, y=e.offsetY
    if (!pointers.has(e.pointerId)) {
      if (pointers.size || e.pointerType==='touch') return
      hover=hitTest(x,y,9)
      canvas.style.cursor=hover ? 'pointer' : 'grab'
      schedule(false)
      return
    }
    if (tap && Math.hypot(x-tap[0],y-tap[1]) < 5) return
    tap=null
    const [ox,oy,old] = gesture()
    pointers.set(e.pointerId,[x,y])
    const [nx,ny,dist] = gesture()
    zoom(old && dist ? dist/old : 1,nx,ny,nx-ox,ny-oy)
  }
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (!pointers.delete(e.pointerId)) return
    if (tap && e.type==='pointerup') {
      const hit=hitTest(e.offsetX,e.offsetY,e.pointerType==='touch' ? 16 : 9)
      if (hit) { focus(hit.kind,hit.index); select(hit) }
    }
    tap=null
    if (!pointers.size) canvas.style.cursor='grab'
  }
  canvas.onpointerleave = () => { hover=null; schedule(false) }
  resize()
  return {resize,focus,zoom,fit,layer}
}
