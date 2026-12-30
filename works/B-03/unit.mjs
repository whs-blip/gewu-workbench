// 无浏览器可复算 P2–P6。P1 依赖真实灯光像素，留给 verify.mjs 的浏览器阶段。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Clock,H} from '../../shared/clock.js';
import {hash,parseHash} from '../../shared/preset.js';
import {Timeline,preset,defaults,trialStep,validate} from './src/timeline.js';
import {warm} from './src/fluid.js';

const close=(value,expected,eps=1e-9)=>assert.ok(Number.isFinite(value)&&Math.abs(value-expected)<=eps,
  '结果 '+value+' 超过容许区间 '+expected+' ± '+eps);
const fieldNames=['a','b','p','smoke','previous'];
function compareFields(left,right){
 let maxAbs=0,bytes=0;
 for(const [a,b] of [[left,right],[left.boat,right.boat]])for(const key of fieldNames){
  const u=a[key],v=b[key];
  assert.equal(u.length,v.length);
  for(let i=0;i<u.length;i++)maxAbs=Math.max(maxAbs,Math.abs(u[i]-v[i]));
  assert.ok(Buffer.from(u.buffer,u.byteOffset,u.byteLength).equals(Buffer.from(v.buffer,v.byteOffset,v.byteLength)),'缓冲不相符 '+key);
  bytes+=u.byteLength
 }
 return {maxAbs,bytes}
}
export async function unit(){
 const defs=JSON.parse(await readFile(new URL('KNOBS.json',import.meta.url),'utf8'));
 const k=defaults(defs),p=preset(defs,k),start=()=>{const a=new Timeline(p);a.seek(warm.tick);return a};
 assert.deepEqual(validate(parseHash(hash(p)),defs),k);
 for(const [key,d] of Object.entries(defs)){
  for(const value of [d.min,d.max])assert.equal(validate(preset(defs,{...k,[key]:value}),defs)[key],value);
  for(const value of [d.max+d.step,d.min-d.step,d.min+.5*d.step,NaN])assert.throws(()=>validate(preset(defs,{...k,[key]:value}),defs))
 }
 const ref=start(),f=ref.f,initial=ref.dump();
 assert.equal(f.tick,1920);assert.equal(f.boat.tick,f.tick);
 assert.equal(f.re,200);
 const report={caseId:p.caseId,h:H,initial:{tick:f.tick,Re:f.re,flowD:2*f.r*f.dx,peak:f.peak,CFL:f.cfl,divergence:f.div,signal:f.signal},parameterCount:Object.keys(defs).length};

 // 同一已发展流场起步，一支跳过整个压力投影。
 const good=start(),broken=start();
 broken.f.project=()=>{};
 good.step();broken.step();
 assert.ok(Number.isFinite(broken.f.div)&&good.f.div<broken.f.div);
 close(good.f.div,.218,.00051);close(broken.f.div,6.977,.00051);
 report.P2={projected:good.f.div,skipped:broken.f.div,unit:'s^-1',tick:good.f.tick};

 const t=f.crossings,frequency=(t.length-1)/((t.at(-1)-t[0])*H);
 assert.ok(t.length>=4&&t.every((v,i)=>i===0||v>t[i-1]));
 close(f.frequency,frequency);close(f.st,frequency*f.r*2*f.dx/k.inflowSpeed);
 close(frequency,.70693294462,1e-8);
 const short=start(),stale=start(),edit=start();
 short.f.crossings=short.f.crossings.slice(-3);short.f.measure(false);
 stale.f.crossings=stale.f.crossings.map(x=>x-14*f.r*2*f.dx/f.inflowSpeed/H);stale.f.measure(false);
 edit.input('viscosity',k.viscosity+.001);
 for(const a of [short,stale,edit]){
  assert.equal(a.f.frequency,null);assert.equal(a.f.st,null)
 }
 report.P3={crossings:t.slice(),frequency,St:f.st,short:short.f.st,expired:stale.f.st,afterEdit:edit.f.st};

 // 由公共时钟接收三列模拟时间戳。每组重新求解 240 步，记录真正的场量而非帧率标签。
 const results=[],duration=2;let base=null,maxAbs=0,bytes=0;
 for(const hz of [30,60,120]){
  const a=start(),clock=new Clock(),step=h=>a.step(h),y=a.s.fall;
  let badDistance=0,substeps;
  clock.frame(0,step);
  for(let frame=1;frame<=duration*hz;frame++){
   const before=a.s.tick;
   clock.frame(1000*frame/hz,step);substeps=a.s.tick-before;
   assert.equal(substeps,120/hz);badDistance+=k.snowFallSpeed/60
  }
  const delta=a.s.fall-y,now=a.dump();
  close(delta,k.snowFallSpeed*duration);close(a.f.frequency,.70725597838,1e-8);
  assert.equal(a.s.tick-warm.tick,duration/H);assert.equal(a.f.tick,a.f.boat.tick);
  if(!base)base=now;
  const match=compareFields(now.flow,base.flow);
  maxAbs=Math.max(maxAbs,match.maxAbs);bytes=match.bytes;
  assert.deepEqual(now,base);
  results.push({hz,frames:duration*hz,substeps,steps:a.s.tick-warm.tick,tick:a.s.tick,frequency:a.f.frequency,st:a.f.st,
   snow:delta,angleDeg:a.s.angle*180/Math.PI,wrong:badDistance})
 }
 assert.equal(new Set(results.map(r=>r.wrong)).size,3);
 report.P4={duration,rows:results,maxDiff:maxAbs,byteCountPerState:bytes};

 const hold=start(),clock=new Clock(),step=h=>hold.step(h);
 clock.play(false);clock.frame(0,step);clock.frame(42,step);
 assert.deepEqual(hold.dump(),initial);
 const pausedTicks=hold.s.tick-warm.tick;
 clock.single(step);const singleStep=hold.s.tick-warm.tick;
 assert.equal(clock.running,false);assert.equal(singleStep,2);assert.equal(hold.f.tick,hold.s.tick);
 close(hold.s.fall-initial.s.fall,2*H*k.snowFallSpeed);
 assert.notEqual(good.s.tick,hold.s.tick);
 const lag=start();clock.play(true);clock.frame(0,h=>lag.step(h));clock.frame(1000,h=>lag.step(h));
 assert.equal(lag.s.tick-warm.tick,6);
 report.P5={pausedTicks,singleStep,snowMm:1000*(hold.s.fall-initial.s.fall),wrongStep:good.s.tick-warm.tick,after1sStall:lag.s.tick-warm.tick};

 const test=start();test.edition(3);
 const safe=test.dump();let failure;
 try{test.step(trialStep)}catch(err){failure=err}
 assert.ok(failure instanceof RangeError);assert.match(failure.message,/Fo =/);
 assert.deepEqual(test.dump(),safe);
 test.f.a[test.f.w+2]+=1;
 assert.notDeepEqual(test.dump().flow.a,safe.flow.a);
 test.restore(safe);assert.deepEqual(test.dump(),safe);
 report.P6={type:failure.name,message:failure.message,trialStep,Fo:k.viscosity*trialStep/f.dx**2,
  tick:test.s.tick,restored:compareFields(test.dump().flow,safe.flow)};
 // 同步验证同一步多事件的 seq 顺序、回放导入与错误事件拒绝。
 const seq=start();seq.input('crossWind',.45);seq.input('inflowSpeed',1.7);seq.step();seq.step();
 const tape=structuredClone(seq.tape),replay=new Timeline(p);
 replay.load(tape,defs);replay.seek(tape.end);assert.deepEqual(replay.dump(),seq.dump());
 report.replay={end:tape.end,events:tape.events.length,sequence:tape.events.map(e=>e.seq)};
 tape.events[1].seq=0;assert.throws(()=>replay.load(tape,defs));
 const bytesOf=path=>readFile(new URL(path,import.meta.url));
 const example=JSON.parse(await bytesOf('examples/preset.json'));
 assert.deepEqual(validate(example,defs),k);
 const exampleTape=JSON.parse(await bytesOf('examples/replay.json'));
 new Timeline(example).load(exampleTape.timeline,defs);
 const m=JSON.parse(await bytesOf('assets/asset-manifest.json'));
 for(const item of m.files){
  const bytes=await bytesOf('assets/'+item.path);
  assert.equal(bytes.length,item.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256)
 }
 assert.equal((await bytesOf('assets/vertex-ao.bin')).length,m.vertices);
 const glb=await bytesOf('assets/river_boat.glb');
 assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(8),glb.length);
 const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 assert.ok(doc.extensionsRequired.includes('KHR_draco_mesh_compression'));
 assert.ok(doc.images.length>0&&doc.images.every(i=>i.mimeType==='image/webp'&&i.bufferView!=null));
 const triangles=doc.meshes.flatMap(mesh=>mesh.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0);
 assert.equal(triangles,m.triangles);
 report.assets={meshes:doc.meshes.length,triangles,webp:doc.images.length,extensions:doc.extensionsRequired,
   vertexAO:m.vertices,checked:m.files.length};
 return report
}
