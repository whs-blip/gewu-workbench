// Units: metres, seconds, degrees. +y points from the kitchen to the guests.
export const DT=1/120, S=.64278761, V=2.65, DRAG=2.7, LIMIT=17, WARN=11.5, RX=.63, RY=.394, START=.91
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), norm=Math.hypot
export const names=['大厅','窄道','急转角'], digits='壹贰叁'
export function timely(cross,key,ms){return key>=cross && (key-cross)*1000<=(ms+1e-8)}
export function dynamics(x,v,a,dt=DT){const w=13,z=.345;v+=dt*(w*w*(-x-a*1.33)-2*z*w*v);return [x+dt*v,v]}
export function room(n){
const gap=n===1?1.48:.90, rects=[]
for(let d of [-1,1])for(let i=0;i<3;i++){
if(d===1 && n===3 && i===2)continue
rects.push({x:d*(gap+1.5),y:3.2+i*2.4,w:3,h:1.72})}
if(n===3)rects.push({x:1.34,y:9.81,w:6.93,h:2.80,end:true})
return {gap,rects,goal:n===3?[4.03,7.435]:[0,9.64]}}
export const stool=t=>({x:2.12,y:6.08+1.21*(.5+.5*Math.cos(2*Math.PI*(t-3.55)/3.8)),w:.535,h:.568,mobile:true})
export function make(level=1,options={}){
return {level,layout:room(level),tick:0,x:0,y:START,vx:0,vy:0,sx:0,sy:0,wx:0,wy:0,angle:0,
state:'ready',distance:0,grace:90,drag:DRAG,shift:0,pending:null,priorX:0,priorY:0,contact:false,
rescue:-999,events:[],wave:[],...options}}
export const boxes=p=>p.level===3?[...p.layout.rects,stool(p.tick*DT)]:p.layout.rects
export function overlaps(x,y,b){return Math.abs(x-b.x)<RX+b.w/2-1e-8 && Math.abs(y-b.y)<RY+b.h/2-1e-8}
function log(p,k){const event={k,t:p.tick,x:p.x,y:p.y,deg:p.angle};p.events.push(event);return event}
export const speed=p=>norm(p.vx,p.vy)
export function step(p,x=0,y=0){
if(p.state==='spill'||p.state==='done')return p
const length=norm(x,y)
if(p.state==='ready'){if(length<.001)return p;p.state='walk';log(p,'lift')}
p.tick++
let ax=p.vx,ay=p.vy,px=p.x,py=p.y
if(length>.001){
x/=Math.max(1,length);y/=Math.max(1,length)
const dx=x*V-ax,dy=y*V-ay,mag=norm(dx,dy)
const reverse=-(x*ax+y*ay)/V, rate=6.2+8.4*clamp(reverse*1.85,0,1)
const f=Math.min(1,rate*DT/(mag||1))
p.vx+=dx*f;p.vy+=dy*f
}else{p.vx*=Math.exp(-p.drag*DT);p.vy*=Math.exp(-p.drag*DT);if(speed(p)<.008)p.vx=p.vy=0}
const bs=boxes(p)
let contact=false
// Axis separation; the moving stool always slides along y. Never push through the end table.
const x1=px+p.vx*DT
p.x=clamp(x1,-4.85+RX-p.shift,4.85-RX-p.shift)
if(p.x!==x1){contact=true;p.vx=0}
for(let b of bs)if(overlaps(p.x+p.shift,py,b)){
if(b.mobile && overlaps(px+p.shift,py,b))continue
p.x=b.x+Math.sign(px+p.shift-b.x)*(RX+b.w/2)-p.shift
p.vx=0;contact=true
}
const y1=py+p.vy*DT
p.y=clamp(y1,.05+RY,10.68-RY)
if(y1!==p.y){contact=true;p.vy=0}
for(let b of bs)if(overlaps(p.x+p.shift,p.y,b)){
p.y=b.y+Math.sign(py-b.y)*(RY+b.h/2)
p.vy=b.mobile? (p.y-py)/DT : 0;contact=true
}
if(contact&&!p.contact)log(p,'wall');p.contact=contact
const last=p.distance
p.distance+=norm(p.x-px,p.y-py)
if(Math.floor(p.distance/.55)>Math.floor(last/.55))log(p,'foot')
;[p.sx,p.wx]=dynamics(p.sx,p.wx,(p.vx-ax)/DT)
;[p.sy,p.wy]=dynamics(p.sy,p.wy,(p.vy-ay)/DT)
const old=p.angle
p.angle=norm(p.sx,p.sy)
if(old<WARN&&p.angle>=WARN){p.rescue=p.tick;log(p,'warn')}
if(p.angle>=LIMIT && p.pending==null){p.pending=p.tick;log(p,'edge')}
if(p.pending!=null){
// A fresh input towards the rising side moves the bowl under the slosh.
const inTime=timely(p.pending*DT,p.tick*DT,p.grace)
if(inTime && (x-p.priorX)*p.sx+(y-p.priorY)*p.sy>p.angle*.38){
p.wx=-6*p.sx;p.wy=-6*p.sy;p.sx*=.62;p.sy*=.62;p.angle*=.62;p.pending=null;log(p,'save')
}else if(!inTime){p.state='spill';log(p,'spill')}
}else if(old>=WARN&&p.angle<WARN&&!p.events.slice(-2).some(e=>e.k==='save'&&p.tick-e.t<10))log(p,'save')
p.priorX=x;p.priorY=y
if(p.wave.length>=360)p.wave.shift()
p.wave.push({t:p.tick,v:p.angle,sy:p.sy})
const [gx,gy]=p.layout.goal
if(p.state==='walk' && p.pending===null && norm(gx-p.x,gy-p.y)<.65&&speed(p)<.39&&p.angle<5){p.state='done';log(p,'bell')}
return p}
export function pose(p){return p.state==='spill'?3:p.pending!=null||p.angle>=WARN||p.tick-p.rescue<43?2:p.state==='walk'?1:0}
export function replay(level,commands,options={}){
let p=make(level,options)
for(let [ticks,x,y] of commands)for(let i=0;i<ticks;i++)step(p,x,y)
return p}
export const solution=n=>n===3?[[278,0,1],[306,0,0],[162,1,0],[240,0,0]]:[[370,0,1],[240,0,0]]
// 05A uses the same oscillator, drag law and integration step as the game.
export function coast(drag=DRAG,brake=0){
let v=V,x=0,y=0,w=0,points=[]
for(let i=0;i<=360;i++){points.push({x,y,v,t:i*DT});const next=brake?Math.max(0,v-brake*DT):v*Math.exp(-drag*DT)
;[y,w]=dynamics(y,w,(next-v)/DT);v=next<.008?0:next;x+=v*DT}
return points}
