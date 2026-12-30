export const HZ=120,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),pi=Math.PI,DEG=180/pi
export const pins={sda:6,scl:7,led:4,servo:5},boot=[2,8,9],ledPwmHz=4000
export const names=['栖息','初见','久伴','自护']
export const settings={cx:87,cy:26,cz:-16,radius:16.8,edge:.83,glow:1.33,grain:.28,freq:1.03}
export const initial=(stage='world')=>({
 tick:0,distance:stage==='world'?78:50,cm:stage==='world'?78:50,noise:true,seed:1503,single:false,perlin:false,cap:true,
 clock:7.5,sun:7.5,quiet:false,mode:0,entered:0,latched:false,once:false,near:0,away:0,
 flips:[[],[]],counts:[0,0],samples:[],db:36,shake:[],locked:false,protect:-1,series:[],
 resets:0,start:-1000,resetUntil:-1,failed:false,v5:5,v3:3.3,test:false,
 angle:0,velocity:0,light:.04,wing:0,drive:false,beat:-1e5,beats:0,sound:-1e5,sounds:0,returnAt:-1
})
function grad(i){let n=(Math.imul(i+1917,1664525)+1013904223)>>>0;n=Math.imul(n^(n>>>11),2246822519)>>>0;return (n&1?1:-1)*(.45+.55*((n>>>9)%1000)/999)}
export function perlin(x){
 let a=Math.floor(x),u=x-a,t=u**3*(u*(u*6-15)+10)
 return (1-t)*grad(a)*u+t*grad(a+1)*(u-1)}
export function breath(t,organic=false){
 let p=t/5.6,w=2*pi*p
 return organic?clamp(.48+.31*Math.sin(w+.74*perlin(p*1.39))+.37*perlin(p*1.07+8.8)+.15*perlin(p*2.33+4.12),.05,.97):
 .5+.33*Math.sin(w)+.094*Math.sin(w*Math.SQRT2+.53)+.069*Math.sin(w*(1+Math.sqrt(5))/2+1.61)
}
export function supply(cap=true,us=300){
 const r=2.2,i=.78,c=22+(cap?470:0),v5=5-i*r*(1-Math.exp(-us/(r*c))),v3=clamp(v5-1,0,3.3)
 return {v5,v3,failed:v3<2.7}
}
export function level(n){return 36+10*Math.log10(1+n*.92+Math.max(0,n-1)*100)}
function enter(s,m){s.mode=m;s.entered=s.tick}
export function input(s,k,v){
 switch(k){
 case 'clock':s.clock=clamp(+v,6,23);break
 case 'distance':s.distance=clamp(+v,15,95);break
 case 'single':case 'noise':case 'perlin':s[k]=!!v;break
 case 'cap':s.cap=!!v;s.test=true;break
 case 'start':s.test=true;break
 case 'bump':s.series.push(s.tick+1);break
 case 'rush':s.series=Array.from({length:4},(_,i)=>s.tick+1+i*42);break
 }}
function power(s){
 s.start=s.tick;Object.assign(s,supply(s.cap))
 if(s.failed){s.resets++;s.resetUntil=s.tick+150;s.locked=true;enter(s,0);s.latched=false;s.once=false;s.near=s.away=0}
}
export function step(s){
 s.tick++
 let t=s.tick
 s.quiet=s.clock>=21||s.clock>=11.5&&s.clock<14.5
 s.sun+=(s.clock-s.sun)*.021
 if(Math.abs(s.sun-s.clock)<.001)s.sun=s.clock
 if((t-1)%4===0){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
 s.cm=s.distance+(s.noise?(s.seed/4294967296-.5)*5:0)}
 let was=s.latched,old=s.once
 s.once=s.cm<=50
 s.near=s.cm<=45?s.near+1:0;s.away=s.cm>=60?s.away+1:0
 if(s.near>=36)s.latched=true
 if(s.away>=300)s.latched=false
 const changes=[old!==s.once,was!==s.latched]
 for(let i=0;i<2;i++){let a=s.flips[i];while(a.length&&a[0]<=t-120)a.shift()
 if(changes[i]){a.push(t);s.counts[i]++}}
 if(t%4===0){s.samples.push([s.cm,+s.once,+s.latched]);if(s.samples.length>180)s.samples.shift()}
 s.db=level(s.flips[s.single?0:1].length)
 s.shake=s.shake.filter(a=>t-a<1200)
 if(s.mode!==3&&s.series.includes(t)&&t>=s.resetUntil)s.shake.push(t)
 s.series=s.series.filter(x=>x>t)
 let prev=s.mode
 if(s.mode===3){
 if(t>=s.protect){enter(s,0);s.returnAt=t;s.latched=false;s.near=s.away=0;s.locked=s.cm<60}
 }else if(s.shake.length>=4){
 enter(s,3);s.shake=[];s.protect=t+1440
 }else if(t>=s.resetUntil){
 if(s.locked&&s.cm>=60)s.locked=false
 let active=!s.locked&&(s.single?s.once:s.latched)
 if(!active&&s.mode!==0)enter(s,0)
 else if(active&&s.mode===0)enter(s,1)
 else if(s.mode===1&&t-s.entered>=720)enter(s,2)
 }
 if((s.test||s.mode===1&&prev===0)&&s.mode!==3&&!s.quiet)power(s)
 s.test=false
 if(t-s.start>150){s.failed=false;s.v5=5;s.v3=3.3}
 if(!s.quiet&&t>=s.resetUntil&&s.mode!==3&&(s.mode===1&&prev===0||prev===1&&s.mode===0)){s.sound=t;s.sounds++}
 let age=t-s.entered,w=breath(age/120,s.perlin),haptic=s.quiet&&(s.mode===1||s.mode===2)
 if(haptic&&(age===0||t-s.beat>=240)){s.beat=t;s.beats++}
 s.light=t<s.resetUntil?0:s.mode===3?.15:s.mode===0?.04:haptic?.065:s.mode===1?.58+.28*Math.exp(-age/110):.15+.65*w
 let goal=haptic||s.mode===0||s.mode===3?0:s.mode===1?(age<76?13.8:0):1.22+.93*w
 let omega=2*pi*1.8
 s.velocity+=(omega*omega*(goal-s.angle)-2*.78*omega*s.velocity)/120
 s.angle+=s.velocity/120
 if(goal===0&&Math.abs(s.angle)<.01&&Math.abs(s.velocity)<.08)s.angle=s.velocity=0
 s.drive=!s.quiet&&t>=s.resetUntil&&(s.angle!==0||goal!==0)
 s.wing+=((s.mode===3||s.quiet||s.mode===0?0:s.mode===1?.29+.7*s.angle/13.8:.18+w*.76)-s.wing)*.055
 return s
}
export function replay(n,events=[],stage='world'){
 let s=initial(stage),j=0
 for(;;){while(j<events.length&&events[j].tick<=s.tick){let {key,value}=events[j++];input(s,key,value)}
 if(s.tick>=n)break
 step(s)}
 return s
}
export const demo=[{tick:60,key:'distance',value:34},{tick:990,key:'clock',value:12},{tick:1350,key:'clock',value:17.7},{tick:1650,key:'clock',value:23},{tick:1990,key:'clock',value:7},{tick:2050,key:'rush',value:1},{tick:3280,key:'distance',value:78}]

