export const HZ=120, period=1440
export const triggers=['靠近','拂过','轻吹','点水','天暗','移杯','翻页','抬手'],outputs=['点头','灯明','清音','影动','水纹','微光']
export function optics(d=7,t=.55) {
 // Periodic LED line, 2D irradiance kernel sampled across the central pitch.
 const width=Math.hypot(d,.85+2.45*t), pitch=9.6, field=[]
 for(let k=0;k<96;k++){
  let x=k*pitch/96, sum=0
  for(let i=-18;i<=18;i++)sum+=width**2/((x-i*pitch)**2+width**2)**2
  field.push(sum*8800*Math.exp(-.56*t))
 }
 const low=Math.min(...field),peak=Math.max(...field),avg=field.reduce((a,b)=>a+b)/field.length
 const contrast=(peak-low)/(peak+low),uniform=low/avg
 return {d,t,field,low,peak,avg,contrast,uniform,glare:peak/avg,zone:d<4?'red':d>=7&&d<=10&&uniform>.80?'cyan':d>10?'deep':'amber'}
}
export function load(n){
 const amps=.086+n*.305, demandV=Math.max(0,5-.19*amps-1.18*Math.max(0,amps-1.08)),db=10*Math.log10(10**2.8+n*10**3.65)
 return {n,amps,demandV,db,blocked:demandV<4.65||db>42,enabled:n<4?n:0}
}
export const base={d:7,t:.55,dusk:.65,stage:0,routes:[0,8],fx:[-103,155,0,158,2.8,3.1,.88,.18]}
export function spring(s){
 if(s<=0)return 0
 const z=.78,w=12,b=w*Math.sqrt(1-z*z)
 return 1-Math.exp(-w*z*s)*(Math.cos(b*s)+z*w/b*Math.sin(b*s))
}
export function pose(events,tick,seed=base){
 let state={...seed},from=seed.stage,start=-1e5, last=[-1e5,-1e5,-1e5,-1e5,-1e5,-1e5],mark=-1e5
 const blend=k=>{let f=Math.max(0,Math.min(1,(k-start)/108));return from+(state.stage-from)*f*f*(3-2*f)}
 for(const [k,key,v] of events){
  if(k>tick)break
  if(key==='stage'){from=blend(k);start=k}
  if(key==='hit'){for(let i of v)last[i]=k;mark=k;continue}
  state[key]=v
 }
 const age=last.map(x=>(tick-x)/HZ),pulse=(s,n)=>s>=0&&s<n?Math.sin(Math.PI*s/n):0
 return {...state,tick,age,flow:(tick-mark)/HZ,mix:blend(tick),nod:.26*(spring(age[0])-spring(age[0]-.35)),light:pulse(age[1],2),shadow:pulse(age[3],2.2),glow:pulse(age[5],1.7)}
}
export function route(pair,trigger){return load(pair.length).blocked?[]:pair.filter(v=>Math.floor(v/6)===trigger).map(v=>v%6)}
