// In a fresh ?plate=1 tab import this generator and call frames.next() once per plate.
// Uses only the normal field, dt, camera, and game controls. No stage or pose is assigned.
export function* replay(p=window.plate){
 const {game:g,draw,f,track,angle,advance,aim,scene}=p
 const require=(value,why)=>{if(!value)throw Error(why)}
 const until=(stop,limit,follow=false)=>{
  for(let i=0;i<limit&&!stop();i++){if(follow)track();draw(.05,false)}
  require(stop(),'未达到目标，请从新页面开始')
 }
 require(!g.elapsed&&g.stage===0,'需要新打开的 ?plate=1 页面')
 yield '01-frost'
 const vertices=scene.children.find(o=>o.geometry?.attributes.alpha).geometry.attributes.position.array
 const original=vertices.slice()
 const count=()=>vertices.reduce((n,x,i)=>n+(x!==original[i]),0)
 f.lit=false;draw(.04,false);require(count()===0,'熄灯后发生位移')
 f.lit=true;draw(.04,false);require(count()>0,'开灯后未解冻')
 angle(12);track();until(()=>g.ready,230)
 aim.set(-.51,-.31);angle(21);p.xray=true
 for(let i=0;i<6;i++)draw(.05,false)
 draw(.25)
 yield '02-field'
 p.xray=false;f.lit=false;advance()
 until(()=>g.stage===1,248)
 draw(.01,false);f.lit=true;track()
 until(()=>g.theta<=2,320)
 f.lit=false;draw(.017)
 require(g.ready,'桅杆未锁定')
 yield '03-bridge'
 advance();until(()=>g.stage===2,203)
 draw(.01,false);f.lit=true;until(()=>g.height<=1.046,260,true)
 f.lit=false;draw(.02,false);f.lit=true;aim.set(-.58,.08);draw(.016)
 require(g.ready,'冰块未锁定')
 yield '04-ice'
 f.lit=false;advance();until(()=>g.stage===3,185)
 draw(.01,false);f.lit=true;track();angle(13);until(()=>g.stage===4,230)
 for(let i=0;i<16;i++)draw(.05,false)
 draw(.016)
 yield '05-dissolve'
 for(let i=0;i<255;i++)draw(.05,false)
 draw(.016);require(g.radius>50,'波前未通过江面')
 yield '06-dawn'
}
