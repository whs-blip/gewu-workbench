export function timber(c,x,y,w,h,kind=0,seed=1){
c.save();c.translate(x,y)
let r=rng(seed),dark=kind!==0
let colors=kind===2?['#704525','#402116','#39190c','#512608','#230f09']:kind===1?['#e37439','#b94721','#ad3011','#91220b','#611807']:['#ffe2a3','#eabc77','#f1c785','#e4b466','#bf7137']
c.shadowColor='#1a0703c4';c.shadowBlur=h*.135;c.shadowOffsetY=h*.084
rect(c,0,0,w,h+4,9,dark?'#491503':'#6e2b0b','#3b1406',2)
c.shadowColor='transparent'
rect(c,0,0,w,h,9,ramp(c,0,0,0,h,...colors),'#f9be65',1.4)
c.clip()
for(let i=0;i<h*1.25;i++){
let z=r()*h;c.beginPath();c.moveTo(0,z);c.bezierCurveTo(w*.28,z+r()*6-3,w*.44,z+r()*11-6,w,z+r()*12-6)
c.strokeStyle=i%3?'#5c190513':'#ffce771c';c.lineWidth=.42+r();c.stroke()}
grain(c,0,0,w,h,.28)
rect(c,7,7,w-14,h-14,5,null,dark?'#e4aa5c':'#8d471e',1.45)
rect(c,10,10,w-20,h-20,4,null,dark?'#f3bd6b6b':'#99502280',.8)
c.restore()}
