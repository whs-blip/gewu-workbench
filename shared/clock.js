export const H=1/120;
export class Clock {
  constructor(){this.rate=1;this.running=true;this.reset()}
  reset(){this.last=null;this.acc=0;this.raw=0}
  play(run){this.running=run;this.last=null}
  frame(now,step){
    this.raw=this.last===null?0:Math.max(0,(now-this.last)/1000);this.last=now;
    if(!this.running)return;
    this.acc+=Math.min(this.raw,.05)*this.rate;
    while(this.running&&this.acc>=H-1e-10){this.acc=Math.max(0,this.acc-H);step(H)}
  }
  single(step){this.play(false);this.acc=0;step(H);step(H)}
}
