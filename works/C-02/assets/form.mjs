import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {fresh,loops,rim} from '../wing.mjs'
const V=(...p)=>new T.Vector3(...p),pi=Math.PI,tau=pi*2
function path3(pts,close=false){return new T.CatmullRomCurve3(pts.map(p=>V(...p)),close)}
export function swept(pts,r=.5,closed=false,n=50,k=7){return new T.TubeGeometry(path3(pts,closed),n,r,k,closed)}
function ellipse(cx,cy,z,a,b){return Array.from({length:24},(_,i)=>[cx+Math.cos(i*pi/12)*a,cy+Math.sin(i*pi/12)*b,z])}
function revolve(data,x=0,s=1){
 const p=new T.SplineCurve(data.map(a=>new T.Vector2(...a))).getPoints((data.length-1)*3)
 return new T.LatheGeometry(p,60).scale(1,1,s).translate(x,0,0)
}
function neck(profile,fac=1){
 const c=path3(profile.map(([x,y,r])=>[x,y,r])),g=new T.BufferGeometry(),pos=[],ix=[],n=(profile.length-1)*6,k=36
 for(let i=0;i<=n;i++){
  let {x,y,z:r}=c.getPoint(i/n),u=c.getTangent(i/n),l=Math.hypot(u.x,u.y)
  for(let j=0;j<k;j++){
   let a=j*tau/k,w=Math.cos(a)*r
   pos.push(x-w*u.y/l,y+w*u.x/l,Math.sin(a)*r*fac)
   let b=i*k+j,d=i*k+(j+1)%k
   if(i<n)ix.push(b,d,d+k,d+k,b+k,b)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g
}
function extr(shape,z,depth,bevel=.65){
 return new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:18}).translate(0,0,z-depth/2+bevel)
}
export function sheet(m,z,depth=3.8,bevel=.23){
 const p=loops(m).filter(l=>l.length>=3).map(l=>l.map(v=>new T.Vector2(...v)))
 let shapes=p.filter(l=>!T.ShapeUtils.isClockWise(l)).map(l=>new T.Shape(l))
 function inside(q,l){let r=false;for(let i=0,j=l.length-1;i<l.length;j=i++)if((l[i].y>q.y)!=(l[j].y>q.y)&&q.x<(l[j].x-l[i].x)*(q.y-l[i].y)/(l[j].y-l[i].y)+l[i].x)r=!r;return r}
 for(let v of p.filter(l=>T.ShapeUtils.isClockWise(l)))shapes.find(s=>inside(v[0],s.getPoints()))?.holes.push(new T.Path(v))
 if(!shapes.length)return null
 return uv(extr(shapes,z,depth,bevel))
}
function uv(g){
 const p=g.attributes.position,n=g.attributes.normal,uv=[]
 for(let i=0;i<p.count;i++){
 let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
 uv.push((x+.23*z-.086*y)/122+.42,(y+.61*z+.09*x)/104+.22)}
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g
}
export function form(){
 let parts={},part='core',put=(mat,g)=>{(parts[part+'_'+mat]??=[]).push(g)}
 function ball(m,x,y,z,r,a=r,b=r){put(m,new T.SphereGeometry(1,r>2?22:10,r>2?15:7).scale(r,a,b).translate(x,y,z))}
 function rod(m,x,y,z,r,d,axis='y',t=0){
 let g=new T.CylinderGeometry(r,r,d,40)
 if(axis=='z')g.rotateX(pi/2);if(axis=='x')g.rotateZ(pi/2);g.rotateZ(t);put(m,g.translate(x,y,z))}
 function wire(m,p,r=.32,c=false,n=54){put(m,swept(p,r,c,n))}
 function loop(m,x,y,z,a,b,r){wire(m,ellipse(x,y,z,a,b),r,true)}
 function trim(x,y,a,b,r,m='brass'){wire(m,ellipse(x,0,0,a,b).map(([x,z])=>[x,y,z]),r,true,80)}
 // Continuous vessel. Each station is [height, breast, spine, half breadth].
 const table=[
 [18.18,1,1.6,.28],[18.34,-6,10,5.1],[18.95,-14.5,17.5,11.24],[20.3,-20.6,23,16.4],
 [23.4,-25.6,30.59,21.4],[27.6,-29.3,36.55,24.6],[32.9,-31.6,41.17,26.38],
 [37.5,-32.25,43.94,27.21],[42,-31.9,44.68,27.27],[46,-31.2,44.6,26.72],[50,-29.9,43,25.31],
 [53,-28.6,40.5,23.95],[56,-26.7,37.2,22.46],[59,-23.7,33.8,20.5],[61,-20.5,29.9,18.63],
 [63,-15.9,25.1,16.51],[65,-10,23.5,15.38],[68,-6.54,22.15,14.31],[71,-5.2,21.6,13.43],
 [73,-4.8,21.42,13.25],[75,-4.25,20.55,12.5],[78.5,-4.75,21.32,13.17],[81.5,-6.52,23.1,14.84],
 [83.2,-8.45,25.15,16.8],[84.25,-10.3,26.9,18.61],[85.62,-11.1,27.72,19.42],[86.12,-10.96,27.65,19.36]]
 function dim(y){
 let n=table.findIndex(d=>d[0]>=y);n=n<0?table.length-1:Math.max(1,n)
 let p=table[Math.max(0,n-2)],a=table[n-1],b=table[n],q=table[Math.min(table.length-1,n+1)],h=b[0]-a[0],f=Math.min(1,Math.max(0,(y-a[0])/h))
 return [1,2,3].map(i=>a[i]+(b[i]-a[i])*f*f*(3-2*f)+f*(1-f)*h*((1-f)*(b[i]-p[i])/(b[0]-p[0])-f*(q[i]-a[i])/(q[0]-a[0])))
 }
 function flank(t,y,h=0){
 let [l,r,b]=dim(y);return [(l+r)/2+((r-l)/2+h)*Math.sin(t),y,(b+h)*Math.cos(t)]}
 function grid(n,k,func,flip=false){
 let g=new T.BufferGeometry(),a=[],ix=[]
 for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
 a.push(...func(i/n,j/k));let p=(n+1)*j+i
 if(i<n&&j<k)ix.push(p,p+1,p+n+2,p,p+n+2,p+n+1)}
 if(flip)ix.reverse()
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(ix);g.computeVertexNormals();return g
 }
 const side=t=>t<0?'L':'R'
 for(let s of [-1,1]){
 const label=side(s)
 for(let [kind,lo,hi,n] of [['inner',-pi/2,-1.055,12],['cheek',-1.055,1.055,52],['inner',1.055,pi/2,12]]){
 part=kind+label
 function point(u,v,r){
 let a=lo+u*(hi-lo),j=Math.min(table.length-2,Math.floor(v*(table.length-1))),t=v*(table.length-1)-j
 let y=table[j][0]*(1-t)+t*table[j+1][0]
 let x=flank(a,y,r)
 x[2]*=s;return x
 }
 const g=grid(n,92,(u,v)=>point(u,v,0),s<0)
 // analytic normals on the shared edges keep the closed shape continuous
 let norm=g.attributes.normal
 for(let j=0;j<=92;j++)for(let i=0;i<=n;i++){
 let u=i/n,v=j/92
 let p=(x,y)=>V(...point(x,Math.min(1,Math.max(0,y)),0))
 let N=p(u+.0001,v).sub(p(u-.0001,v)).cross(p(u,v+.0001).sub(p(u,v-.0001))).normalize().multiplyScalar(s)
 norm.setXYZ(j*(n+1)+i,N.x,N.y,N.z)}
 put('walnut',g)
 let wall=(u,v)=>point(u,v,-Math.min(2.15,v*155))
 put('heart',grid(n,69,wall,s>0))
 for(let x of [0,1])put('edge',grid(1,92,(u,v)=>point(x,v,-u*Math.min(2.15,v*155)),(x===0)===(s===1)))
 }
 }
 part='core'
 put('walnut',revolve([[17.38,85.6],[18.2,86.41],[19.23,86.22],[19.58,85.76],[19.3,85.39],[18.68,85.31],[17.38,85.6]],8.33))
 put('edge',revolve([[.05,71],[9,70.8],[10.1,74],[10.7,79.4],[13.6,82.4],[17.5,85.75],[18,86.32]].reverse(),8.33))
 // Four groups of mouldings. A bead ring follows the curve of the shoulder.
 function band(y,h=.23,m='heart',out=.065){
 let p=Array.from({length:72},(_,i)=>flank(tau*i/72,y,out))
 wire(m,p,h,true,136)}
 for(let [y,r,k] of [[72,.47],[71.45,.14,'gold'],[70.9,.23],[69.9,.21],[64.5,.5],[63.98,.17,'silver'],[63.4,.32],[62.9,.18],[59.8,.29],[59.19,.19,'brass'],[58.6,.39],[52.5,.42],[51.9,.17,'gold'],[51.27,.27],[50.87,.13]])band(y,r,k||'heart')
 const beads=(t,y,z,r,mat='brass')=>ball(mat,...flank(t,y,z),r)
 function rosette(t,y,R){
 let [l,d,b]=dim(y),u=(d-l)*.5,scale=Math.hypot(u*Math.cos(t),b*Math.sin(t))
 beads(t,y,.21,R*.53,'heart')
 for(let j=0;j<6;j++){let a=j*tau/6
 beads(t+Math.cos(a)*R*.74/scale,y+R*.70*Math.sin(a),.38,R*.34,j%2?'brass':'silver')}
 beads(t,y,.72,R*.365,'gold')
 }
 for(let j=0;j<17;j++)rosette(j*tau/17+.035,55.56,1.45)
 for(let j=0;j<13;j++)rosette(j*tau/13+.03,67.43,1.13)
 for(let j=0;j<92;j++)beads(tau*j/92,53.29,.24,.245,'brass')
 for(let s of [-1,1]){
 // shoulder bands stop at the forward edge of the wing
 for(let [y,h] of [[48.5,.28],[42.5,.23],[41.85,.39],[35.55,.33],[34.9,.23],[34.28,.17]]){
 let a=Array.from({length:24},(_,i)=>flank(-pi/2+.82*i/23,y,.16))
 wire(h<.3?'brass':'heart',a.map(([x,y,z])=>[x,y,z*s]),h,false,40)}
 }
 for(let t of [-1.46,-1.12,-.79,-1.99,-2.36]){
 for(let y of [38.8,45.58])rosette(t,y,1.2)}
 // Narrow folding bail with worn two-tier hinge lugs and animal-finials.
 const bar=[[-9.75,85.7,0],[-9.66,96,0],[-8.3,103.5,0],[-5.51,107.1,0],[-1,109.1,0],[7.7,110.09,0],[15.5,110.11,0],[20.91,109.18,0],[24.6,105.5,0],[26.05,98.3,0],[26.1,86,0]]
 put('heart',new T.TubeGeometry(path3(bar),84,1.81,16,false))
 for(let s of [-1,1]){
 wire('brass',bar.map(([x,y])=>[x,y,s*1.79]),.19,false,94)
 let x=8.14+18.0*s
 for(let z of [-3.28,3.28]){
 let h=new T.Shape();h.moveTo(x-1.64,84);h.lineTo(x-1.6,90);h.quadraticCurveTo(x,94,x+1.6,90);h.lineTo(x+1.64,84);h.closePath()
 put('heart',extr(h,z,2.02,.29))
 }
 rod('brass',x,89.66,0,1.18,10.24,'z')
 for(let z of [-5.23,5.23])ball('silver',x,89.66,z,.8,.8,.37)
 const P=(a,y,z=0)=>[x+a*s,y+2.05+.42*s,z]
 rod('walnut',x+s*3.85,88.49,0,1.68,8.16)
 ball('heart',...P(4.34,90.4),2.9,2.51,2.79)
 ball('walnut',...P(7,90.77),2.95,1.9,2.08)
 wire('heart',[P(6.3,91.4),P(9.37,90.7),P(9.79,89.1),P(9.4,88.31)],.92)
 for(let z of [-1,1]){
 ball('brass',...P(6.53,91.4,1.98*z),.49)
 wire('brass',[P(2.54,89.2,1.38*z),P(3.92,91.2,2.49*z),P(5.18,92.73,1.28*z)],.38)}
 ball('heart',...P(4,82.55),4.22,.54,2.62)
 }
 // Neck. The central spline runs from the base of the throat into the cheeks.
 part='head'
 let throat=[[-17.28,52,8.28],[-17.71,57.8,8.21],[-16.25,64.1,6.94],[-15.17,70.81,6.46],[-15.45,73.98,6.16],[-18.25,76.4,6.29],[-22.6,76.5,6.37],[-30.3,74.93,6.68],[-34.4,74.8,6.24],[-39,75.89,6.68],[-43.96,79.11,7.61],[-46.52,79.48,6.62],[-49.47,80.92,4.2],[-50.4,81.65,2.25]]
 put('walnut',neck(throat,1.07))
 function collar(x,y,t,r,w=.29,m='heart'){
 let p=ellipse(0,0,0,r,r*1.07).map(([a,z])=>[x+a*Math.cos(t),y+a*Math.sin(t),z]);wire(m,p,w,true,48);return p}
 for(let [x,y,a,r,h,k] of [[-17.09,60.1,-.29,8.29,.43],[-16.83,61,-.29,8.13,.24,'brass'],[-16.5,62.05,-.29,7.94,.31],[-23.24,76.38,1.39,6.8,.49],[-24,76.29,1.38,6.81,.19,'gold'],[-24.57,76.17,1.38,6.75,.31],[-30.75,74.9,1.43,6.97,.28],[-31.39,74.78,1.43,6.78,.25,'brass'],[-32,74.76,1.43,6.66,.32],[-35,74.83,1.68,6.52,.39],[-36.1,75.14,1.75,6.66,.23,'silver']]){
 collar(x,y,a,r,h,k)}
 for(let [x,y,t,r] of [[-27.71,75.5,1.4,6.9],[-18,56.64,-.23,8.49]]){
 let dots=collar(x,y,t,r,.13,'brass')
 dots.forEach((p,i)=>ball(i%3?'brass':'gold',...p,i%3?.46:.72))}
 // Hollow slant-cut spout, open down its axis.
 const tip=V(-64.14,91.46,0),dir=V(-.847,.532,0),up=V(.532,.847,0)
 const B=(d,y,z)=>tip.clone().addScaledVector(dir,-d).addScaledVector(up,y).add(V(0,0,z)).toArray()
 function bill(d,t,h=0,inside=1){
 let a=t*tau,c=Math.cos(a),b=Math.sin(a),e=x=>Math.sign(x)*Math.abs(x)**.73
 return B(d,e(c)*(3.39+d*.046+h)*inside,e(b)*(2.97+.038*d+h)*inside)}
 put('walnut',grid(48,9,(t,d)=>bill(20*d,t),false))
 put('onyx',grid(48,1,(t,d)=>bill(13*d,t,0,.57),true))
 put('heart',grid(48,1,(t,d)=>bill(0,t,0,.57+.43*d),false))
 for(let [x,r,k] of [[.27,.32,'brass'],[1,.14,'silver'],[11,.17,'gold'],[12.1,.39,'heart'],[14,.38,'heart'],[14.8,.22,'brass']])
 wire(k,Array.from({length:32},(_,i)=>bill(x,i/32,.07)),r,true,48)
 for(let s of [-1,1]){
 for(let a of [1,-1])wire('brass',[B(1.1,1.8*a,2.68*s),B(5.2,2*a,2.98*s),B(11.18,2.05*a,3.17*s)],.16)
 wire('gold',[[2.9,.5],[4,-.45],[5.7,.46],[6.9,-.48],[8.6,.46],[9.3,0]].map(([d,y])=>B(d,y,(3.03+.039*d)*s)),.18)
 let x=-44.99,y=82.56
 ball('heart',x,y,6.54*s,3.4,3.01,1.43)
 loop('brass',x,y,7.79*s,2.29,2.11,.27)
 ball('gold',x,y,7.98*s,1.57,1.51,.59)
 ball('onyx',x-.27,y+.16,8.49*s,.64,.69,.24)
 wire('brass',[[-49.26,82.3,4.49*s],[-45.4,84.06,5.46*s],[-42.5,83.6,5.3*s],[-39.2,80.8,5.02*s],[-37.5,79.3,5.57*s]],.26)
 wire('heart',[[-48.66,78.65,5.02*s],[-45.41,75.41,6.36*s],[-42.56,74.65,7.07*s],[-40.03,76.21,7.04*s],[-40.33,78.19,7.07*s],[-41.69,78.56,7.32*s]],.43)
 }
 // Paired shanks. Toes joined by a thin, scalloped web.
 part='core'
 for(let s of [-1,1]){
 let x=4.24,z=12.28*s
 let g=revolve([[.1,1.23],[5.71,1.64],[4.8,2.52],[3.34,4.47],[2.84,9.42],[2.91,13.88],[3.49,17.32],[4.56,22.2],[.11,22.61]],x)
 put('walnut',g.translate(0,0,z))
 for(let [y,r,w] of [[9.38,3.49,.86],[10.28,3.51,.64],[16.22,3.49,.43]]){
 rod('heart',x,y,z,r,w)
 wire('brass',ellipse(x,0,0,r,r).map(([x,v])=>[x,y+.16,v+z]),.12,true,42)}
 let web=new T.Shape()
 web.moveTo(16,.2);web.quadraticCurveTo(12,2,6,2.66);web.quadraticCurveTo(3,4,-8,8.94);web.quadraticCurveTo(-8.3,4.66,-10.8,3.01);web.lineTo(-13.47,.09);web.quadraticCurveTo(-8.43,-3.17,-7.18,-7.37);web.quadraticCurveTo(1,-4,6,-2.27);web.quadraticCurveTo(13,-1.3,16,.2)
 put('heart',extr(web,0,1.55,.33).rotateX(-pi/2).translate(0,.775,z))
 for(let [u,v] of [[-8.15,-8.6],[-13.48,0],[-7.2,7.6],[15.51,0]]){
 wire('walnut',[[4.01,4.58,z],[3+(u-3)*.22,2.8,z+v*.22],[3+(u-3)*.73,1.98,z+v*.73],[u,1.03,z+v]],.84,false,26)}
 }
 // Broad, lobed and fluted fan. Do not extrude a flat paddle.
 const back=[[32.45,41.05,5.1],[38.2,46.22,7.21],[45.69,52.39,8.21],[51.27,56.56,8.28],[56.44,60.92,7.11],[61.43,64.66,5.23],[63,65.54,3.26],[63.48,66.86,.03]]
 put('walnut',neck(back,1.44))
 for(let s of [-1,1]){
 let feather=(pts,r,k)=>wire(k,pts.map(([x,y,z])=>[x,y,z*s]),r)
 feather([[37,46,6.51],[44.5,52.93,11.17],[52.1,58.11,11.78],[60.3,63.45,8.8],[63.22,65.1,4.1]],1.36,'walnut')
 feather([[36.6,48.1,5.1],[42.2,55.26,8.78],[48.6,61.16,9.22],[55.13,65.75,7.3],[60.65,68.11,3.1]],1.28,'walnut')
 feather([[37.5,45.8,6.9],[45.86,51,11.93],[54.8,56.11,10.8],[60.41,59.79,6.27]],.87,'heart')
 for(let k=0;k<5;k++){
 let t=(-.9+k*.41)
 let c=path3(back),a=[]
 for(let j=0;j<=26;j++){
 let r=.12+j*.029,{x,y,z}=c.getPoint(r),u=c.getTangent(r),l=Math.hypot(u.x,u.y)
 a.push([x+Math.sin(t)*z*u.y/l,y-Math.sin(t)*z*u.x/l,z*Math.cos(t)*1.44])}
 feather(a,.165,k===1||k===3?'brass':'heart')
 }}
 // Flush feather boss. Gold and pale metal threads sit just proud of the ground.
 for(let s of [-1,1]){
 part='relief'+side(s)
 function skin(a,y,h=0){
 const f=(a+.65)/1.71,bump=1.49*Math.exp(-(((a+.21)/.39)**2+((y-35)/10.7)**2))
 let p=flank(a,y,.24+bump+h);p[2]*=s;return p}
 function surface(u,v,h){
 let t=(1-Math.cos(pi*u))/2,k=Math.pow(Math.max(0,4*t*(1-t)),.52)
 let mid=35.8+5.8*t+1.85*t*t
 let a=-.64+1.76*t,y=mid+Math.pow(k,.76)*(v<.5?(v*2-1)*(12.5+5.1*t):(v*2-1)*(14.8-6.2*t))
 return skin(a,y,h)}
 put('walnut',grid(64,24,(u,v)=>surface(u,v,.17),s<0))
 put('heart',grid(40,18,(u,v)=>surface(u,v,-.65),s>0))
 for(let v of [0,1]){
 put('heart',grid(64,1,(u,r)=>surface(u,v,-.65+.82*r),(v==0)===(s<0)))
 wire('heart',Array.from({length:58},(_,i)=>surface(.004+i*.992/57,v,.04)),.37,false,84)
 wire('brass',Array.from({length:56},(_,i)=>surface(.07+i*.86/55,v?.953:.058,.24)),.147,false,72)}
 function inlay(p,r=.247,k='gold'){
 let f=path3(p.map(([a,y])=>[(a>.10?a:a*.873+.013)*36,y,0])),a=[]
 for(let i=0;i<44;i++){let o=f.getPoint(i/43);a.push(skin(o.x/36,o.y,.32))}
 wire(k,a,r,false,62)}
 inlay([[-.385,28.8],[-.442,31.84],[-.441,36.91],[-.37,40.88],[-.24,42.93],[-.134,42.73],[-.048,40.41],[-.017,36.87],[-.058,33.92],[-.15,33.01],[-.202,34.5],[-.20,36.12]],.275)
 inlay([[-.245,26.94],[-.097,27.58],[.013,29.93],[.071,33.96],[.056,40.1],[-.016,43.1],[-.153,45.48]],.248,'silver')
 inlay([[-.53,29.5],[-.586,33.28],[-.57,39.3],[-.409,44.67],[-.253,46.58],[-.102,46.17],[.046,43.38],[.119,38.5],[.131,33.9],[.047,29.56],[-.085,26.71],[-.224,25.89],[-.414,27.13],[-.53,29.5]],.43,'heart')
 inlay([[-.576,40.1],[-.503,44.5],[-.395,46.75],[-.329,46.69],[-.393,44.95],[-.443,45.2]],.29)
 inlay([[.236,44.9],[.313,46.65],[.475,44.37],[.626,40.86],[.611,39.25],[.475,35.6],[.281,32.99],[.207,33.94]],.314)
 inlay([[.36,47.5],[.57,45.3],[.805,41.09],[.685,37.3],[.524,34.3],[.26,30.66]],.174,'silver')
 inlay([[.51,48.3],[.794,45.73],[1,42.34],[.92,38.6],[.757,35.8],[.58,32.68]],.217)
 inlay([[.147,36.7],[.115,39.35],[.17,41.65],[.245,42.17],[.282,40.99]],.26,'silver')
 ball('brass',...skin(.4,39.15,.42),.87)
 // The cut-away engineering plate is a separate interchangeable part, aligned to the same latch.
 part='wing'+side(s)
 put('walnut',sheet(fresh(),27*s,3.25))
 wire('brass',rim.filter((p,i)=>i%6===0).map(p=>[...p,28.63*s]),.19,true,164)
 part='cap'+side(s)
 rod('heart',-14,33,26.1*s,3.44,4.3,'z');rod('gold',-14,33,28.49*s,2.71,.81,'z');rod('onyx',-14,33,28.87*s,1.28,.25,'z')
 }
 let out={}
 for(let [id,gs]of Object.entries(parts)){
 let g=mergeVertices(uv(mergeGeometries(gs.map(g=>(g.index?g.toNonIndexed():g).deleteAttribute('uv')))),.0001)
 out[id]=g
 }
 // Calibrate the four extremal stations without moving the mechanical pivots.
 let box=new T.Box3()
 for(let g of Object.values(out)){g.computeBoundingBox();box.union(g.boundingBox)}
 for(let g of Object.values(out)){
 let p=g.attributes.position
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
 if(x<-59)p.setX(i,-59+(x+59)*7/(-box.min.x-59))
 if(x>56)p.setX(i,56+(x-56)*10/(box.max.x-56))
 if(y>105)p.setY(i,105+(y-105)*7/(box.max.y-105))
 p.setZ(i,z*29/(z<0?-box.min.z:box.max.z))
 }
 g.computeBoundingBox()
 }
 return out
}
