import assert from 'node:assert/strict'
import {acts,shots,Z,frame,quant,STOP,END,gate,source,edit,duration,clipX,HALF,axis,along} from '../src/score.js'
import {synth,stereo} from '../src/audio.js'
const groups=[]
function test(name,f){f();groups.push(name)}
test('Four acts, eight shots, 60 seconds',()=>{
 for(let seq of [acts,shots]){assert.equal(seq[0][0],0);assert.equal(seq.at(-1)[1],60);for(let i=1;i<seq.length;i++)assert.equal(seq[i][0],seq[i-1][1])}
 assert.equal(shots.length,8);assert.deepEqual(acts.map(r=>r[0]),[0,12,32,48]);assert.equal(frame(12).a,1)
 assert.equal(duration,18);assert.equal(source(2),10);assert.equal(source(duration),60);assert.equal(edit.at(-1)[1],60)})
test('120 Hz timebase, two 24 fps exposures, independent lens',()=>{
 for(let j=0;j<12*58;j++){assert.equal(quant(j/12),quant(j/12+1/24));assert.notEqual(quant(j/12,60),quant(j/12+1/60,60))}
 let a=frame(21),b=frame(21+1/60)
 assert.equal(a.p,b.p);assert.equal(a.x,b.x);assert.notEqual(a.cam,b.cam);assert.notEqual(b.p,frame(21+1/60,{hz:60}).p)
 assert.equal(frame(6+1/120).t,721/120)})
test('Direction and cut',()=>{
 const v=(t,r)=>along(t+1/24,r).map((a,k)=>a-along(t,r)[k])
 for(let i=0;i<23;i++){assert.ok(axis([1,0],v(i/24,false)));assert.ok(!axis([1,0],v(i/24,true)))}
 for(let j=12*12;j<32*12-1;j++)assert.ok(frame(j/12).x<=frame((j+1)/12).x)
 assert.ok(frame(11.99).cam>frame(11.99,{match:false}).cam)})
test('Layer ordering through the entire 32 degree orbit',()=>{
 for(let i=0;i<=100;i++){let depth=Z.map((z,k)=>z-(k-1.5)*432*i/100);for(let k=1;k<4;k++)assert.ok(depth[k-1]-100>depth[k]+100)}})
test('Camera gates and stereo tail',()=>{
 assert.equal(END-STOP,1.5);assert.equal(gate('A')-STOP,-1);assert.equal(gate('B')-STOP,1.5)
 assert.deepEqual(frame(60),frame(58.5))
 for(let k=0;k<4;k++){let a=synth(k,58.5,1.5,24000);assert.equal(a.some(n=>n!==0),k>=2);assert.ok(a.every(Number.isFinite));assert.notEqual(...stereo(k));assert.deepEqual(a,synth(k,58.5,1.5,24000))}})
test('Portrait framing and deterministic replay over 7201 ticks',()=>{
 assert.equal(2*HALF/900,9/16)
 for(let i=0;i<=7200;i++){let r=frame(i/120);assert.deepEqual(r,frame(i/120));assert.ok(r.focus-HALF>=0&&r.focus+HALF<=1600);assert.ok(Math.abs(r.catX-clipX(r.catX))+r.margin<=HALF)}})
export default groups
if(process.argv[1]?.endsWith('unit.mjs'))console.log('PASS',groups)
