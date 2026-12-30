/* 毫米制正交投影。壳体网格、装配占位与标注分别绘制。 */
;(function(){
const PI=Math.PI,cs=Math.cos,sn=Math.sin
const poly=(p,f,s='#244f88',w=.95,attrs='')=>'<polygon points="'+p.map(a=>a.slice(0,2).map(x=>x.toFixed(2)).join(',')).join(' ')+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round" '+attrs+'/>'
const line=(p,c,w=1,d='')=>'<polyline stroke-linecap="round" stroke-linejoin="round" points="'+p.map(a=>a.slice(0,2).map(x=>x.toFixed(2)).join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+d+'"/>'
const mix=(x,y,t)=>x+(y-x)*t
const norm=(p)=>Math.hypot(...p)||1
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const ink='#1e4b8f',deep='#153465',frost='#eff7ff',ice='#bbd5f3',orange='#f29d44'
function model(opt={}){
 const {yaw=-27,pitch=14,wire=false,inside=false,part=-1,pet=false,plain=false}=opt
 const ya=yaw*PI/180,el=pitch*PI/180,S=inside?6.18:8.9
 const view=([x,y,z])=>{
   let X=x*cs(ya)+z*sn(ya),Z=z*cs(ya)-x*sn(ya)
   return [400+X*S, (inside?300:310)-S*((y-(inside?23:22))*cs(el)-Z*sn(el)),(y-22)*sn(el)+Z*cs(el)]
 }
 let shell=[],internals=[],wireShell=[],now=shell,offset=0
 const shade=(hex,t)=>{let k=parseInt(hex.slice(1),16);return 'rgb('+[16,8,0].map((n,i)=>{let a=(k>>n)&255;return Math.round(Math.max(5,Math.min(255,t<0?mix(a,[40,90,157][i],-t):mix(a,255,t))))}).join(',')+')'}
 function mesh(verts,faces,center,color,edges=1,bias=0){
    const v=verts.map(view),list=[]
    for(let face of faces){
      let points=face.map(i=>v[i]),q=face.map(i=>verts[i]),normal=cross(sub(q[1],q[0]),sub(q[2],q[0]))
      let sign=normal.reduce((s,n,i)=>s+n*(q[0][i]-center[i]),0)<0?-1:1
      normal=normal.map(n=>n*sign/norm(normal))
      let [x,y,z]=normal,X=x*cs(ya)+z*sn(ya),Z=z*cs(ya)-x*sn(ya),Y=y*cs(el)-Z*sn(el),D=Z*cs(el)+y*sn(el)
      if(D<-.005)continue
      let l=-X*.49+Y*.74+D*.42,sh=Math.max(-.60,Math.min(.44,(l-.55)*.53))
      let clr=shade(color,sh)
      let st=edges===0?clr:(edges===2?ink:wire?ink:shade(color,sh-.15))
      let sw=edges===0?.9:edges===2?1.5:wire?1.12:1.05
      list.push(poly(points,wire&&now===shell&&edges!==0?'#f3f9ff':clr,st,sw))
      if(inside&&now===shell&&edges!==0)wireShell.push(poly(points,'none',part===5?'#ea862e':ink,part===5?2.25:1.1))
    }
    let a=Array.from(v).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    function hull(seq){let h=[];for(let p of seq){while(h.length>1&&cross(sub(h.at(-1),h.at(-2)),sub(p,h.at(-1)))[2]<=0)h.pop();h.push(p)}return h.slice(0,-1)}
    let outline=hull(a).concat(hull([...a].reverse()))
    let border=edges===0?'':poly(outline,'none',ink,edges===2?2.1:1.45)
    now.push([view(center)[2]+bias+offset,list.join('')+border])
 }
 function box(center,size,color,bias=0,e=2){
  let v=[];for(let z of [-1,1])for(let y of [-1,1])for(let x of [-1,1])v.push(center.map((k,i)=>k+[x,y,z][i]*size[i]/2))
  mesh(v,[[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[1,3,7,5],[0,2,6,4]],center,color,e,bias)
 }
 function shape(c,rx,ry,rz,col,pow=.72,n=12,edge=1,bias=0){
   const v=[],f=[],levels=[[-1,.34],[-.78,.76],[-.38,.97],[.25,1],[.69,.85],[.94,.53],[1,.26]]
   const sp=x=>Math.sign(x)*Math.pow(Math.abs(x),pow)
   for(let j=0;j<levels.length;j++)for(let i=0;i<n;i++){
    let t=(i+.5)*PI*2/n;v.push([c[0]+rx*levels[j][1]*sp(cs(t)),c[1]+ry*levels[j][0],c[2]+rz*levels[j][1]*sp(sn(t))])
    if(j>0){let k=i+j*n,m=(i+1)%n+j*n;f.push([k,m,m-n,k-n])}
   }
   f.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i+n*(levels.length-1)))
   mesh(v,f,c,col,edge,bias)
 }
 function lens(c,r,h,col,edge=0,bias=0,ry=1){
    let v=[],f=[],n=36
    for(let j of [-1,1])for(let i=0;i<n;i++){
      let t=i*2*PI/n;v.push([c[0]+r*cs(t),c[1]+r*sn(t)*ry,c[2]+j*h/2])
      if(j>0){let m=(i+1)%n;f.push([i,m,n+m,n+i])}
    }
    f.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i+n))
    mesh(v,f,c,col,edge,bias)
 }
 function edge(p,c=ink,w=1,bias=2,d=''){
    let pts=p.map(view)
    now.push([pts.reduce((a,v)=>a+v[2],0)/pts.length+bias+offset,line(pts,c,w,d)])
 }
 function jewel(coords,c,col,bias=0){
    if(cs(ya)<-.12)return
  let pts=coords.map(view)
  now.push([view(c)[2]+bias+offset,poly(pts,col,ink,1.25)])
 }
 let dy=pet?-2:0
 // 石座、背甲与收卷尾
 shape([0,3,-2],36,3,29,deep,.47,16,1,0)
 shape([0,5.2,-2],36.5,2.2,29.6,orange,.47,16,1,.4)
 shape([0,15,-6],36,10,26,ice,.70,14)
 shape([0,24,-11],31,14,21,frost,.78,14)
 for(let s of [-1,1]){
   shape([s*31,13,-6],7.2,9,14,'#cfdef2',.76,10,1,2)
   shape([s*26,8.5,18],9.8,7,11,'#ffffff',.70,10,1,9)
   for(let j of [-1,0,1])shape([s*26+j*4.9,5.7,26.2-Math.abs(j)],2.9,3.9,5.1,'#eaf3fe',.80,8,1,13)
   for(let j=0;j<3;j++){
     const x=s*(33+j*.5)
     edge([[x,13+j*2,10],[s*36,14+j*2,7],[s*36.7,15+j*2,4]],deep,2.2,8)
   }
 }
 for(let j=0;j<4;j++)shape([0,37.2-j*2.2,-11-j*5.1],7.9-j*.7,3.9,5.2,j===1?orange:ice,.66,8)
 // 额壳和残留鬃脊
 shape([0,26+dy,10],30,17,19.6,'#f3f8ff',.56,16,1,0)
 for(let s of [-1,1]){
   let ear=[[s*10,38+dy,10],[s*25.5,52+dy,6],[s*28,50+dy,3],[s*30,34+dy,1],[s*25,32+dy,14],[s*17,41+dy,16],[s*27,47+dy,-5],[s*14,35+dy,-2]]
   mesh(ear,[[0,1,5],[1,2,4,5],[2,3,4],[0,5,4],[1,6,2],[6,3,2],[0,7,6,1],[6,7,3],[3,7,0,4]],[s*23,40+dy,6],'#d1e7fc',2,3)
   jewel([[s*17,40+dy,16.4],[s*25.4,49.8+dy,9],[s*26.6,37+dy,15],[s*24,36+dy,17]],[s*22,41+dy,14],wire?'#f7fbff':orange,5)
   edge([[s*21,40+dy,17],[s*24.6,45+dy,13],[s*24,40+dy,17]],ink,1.1,6)
   shape([s*28,25+dy,6],5,9,9,'#a8c9ed',.64,10,1,4)
   shape([s*28.8,23+dy,12],4.7,6.8,7,'#e8f3ff',.76,9,1,5)
   for(let j=0;j<3;j++)edge([[s*32.8,21+dy+1.55*j,14.8],[s*33.1,22+dy+1.55*j,10]],ink,1.8,11)
 }
 // 眉骨和眼眶
 for(let s of [-1,1]){
   let x=s*12.6,y=26+dy
   shape([x,y,22.3],13,12.8,6.1,'#d9eafd',.80,12,1,3)
   lens([x,y,26.3],10.36,3.6,'#8db3df',2,4)
   lens([x,y,28.35],9.41,.9,orange,2,4.5)
   lens([x,y,29.1],8.51,.91,'#142e53',2,4.8)
   if(!pet){
     lens([x,y,29.8],7.57,.32,'#0e233f',0,5)
     lens([x-.25,y,30.1],4.7,.16,'#25578f',0,5.6)
     lens([x-.25,y+.5,30.3],4.07,.14,'#0c1c37',0,6)
     lens([x-2.22,y+2.55,30.48],2.07,.12,'#ffffff',0,9)
     lens([x+2.45,y-1.5,30.53],.83,.1,'#c9efff',0,9)
     edge(Array.from({length:19},(_,i)=>[x+6.9*cs(3.91+i*.078),y+6.9*sn(3.91+i*.078),30.6]),'#80c7ff',1.85,10)
   } else edge([[x-5,y-1,30.5],[x-2,y+1,30.5],[x+2,y+1,30.5],[x+5,y-1,30.5]],wire?ink:'#ffffff',4.5,7)
   jewel([[s*1.6,y+10,28],[s*7,y+15,21.5],[s*19,y+15.1,18],[s*27,y+9.4,18],[s*18,y+11,26],[s*9,y+10.7,27]],[s*12,y+12,24],wire?'#fff':'#f6fbff',10)
   edge([[s*1.5,y+10.2,28],[s*11,y+13,24.3],[s*21,y+13.2,21.7]],'#7a9fcf',1.65,13)
 }
 for(let s of [-1,1])shape([s*3.6,16.5+dy,27],5.5,4.1,4.8,'#ffffff',.78,10,1,12)
 jewel([[-3,19.7+dy,32],[0,20.6+dy,32],[3,19.7+dy,32],[0,17.3+dy,32]],[0,19+dy,32],deep,16)
 edge([[0,17.3+dy,32],[0,15.8+dy,32]],ink,1.75,16)
 for(let s of [-1,1])edge([[0,15.8+dy,32],[s*1.6,14.88+dy,32],[s*3.5,15.4+dy,32]],ink,1.8,16)
 // 额心榫与底座指示
 jewel([[-3.4,37+dy,25],[0,41+dy,22.8],[3.4,37+dy,25],[0,33.7+dy,28.2]],[0,37+dy,26],wire?'white':orange,13)
 edge([[-4,5.5,28],[4,5.5,28]],'#fdaf54',3.25,13)
 if(inside){
   now=internals
   function tint(id,col){return part===id?'#ffa043':col}
   // 爆炸模式偏移只服务于阅读
   if(part===6)box([0,48,8],[16,1,10],orange,9)
   box([0,-6,-2],[53,4,38],tint(4,'#7d9cc4'))
   box([0,5,-7],[34,8,23],tint(3,'#bdd9f2'))
   for(let j=0;j<6;j++)edge([[-14+j*5,9.15,-17],[-14+j*5,9.15,2]],ink,1,7)
   box([0,21,0],[43,2.1,25],tint(0,'#709bd9'),3)
   box([-8,24,-2],[17,4,16],tint(0,'#dbe6f7'),5)
   for(let s of [-1,1])for(let j=0;j<12;j++)box([-18+j*3.2,22.5,s*10.4],[1.05,.7,2.35],orange,8,1)
   for(let j=0;j<4;j++)box([8+j*2.7,23,3],[1.5,1.5,4],deep,7,1)
   box([18,33,-9],[13,17,18],tint(2,'#9fbfe4'),5)
   box([18,42,-10],[18,2,6],orange,8)
   for(let s of [-1,1]){
     lens([s*13,42,29],11,5,tint(1,'#add5f9'),2,4)
     lens([s*13,42,32],9.5,.8,tint(1,deep),2,5)
     lens([s*13-1.5,43.2,32.6],4.3,.35,'#59a2dc',1,6)
     lens([s*13-2.6,45,33],1.87,.2,'#ffffff',0,7)
     edge([[s*13,33,26],[s*13,19,26],[s*13,19,13],[s*13,22,10]],orange,5.2,15)
     edge([[s*22,-3,-15],[s*22,45,-15]],ink,1,9,'4 5')
   }
 }
 let paint=l=>l.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('')
 const ground=view([0,0,0])[1]
 let base=plain?'':'<ellipse cx="400" cy="'+ground+'" rx="'+S*31+'" ry="'+S*9+'" fill="#25568d" opacity=".19" style="filter:blur(12px)"/>'
 let vis=inside?'<g opacity=".26">'+wireShell.join('')+'</g>'+paint(internals):paint(shell)
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 590" role="img" aria-label="檐兽三维装配示意">'+base+vis+'</svg>'
}
window.Model=model
})()
