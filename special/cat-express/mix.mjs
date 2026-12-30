import {edit,duration,clamp} from './src/score.js'
import {synth,stereo} from './src/audio.js'
import {writeFileSync} from 'node:fs'
const rate=48000,buf=Buffer.alloc(rate*4*duration+44)
buf.write("RIFF");buf.writeUInt32LE(buf.length-8,4);buf.write("WAVEfmt ",8);buf.writeUInt32LE(16,16)
buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(buf.length-44,40)
let waves=[0,1,2,3].map(k=>[synth(k,0,60,rate),stereo(k)]),n=44,peak=0
for(let [a,b] of edit)for(let i=a*rate;i<b*rate;i++)for(let k=0;k<2;k++){
 let v=waves.reduce((s,[track,pan])=>s+track[i]*pan[k],0)*Math.min(1,(i-rate*a)/345,(rate*b-i)/345)
 peak=Math.max(peak,Math.abs(v));buf.writeInt16LE(Math.round(clamp(v*1.24,-1,1)*32766),n);n+=2}
console.log({duration,peak:peak*1.24})
writeFileSync((process.argv[2]||'film')+'/foley.wav',buf)
