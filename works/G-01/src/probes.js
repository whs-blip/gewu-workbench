import defs from '../KNOBS.json' with {type:'json'};
import {Timeline,preset,defaults,H} from './timeline.js';
import {act,initial,step,survey,slab,traceLight,spring,length,gravity,impulse,runSpeed} from './mechanics.js';
import {GUARDS,BLOCKS} from './layout.js';

const assert=(ok,m)=>{if(!ok)throw Error(m)};
const make=()=>new Timeline(preset(defs,defaults(defs)));

function coyote(){
 const a=make(),b=make();
 a.capture();b.capture();
 while(b.s.elapsedMs<150)b.step();
 const earlyMs=a.s.elapsedMs,lateMs=b.s.elapsedMs;
 // Shift the run-up by a fraction of one stride to land a tick on the requested time.
 function edgeAt(ms){
   const t=make(),n=Math.ceil((ms-earlyMs)/(1000*H));
   t.s.x-=runSpeed*(n*H-(ms-earlyMs)/1000);
   t.input('move',[1,0]);
   while(t.s.tick<a.s.tick+n)t.step();
   const actual=t.s.elapsedMs;
   assert(!t.s.grounded&&Math.abs(actual-ms)<1e-7,'P1　离崖交点插值偏差');
   t.input('action',1);
   return {ms:actual,jumped:t.s.vy>0}
 }
 const checks=[120,120.01,150].map(edgeAt);
 assert(checks[0].jumped&&!checks[1].jumped&&!checks[2].jumped,'P1　宽容窗端点失准');
 a.input('action',1);b.input('action',1);
 const early=a.s.vy>0,late=b.s.vy>0;
 // Press shortly before the first landing while the previous jump is still in flight.
 while(a.s.tick<109)a.step();
 const bufferedAt=a.s.tick;
 a.input('action',1);
 const queued=a.s.bufferLeft;
 while(a.s.tick<116)a.step();
 const buffered=a.s.events.some(e=>e.type==='land'&&e.tick>bufferedAt)&&a.s.vy>0;
 assert(Math.abs(earlyMs-80)<1e-7&&lateMs>=150&&early&&!late&&buffered,'P1　离崖或预输入窗口不符');
 return {earlyMs,lateMs,early,late,checks,buffered,queued,bufferDelayMs:(a.s.tick-bufferedAt)*H*1000}
}

function flight(){
 const k=defaults(defs),s=initial(k),y=s.y;
 act(s,k);
 let apex=null,down=null,peak=s.y;
 for(let i=0;i<140&&!s.grounded;i++){
   const vy=s.vy,prior=s.y,t=s.tick*H;
   step(s,k);
   if(vy>0&&s.vy<=0){apex=t+vy/gravity;peak=prior+vy*vy/(2*gravity)}
   if(s.grounded){
     const g=gravity*k.fallGravityScale;
     down=t+(vy+Math.sqrt(vy*vy+2*g*(prior-y)))/g-apex
   }
 }
 assert(apex>down&&down>0&&Math.abs(apex-impulse/gravity)<1e-8,'P2　非对称重力未生效');
 return {upMs:apex*1000,downMs:down*1000,rise:peak-y,landingTick:s.tick}
}

function optics(){
 const k=defaults(defs),opt=traceLight(k);
 const errors=opt.angles.map(a=>Math.abs(a.incidence-a.reflection));
 const maxError=Math.max(...errors);
 function gateAt(deg){
  const t=make();t.input('mirrorAngle',deg);
  for(let i=0;i<120;i++)t.step();
  return t.s.gate
 }
 const gate=gateAt(0),offsetGate=gateAt(5);
 assert(errors.length===3&&maxError<1e-6&&opt.focused&&gate===1&&offsetGate===0,'P3　反射或开门条件不符');
 return {maxError,errors,focused:opt.focused,gate,offsetGate}
}

function vision(){
 let rays=0,leaks=0,clipped=0,angle=0,blocked=true,clear=true;
 for(const [i,p] of GUARDS.entries()){
   const wall=BLOCKS[2*i+1],yaw=Math.atan2(wall.x-p[0],wall.z-p[2]);
   const actor=d=>({x:p[0]+Math.sin(yaw)*d,z:p[2]+Math.cos(yaw)*d,y:0});
   const view=survey(p,yaw,actor(6));
   const angles=view.rays.map(q=>Math.atan2(q[0]-p[0],q[2]-p[2]));
   angle=(angles.at(-1)-angles[0])*180/Math.PI;
   blocked&&=view.blocked&&!view.detected;
   clear&&=survey(p,yaw,actor(2.1)).detected;
   for(const q of view.rays){
     rays++;
     const delta=q.map((x,j)=>x-p[j]);
     const enter=slab(p,delta,wall);
     if(enter<1-1e-7)leaks++;
     if(Math.abs(enter-1)<1e-7)clipped++
   }
   // Sweep the strip behind the occluder independently of the 32 angular samples.
   for(let u=-10;u<=10;u++){
     const target=actor(6);target.x+=u*.04;
     if(survey(p,yaw,target).detected)leaks++
   }
 }
 assert(rays===64&&Math.abs(angle-36)<1e-7&&clipped>0&&blocked&&clear&&!leaks,'P4　遮挡失效');
 return {rays,angle,clipped,blocked,clear,leaks}
}

function response(){
 const fn=defs.lanternFn.default;
 const run=zeta=>{
   const a=-length*(2*Math.PI*fn)**2;
   let y={theta:0,omega:0},peak=0;
   for(let i=0;i<480;i++){
     y=spring(y.theta,y.omega,a,fn,zeta);peak=Math.max(peak,y.theta)
   }
   return Math.max(0,peak-1)
 };
 const under=run(.38),over=run(1.50),critical=run(1);
 assert(under>.1&&over<1e-10&&critical<1e-10,'P5　阻尼响应异常');
 return {under,over,critical}
}

function rhythm(){
 const k=defaults(defs),offsets=[-150,-120,120,150];
 // Set precise test phases. ±120 ms is not an integer number of 120 Hz ticks.
 // Use the very same action and comparison applied to a live keyboard strike.
 const trial=ms=>{
   const s=initial(k);s.law=5;s.beat=1+ms*k.rhythmBpm/60000;
   act(s,k);return s.hitBeats===1
 };
 const hits=offsets.map(trial);
 const windowEdges=[-130,-130.01,130,130.01].map(trial);
 const t=make();t.demo(5);
 const end=t.tape.end;t.seek(end);
 const memory=()=>JSON.stringify([t.s,t.values,t.samples]);
 const original=memory(),saved=JSON.parse(JSON.stringify(t.tape));
 t.seek(251);t.seek(end);const fromCache=memory()===original;
 t.load(saved,defs);t.seek(end);
 const identical=fromCache&&memory()===original;
 assert(hits.join()==='false,true,true,false'&&windowEdges.join()==='true,false,true,false'&&identical&&t.s.won,'P6　节拍边界或回放不符');
 return {offsets,hits,windowEdges,identical,judged:t.s.judged,combo:t.s.combo}
}
export function probes(){
 return {P1:coyote(),P2:flight(),P3:optics(),P4:vision(),P5:response(),P6:rhythm()}
}
