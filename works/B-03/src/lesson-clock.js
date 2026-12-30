import {Clock} from '../../../shared/clock.js';
import {Timeline,preset,defaults} from './timeline.js';
import {warm} from './fluid.js';

// Simulate three display clocks independently. No live timeline, GPU or wall
// time is read here. The warm state is decoded anew for every run.
self.onmessage=({data:defs})=>{
  const rows=[],knobs=defaults(defs);
  let reference=null;
  for(const hz of [30,60,120]){
    const clock=new Clock(),line=new Timeline(preset(defs,knobs));
    line.seek(warm.tick);
    const y=line.s.fall,step=h=>line.step(h);
    let frames=0,wrong=0;
    clock.frame(0,step);
    for(let n=1;n<=2*hz;n++){
      clock.frame(n*1000/hz,step);
      wrong+=knobs.snowFallSpeed/60;
      frames++
    }
    const flow=line.f.dump();
    if(!reference)reference=flow;
    let mismatch=0,values=0;
    for(const [a,b] of [[flow,reference],[flow.boat,reference.boat]]){
      for(const key of ['a','b','p','smoke','previous']){
        const actual=a[key],expected=b[key];
        values+=actual.length;
        for(let i=0;i<actual.length;i++)if(!Object.is(actual[i],expected[i]))mismatch++
      }
    }
    rows.push({hz,frames,steps:line.s.tick-warm.tick,f:line.f.frequency,snow:line.s.fall-y,mismatch,values,wrong});
    self.postMessage({start:warm.tick,rows,done:hz===120})
  }
};
