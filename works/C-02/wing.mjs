// Sheet coordinates in mm, origin at bottom left (screen Y is flipped at paint).
export const W=312,V=184,h=.25,X=-27,Y=18,N=W*V
export const xy=i=>[X+(i%W+.5)*h,Y+((i/W|0)+.5)*h]
function spline(pts,cyc=false){
 let a=[],n=pts.length,p=i=>cyc?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))]
 for(let i=0;i<n-(cyc?0:1);i++)for(let k=0;k<80;k++){
 let t=k/80;a.push([0,1].map(j=>{let [b,c,d,e]=[p(i-1),p(i),p(i+1),p(i+2)].map(u=>u[j]);return c+.5*t*(d-b+t*(2*b-5*c+4*d-e+t*(-b+3*c-3*d+e))) }))}return a
}
export const rim=spline([[-22,37],[-17,48],[-5,52],[16,52],[32,55],[45,60],[42,50],[31,37],[16,28],[0,24],[-13,26]],true)
const scroll=spline([[-21,39],[-14,40],[-9,44],[0,45],[6,41],[6,35],[2,32.8],[-3,33],[-5,36],[-4,39],[-1,39]])
const plume=spline([[10,52],[17,49],[22,44],[20,39],[14,37],[12,41],[14,43]])
const stem=spline([[12,27],[19,32],[27,39],[34,49],[39,51],[44,54]])
export function brush(mask,x,y,r,val=0){
 for(let j=Math.max(0,Math.floor((y-r-Y)/h));j<Math.min(V,(y+r-Y)/h);j++)
 for(let i=Math.max(0,Math.floor((x-r-X)/h));i<Math.min(W,(x+r-X)/h);i++)
 if((X+h*(i+.5)-x)**2+(Y+h*(j+.5)-y)**2<=r*r)mask[j*W+i]=val
}
export function fresh(){
 let m=new Uint8Array(N)
 for(let [pts,r] of [[rim,2.15],[scroll,2.05],[plume,2.05],[stem,2.02],[[[-14,33]],5.5],[[[-20,34]],2.45]]){
 for(let p of pts)brush(m,...p,r,1)}
 return m
}
export function breakBridge(m){brush(m,-10.5,43.5,3)}
export function bfs(m){
 let tag=new Int32Array(N),sizes=[0],q=new Int32Array(N),root=0
 for(let i=0;i<N;i++)if(m[i]&&!tag[i]){
  let k=sizes.length,t=0,b=1;q[0]=i;tag[i]=k
  while(t<b){let j=q[t++]
   for(let u of [j+1,j-1,j+W,j-W])if(m[u]&&!tag[u]&&(!(Math.abs(u-j)===1)||Math.floor(u/W)===Math.floor(j/W))){tag[u]=k;q[b++]=u}}
  sizes.push(b);if(b>sizes[root])root=k
 }
 return {tag,root,count:sizes.length-1,sizes}
}
// Lower envelope of parabolas, with nearest exterior pixel retained.
export function edt(m){
 let d=Float64Array.from(m,c=>c?1e8:0),site=Int32Array.from(m,(_,i)=>i)
 const n=Math.max(W,V),z=new Float64Array(n+1),v=new Int32Array(n),f=new Float64Array(n),id=new Int32Array(n)
 function line(start,stride,len){
  for(let j=0,i=start;j<len;j++,i+=stride){f[j]=d[i];id[j]=site[i]}
  let k=0;v[0]=0;z[0]=-Infinity;z[1]=Infinity
  for(let j=1;j<len;j++){
   let s;do{let a=v[k];s=((f[j]+j*j)-(f[a]+a*a))/(2*(j-a));if(s>z[k])break;k--}while(k>=0)
   v[++k]=j;z[k]=s;z[k+1]=Infinity
  }
  k=0;for(let j=0,i=start;j<len;j++,i+=stride){while(z[k+1]<j)k++;let a=v[k];d[i]=f[a]+(j-a)**2;site[i]=id[a]}
 }
 for(let y=0;y<V;y++)line(y*W,1,W)
 for(let x=0;x<W;x++)line(x,W,V)
 return {d,site}
}
export function inspect(m,safe=2.6){
 let b=bfs(m),{d,site}=edt(m),danger=new Uint8Array(N),min=Infinity,weak=0
 for(let i=0;i<N;i++)if(m[i]){
 if(b.tag[i]!==b.root){danger[i]=2;continue}
 for(let j of [i+1,i+W]){
 if(!m[j])continue
 let a=site[i],c=site[j],dx=a%W-c%W,dy=(a/W|0)-(c/W|0)
 let span=Math.hypot(dx,dy)
 let dot=(a%W-i%W)*(c%W-j%W)+((a/W|0)-(i/W|0))*((c/W|0)-(j/W|0));if(dot>-.84*Math.sqrt(d[i]*d[j]))continue
 if(span<1.96*Math.sqrt(Math.max(d[i],d[j]))-.05||span<2)continue
 let width=(span-1)*h
 if(width<min)min=width
 if(width<safe){weak++;brush(danger,...xy(i),safe*.55,1)}
 }}
 for(let i=0;i<N;i++)if(!m[i])danger[i]=0
 return {...b,d,danger,min:Number.isFinite(min)?min:0,weak,alarm:weak>0||b.count!==1||!Number.isFinite(min)}
}
// Trace the oriented boundary between filled and empty cells. Smooth the laser tool path.
export function loops(m){
 let e=new Map(),w=W+1
 function add(u,v){let a=e.get(u)||[];a.push(v);e.set(u,a)}
 for(let i=0;i<N;i++)if(m[i]){
 let u=i+(i/W|0)
 if(!m[i-W])add(u,u+1);if(!m[i+1])add(u+1,u+w+1)
 if(!m[i+W])add(u+w+1,u+w);if(!m[i-1])add(u+w,u)}
 let out=[]
 while(e.size){
 let u=e.keys().next().value,t=u,p=[]
 do{p.push([X+t%w*h,Y+(t/w|0)*h]);let a=e.get(t);if(!a)break;let k=a.pop();if(!a.length)e.delete(t);t=k}while(t!==u)
 if(p.length<6)continue
 let n=p.length,r=n<30?1:3
 for(let s=0;s<2;s++)p=p.map((_,i)=>[0,1].map(j=>{let v=0;for(let k=-r;k<=r;k++)v+=p[(i+k+n)%n][j];return v/(r*2+1)}))
 out.push(p.filter((_,i)=>!(i%r)))
 }return out
}
