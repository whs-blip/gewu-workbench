export const num=(n,d=1)=>n.toFixed(d)
function panel(c,x,y,w,h,fn){
c.save();c.translate(x,y);rect(c,-4,-4,w+8,h+8,7,ink,'#bd8945',2)
rect(c,0,0,w,h,4);c.clip();fn();c.restore()}
function head(c,title,page,subtitle){
sheet(c,0,0,1600,900);chop(c,'格物工坊',84,84,36)
brush(c,title,144,84,63,ink,'left')
text(c,'端稳了！    ／    '+page,1529,62,21,red,'right')
text(c,subtitle,1529,105,24,ink,'right')
line(c,[[51,148],[1549,148]],'#a27742',1.3)}
export function plan(c,n,x,y,k,options={}){
let {rects,goal,gap}=room(n)
c.save();c.translate(x,y);c.scale(k,k)
rect(c,-4.85,0,9.7,10.68,.03,'#fbefd4','#8b745c',.04)
for(let j=1;j<11;j++)line(c,[[-4.85,j],[4.85,j]],'#7e57391b',.015)
for(let j=-4;j<=4;j++)line(c,[[j,0],[j,10.68]],'#7e57391b',.015)
const t=auto[n-1]
c.lineJoin='round';line(c,t.path,'#41847230',2*RX)
c.setLineDash([.12,.106]);line(c,t.path,jade,.042);c.setLineDash([])
for(let r of rects){
if(r.end)r={...r,y:9.545,h:2.27};let a=r.x-r.w/2,b=r.y-r.h/2
rect(c,a,b,r.w,r.h,.046,'#978b78','#675749',.023)
for(let i=0;i< (r.end?3:1);i++){let u=r.end?a+i*2.31+.075:a+.48
rect(c,u,b+.071,r.end?2.16:2.04,r.h-.142,.035,'#c3b79f','#f5ecd4',.025)}
if(!r.end)for(let s of [-1,1])rect(c,r.x+s*1.285-.145,b+.11,.29,1.48,.014,'#b9ad99')
}
for(let j=0;j<3;j++){
let xx=n===3&&j===2?1.04:0, yy=n===3&&j===2?7.41:3.2+j*2.4
rect(c,xx-RX,yy-RY,2*RX,RY*2,.06,'#28776432',jade,.036)
oval(c,xx,yy,.21,.21,paper,jade,.049)}
rect(c,-RX,.91-RY,2*RX,RY*2,.06,jade)
oval(c,0,.91,.23,.23,paper);oval(c,...goal,.51,.51,'#efc37c',red,.044)
oval(c,...goal,.35,.35,null,red,.026)
if(n===3){const b=stool(3.55);rect(c,b.x-.268,5.79,b.w,1.79,.03,'#bd573b2b',red,.026);rect(c,b.x-.268,b.y-.284,b.w,b.h,.05,'#b45530');}
if(options.auto!==false)for(let v of t.hits)mark(c,v,false)
if(options.human)for(let v of options.human)mark(c,v,true)
if(options.current?.level===n)oval(c,options.current.x,options.current.y,.174,.174,jade,'white',.041)
c.restore()
if(options.large){
let q=gap*k;line(c,[[x-q,y+k*2.12],[x+q,y+k*2.12]],ink,1.8)
for(let d of [-q,q])line(c,[[x+d,y+2*k],[x+d,y+2.24*k]],ink,1.8)
text(c,(2*gap).toFixed(2)+' m',x,y+1.66*k,17,ink,'center','Georgia',600)
}}
function mark(c,v,human){
let col=human?'#804b9a':red;glow(c,v.x,v.y,.36,.36,col+'66',col+'00')
if(v.k==='wall')oval(c,v.x,v.y,.096,.096,col,'#fff4d5',.026)
else oval(c,v.x,v.y,.193,.193,null,col,.032)}
function levels(c){
head(c,'只改一处，难度怎么变？','第六章　065–066','托盘宽 1.26 m　·　同一把尺量三条路')
for(let n=1;n<=3;n++){
const x=301+(n-1)*499
brush(c,digits[n-1]+' · '+names[n-1],x,201,41,red)
plan(c,n,x,250,41.4,{large:true})
text(c,['练松手，让最后一段自己滑完。','只收窄桌距，两边各余 27 厘米。','窄道尽头右转，留意来回的移凳。'][n-1],x,740,21,ink,'center')
}
line(c,[[60,785],[1540,785]],'#8d694d')
text(c,'自动寻路仿真　／　含转向扰动',78,833,23,ink)
rect(c,557,819,43,26,4,'#a3c0a3',jade,1.7);text(c,'托盘身位与路径',620,833,21)
oval(c,913,832,6,6,red);text(c,'每次首次碰壁',937,833,21)
oval(c,1181,832,10,10,null,red,2);text(c,'每次首次洒汤',1207,833,21)
oval(c,1417,832,11,11,'#efc37c',red,2);text(c,'上菜',1440,833,21)}
export function touchCircle(c,x,y,r,adjust,k){
c.save();c.translate(x,y)
if(adjust>0){
let h=-adjust*S*k
line(c,[[0,h],[0,0]],'#fff4be',2.8)
oval(c,0,h,r*.34,r*.25,'#54b48d52','#a2ffe0',2.2)
oval(c,0,h,4,4,'#e0ffe2')}
c.rotate(-.39)
let skin=ramp(c,-r,0,r,0,'#b45930bb','#ffce96df','#f0a970df','#a14218bd')
rect(c,-r*.84,-r*1.11,1.68*r,3.43*r,r*.84,skin,'#ffdaa1',1.7)
rect(c,-r*.61,-r*.88,r*1.22,r*1.2,r*.43,'#ffddac8a','#fff2c899',1.7)
c.setLineDash([6,5]);oval(c,0,0,r,r,null,adjust?'#7effcc':'#fff4bc',2.5);c.restore()}
export function graph(c,p,x,y,w,h){
let pts=p.wave.slice(-166),last=pts.at(-1)?.t??0,lo=last-165,cap=Math.max(25,...pts.map(d=>d.v+2))
let Y=v=>y+h-h*v/cap,X=t=>x+w*(t-lo)/165
rect(c,x,y,w,h,2,'#f5dfaf','#b78d59')
for(let v of [WARN,LIMIT]){line(c,[[x,Y(v)],[x+w,Y(v)]],v===LIMIT?red:'#c1884b',1.1)}
for(let e of p.events)if(e.t>=lo&&['warn','save'].includes(e.k)){
let xx=X(e.t);line(c,[[xx,y],[xx,y+h]],e.k==='warn'?red:jade,1.4);oval(c,xx,Y(e.deg),4,4,e.k==='warn'?red:jade)}
if(pts.length>1)line(c,pts.map(d=>[X(d.t),Y(d.v)]),jade,2.8)
text(c,'17°',x+5,Y(LIMIT)-12,16,red);text(c,'11.5°',x+5,Y(WARN)+12,15,ink)}
