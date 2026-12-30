// Irregular stick-slip impacts filtered by three damped wood resonances.
import {writeFileSync} from 'node:fs'
const hz=44100
let seed=1947
const ran=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(let [name,n] of [['roll',hz*2],['tap',Math.round(.34*hz)]]){
 let s=new Float64Array(n)
 function bump(start,str,tau){
 const shift=.88+ran()*.24
 for(let i=0;i<hz*tau*7;i++){
 let t=i/hz,u=2*Math.PI*shift*t
 const at=(i+start)%n
 s[at]+=str*(Math.sin(249*u)*.56+Math.sin(648*u)*.22*Math.exp(-t*80)+Math.sin(1391*u)*.23*Math.exp(-t*160)+(ran()-.5)*Math.exp(-t*516))*Math.exp(-t/tau)
 }}
 if(name==='roll'){
 for(let i=0;i<1400;i++)bump(Math.floor(n*ran()),.035*ran()**2,.005+ran()*.014)
 }else{bump(0,.67,.041);bump(1032,.16,.023);bump(4691,.056,.023)}
 const out=Buffer.alloc(44+n*2)
 out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16)
 out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(hz,24);out.writeUInt32LE(hz*2,28)
 out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(n*2,40)
 s.forEach((x,i)=>out.writeInt16LE(Math.round(Math.tanh(x)*29000),44+i*2))
 writeFileSync(new URL(name+'.wav',import.meta.url),out)
}
