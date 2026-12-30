import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {evaluate,fatigue,hall,screen} from './src/ergo.js'
export function ergoTest(){
 assert.deepEqual(screen,{width:4.40,height:2.10,bottom:.95,center:2,top:3.05})
 const baseline=evaluate({viewDistance:4.2,eyeHeight:1.6,armElevation:28,sessionSeconds:45})
 const close=evaluate({viewDistance:1.8,eyeHeight:1.6})
 const {horizontal,center,top}=baseline
 const maxError=Math.max(Math.abs(horizontal-55.30),Math.abs(center-5.44),Math.abs(top-19.05),Math.abs(close.top-38.85))
 assert(maxError<.05&&!baseline.near&&close.near&&close.top>25)
 const P1={horizontal,center,top,nearTop:close.top,maxError,warning:baseline.near,nearWarning:close.near}
 const stress=evaluate({armElevation:85,sessionSeconds:180})
 assert.equal(baseline.risk,'green')
 assert.equal(stress.risk,'red')
 assert(stress.ce>100&&baseline.ce<40)
 for(const [r,t] of [[baseline,45],[stress,180]]){
  assert(!r.extrapolated&&r.relative>.15&&r.rawCE===r.ce)
  assert(Math.abs(100*t/(1236.5/(100*r.relative-15)**.618-72.5)-r.ce)<1e-9)
  assert.equal(r.limit,.4*r.endurance)
 }
 assert(fatigue(0,45).rawCE===null&&fatigue(0,45).extrapolated)
 assert(fatigue(120,45).staticTorque<fatigue(85,45).staticTorque)
 let anglePairs=0,timePairs=0,maxTorqueError=0
 for(let a=0;a<=120;a++){
  // 独立分段中点求积。三个肢段质心各自的水平位移乘以其重力。
  const n=4096
  let sum=0
  for(let i=0;i<n;i++){
   const alpha=(i+.5)*a*Math.PI/(180*n),beta=alpha+Math.PI/12
   const elbow=.31*Math.sin(alpha),wrist=elbow+.26*Math.sin(beta)
   sum+=80*9.81*(.028*.436*elbow+.016*(elbow+.430*(wrist-elbow))+.006*(wrist+.506*.11*Math.sin(beta)))
  }
  maxTorqueError=Math.max(maxTorqueError,Math.abs(sum/n-fatigue(a,45).torque))
  assert.equal(fatigue(a,0).ce,0)
  for(let t=1;t<=300;t++){
   const f=fatigue(a,t)
   assert(f.ce>fatigue(a,t-1).ce)
   timePairs++
   if(a>0){
    assert(f.ce>fatigue(a-1,t).ce)
    anglePairs++
   }
  }
 }
 assert(maxTorqueError<1e-6)
 const P2={baseCE:baseline.ce,stressCE:stress.ce,baseRisk:baseline.risk,stressRisk:stress.risk,
  baseS:baseline.relative,stressS:stress.relative,anglePairs,timePairs,maxTorqueError}
 const distances=[.35,.85,2.4,4.2,.45,1.2,3.6,.449999,1.199999,3.600001]
 const verdicts=distances.map(hall)
 assert.deepEqual(verdicts,['亲密','个人','社交','公共','个人','社交','社交','亲密','个人','公共'])
 const P3={zones:verdicts.slice(0,4),tests:distances.length}
 return {P1,P2,P3}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(ergoTest(),null,2))

