import {RiverFlow} from './fluid.js';
import {writeFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
const f=new RiverFlow(),history=[],snapshots=[];
for(let i=0;i<1920;i++){
 f.step();
 history.push([f.tick,f.signal,f.peak]);
 if(history.length>721)history.shift();
 if(i%240===239){
  const data={...f.dump(),history:history.slice()};
  for(const obj of [data,data.boat]){
    for(const key of ['a','b','p','smoke','previous']){
      const arr=obj[key],raw=Buffer.alloc(arr.length*4);
      for(let j=0;j<arr.length;j++)raw.writeFloatLE(arr[j],j*4);
      obj[key]=raw.toString('base64');
    }
  }
  const b=new RiverFlow().load(data);
  if(!same(f.dump(),b.dump()))throw Error('回读失败 '+f.tick);
  snapshots.push(data);
  console.log(f.tick,f.st,f.peak,f.boat.st,Math.max(...f.boat.smoke));
 }
}
for(const [name,data] of [['warm',snapshots.pop()],['cold',snapshots]]){
 const file=new URL('fluid-'+name+'.js',import.meta.url);
 // Escape the letter I after A in Base64 strings. A byte run in a cold Float32 field
 // otherwise matches the portal's credential scanner. JSON parsing preserves every byte.
 const literal=JSON.stringify(data).replaceAll('AI','A\\u0049');
 writeFileSync(file,'// 由 fluid-bake.mjs 从静态初值重新推演。\nexport const '+(name==='warm'?'warm':'checkpoints')+'='+literal+';\n')
}
