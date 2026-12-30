const M=Math,{sin,cos,exp,PI,sqrt,abs,max,min}=M
const mix=(a,b,t)=>a+(b-a)*t,cl=x=>min(1,max(0,x)),smooth=x=>cl(x)**2*(3-2*cl(x)),ease=(x,a,b)=>smooth((x-a)/(b-a)),fract=x=>x-M.floor(x),rnd=x=>fract(sin(x*874.2+15.41)*43758.553)
let data=new Float32Array(4.2e6),idx;
function tri(a,b,c){data.set(a,idx);data.set(b,idx+8);data.set(c,idx+16);idx+=24}
function grid(id,n,m,fn){
 let last=[],curr=[]
 for(let j=0;j<=m;j++){
  curr=[]
  for(let i=0;i<=n;i++){
   let u=i/n,w=j/m,o=fn(u,w,i,j),a=[o[0],o[1],o[2],id,o[3]??u,o[4]??w,o[5]??1,o[6]??0]
   curr.push(a)
   if(i&&j){tri(last[i-1],curr[i-1],a);tri(last[i-1],a,last[i])}
  }
  last=curr
 }
}
function wire(id,cnt,fn,width,flat=0){
 grid(id,cnt,1,(u,v)=>{
 let a=fn(u),b=fn(u+.0001),x=b[0]-a[0],y=b[flat?2:1]-a[flat?2:1],r=(v-.5)*(typeof width==='function'?width(u):width)/(M.hypot(x,y)||1)
 a[0]-=y*r;a[flat?2:1]+=x*r;return a
 })
}
function stage(){
 grid(-1,1,1,(u,v)=>[80*(u-.5),-.007,80*(v-.5)])
 grid(-4,1,1,(u,v)=>[110*(u-.5),70*(1-v)-1,-21])
}
