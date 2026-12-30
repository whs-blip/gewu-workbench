import {clamp,gate,STOP,smooth} from './score.js'
export const tracks=['黄铜发条','毛毡与铁轨','迷你铜铃','猫咪呼噜']
const pan=[-.39,.33,-.14,.18]
export const stereo=k=>[Math.cos((1+pan[k])*Math.PI/4),Math.sin((1+pan[k])*Math.PI/4)]
const bells=[.35,1.27,6.75,11.986,16.7,19.81,23.25,28,32.01,35.36,39.29,39.58,40.55,46,50.54,55.32,58.48,58.68]
const moving=t=>1-smooth(34.24,35.54,t)+smooth(42,43,t)-smooth(50,51.15,t)
export const caption=t=>t>=60?'':t>=STOP?'〔 铜铃渐远，呼噜声留在桌边 〕':bells.some(x=>t>=x&&t<x+.61)?'〔 小铜铃 · 叮 〕':t>=38.74&&t<=40.5?'〔 爪尖轻擦，弹珠滚落 〕':t<10||t>=51?'〔 发条轻响 〕':moving(t)<.04?'〔 齿轮咬合 〕':'〔 车轮碾过接缝 〕'
const {PI,sin,exp,floor}=Math,R=2*PI
export function synth(k,from,len,rate=44100){
 let out=new Float32Array(Math.round(len*rate))
 let seed=3037+k*29,noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 function add(start,dur,fn){
 if(start+dur<=from||start>=from+len)return
 const i0=Math.round((start-from)*rate)
 for(let i=Math.max(0,i0),e=Math.min(out.length,i0+Math.round(rate*dur));i<e;i++){
 const x=(i-i0)/rate
 out[i]+=fn(x)*Math.min(1,x*1900,(dur-x)*230)}}
 const ring=(t,f,d,v)=>add(t,d,x=>v*exp(-5.6*x/d)*(sin(R*f*x)+.36*sin(R*2.034*f*x)*exp(-4*x)+.19*sin(R*3.55*f*x)*exp(-7*x)+.13*sin(R*(f+5)*x)))
 if(k===0){
 for(let j=0;j<60*8;j++){
 let t=j*.125+.005*sin(7*j)
 if(t>=STOP)break
 let v=(t<2?.149:t<9?.114:t>35&&t<42?.123:t>=51?.069:.052)*(j%2?.44:1)
 ring(t,j%2?1685:1140,.046,v);ring(t+.024,534+j%3*32,.064,v*.82)
 add(t,.03,x=>v*1.52*noise()*exp(-175*x))}
 for(let t of [0,1,10.4,35.2,39.4,40.2,41.1,42,50.7,58.29]){ring(t,279,.23,.159);ring(t+.062,632,.139,.106)}
 }else if(k===1){
 let lf=0,hf=0
 for(let i=0;i<out.length;i++){
 let t=from+i/rate;if(t>=STOP)break
 let v=moving(t)*smooth(.16,1.7,t),r=noise()
 lf+=.022*(r-lf);hf+=.206*(r-hf)
 out[i]=(lf*.29+hf*.027)*(.18+v)*(1+.49*sin(24*t))+.024*sin(R*62*t+2*sin(8*t))*v}
 for(let i=0;i<320;i++){
 let t=i*.172+.008*sin(i*7);let v=moving(t)*smooth(.5,2,t)*.137
 if(v<.001)continue
 ring(t,142+19*(i%2),.115,v);ring(t+.025,672+i%7*18,.076,.42*v)
 add(t,.082,x=>noise()*v*.52*exp(-46*x))}
 for(let t of [3.1,10,19.1,24,35,38.84,39.12,40.3,52,56.1]){
 let l=0;add(t,.39,x=>(l+=.127*(noise()-l))*.295*sin(PI*x/.39)**2)}
 for(let j=0;j<8;j++)ring(39.3+j*.144-.006*j*j,950+134*j,.257,.143-.011*j)
 }else if(k===2){
 bells.forEach((t,j)=>{let f=[1128,1493,1301,1772][j%4];if(t===58.48)f=1171
 ring(t,f,Math.min(60-t,t>=58?1.52:1.12),.179);ring(t+.007,1.48*f,.38,.05)})
 }else{
 let b=0
 for(let i=0;i<out.length;i++){let t=from+i/rate,x=t-56
 let gain=.149*smooth(55.7,58.52,t)*(1-smooth(59.38,60,t))+.066*smooth(35,36,t)*(1-smooth(38,39,t))
 let pulse=.5+.5*sin(R*25.5*x+.8*sin(x*3.81))
 b+=.065*(noise()-b)
 out[i]=gain*(.83+.16*sin(5*x))*(.36+.64*pulse)*(.69*sin(R*102*x+sin(x*4))+.49*sin(R*153*x)+1.25*b)}
 }
 for(let i=0;i<out.length;i++){let t=from+i/rate;out[i]*=clamp(t*200)*clamp(((k<2?STOP:60)-t)*28)}
 return out
}
export class Mixer{
 constructor(){this.mute=[false,false,false,false];this.solo=-1;this.nodes=[];this.startAt=0}
 init(from=0){
 if(this.ctx)return
 this.ctx=new AudioContext();this.base=from
 this.buffs=tracks.map((_,k)=>{let b=this.ctx.createBuffer(1,(60-from)*32000,32000);b.copyToChannel(synth(k,from,60-from,32000),0);return b})
 this.gains=tracks.map((_,k)=>{let g=this.ctx.createGain(),p=this.ctx.createStereoPanner();p.pan.value=pan[k];g.connect(p);p.connect(this.ctx.destination);return g})
 this.update()}
 update(){this.gains?.forEach((g,i)=>g.gain.setTargetAtTime(+(!this.mute[i]&&(this.solo===-1||this.solo===i)),this.ctx.currentTime,.004))}
 stop(){for(let s of this.nodes){s.stop();s.disconnect()}this.nodes=[]}
 play(t,ver='B'){
 this.init();this.stop();this.ctx.resume();this.startAt=this.ctx.currentTime+.024;this.from=t
 if(t>=gate(ver))return
 this.nodes=this.buffs.map((b,i)=>{let s=this.ctx.createBufferSource();s.buffer=b;s.connect(this.gains[i]);s.start(this.startAt,t-this.base,gate(ver)-t);return s})}
 clock(){return this.from+Math.max(this.ctx.currentTime-this.startAt,0)}
 destroy(){this.stop();this.buffs=[];this.gains=[];return this.ctx?.close()}
}
