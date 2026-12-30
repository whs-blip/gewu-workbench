import assert from 'node:assert/strict';
import {RiverFlow,warm} from './src/fluid.js';
import {checkpoints} from './src/fluid-cold.js';
const cold=new RiverFlow(),hot=new RiverFlow(),fromScratch=new RiverFlow();
for(const seed of [...checkpoints,warm]){
 while(cold.tick<seed.tick)cold.step();
 hot.load(seed);
 assert.deepEqual(cold.dump(),hot.dump());
 assert.deepEqual(cold.u,hot.u);assert.deepEqual(cold.boat.v,hot.boat.v);
 console.log('equal',cold.tick,cold.st,cold.boat.st);
}
for(let n=1;n<=25;n++){
 if(n===7)for(const f of [cold,hot])f.set({inflowSpeed:2.8,vorticity:3.5,viscosity:.002});
 if(n===14)for(const f of [cold,hot])f.set({inflowSpeed:.2,vorticity:0,viscosity:.025});
 cold.step();hot.step();assert.deepEqual(cold.dump(),hot.dump())
}
hot.load(fromScratch.dump());
for(let n=0;n<8;n++){fromScratch.step();hot.step();assert.deepEqual(fromScratch.dump(),hot.dump())}
console.log('OK both domains, eight snapshots, restart, high and low bounds')
