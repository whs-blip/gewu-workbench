export const red='#a52d19', jade='#1b6354', ink='#482414', gold='#f5d790',paper='#ffeecb', tau=Math.PI*2
export const serif='"Songti SC",SimSun,"Noto Serif CJK SC","Noto Sans CJK SC",Man,serif'
export function text(c,str,x,y,size,fill=ink,align='left',font=serif,weight=500){
c.fillStyle=fill;c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+font;c.fillText(str,x,y)}
export function brush(c,str,x,y,size,color=ink,align='center'){text(c,str,x,y,size,color,align,'Man')}
export function rect(c,x,y,w,h,r,fill,stroke,l=1){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke()}}
export function oval(c,x,y,rx,ry,fill,stroke,l=1,rot=0){
c.beginPath();c.ellipse(x,y,rx,ry,rot,0,tau);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=l;c.strokeStyle=stroke;c.stroke()}}
export function line(c,xy,col,w=1){c.beginPath();for(let i=0;i<xy.length;i++)i?c.lineTo(...xy[i]):c.moveTo(...xy[i]);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
export function ramp(c,x,y,u,v,...colors){let g=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
export function glow(c,x,y,rx,ry,color,col2='#ffbb5300'){
c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,col2);c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
export function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
let tile
export function grain(c,x,y,w,h,alpha=.16){
if(!tile){tile=document.createElement('canvas');tile.width=tile.height=260;let t=tile.getContext('2d'),r=rng(39);for(let i=0;i<15000;i++){t.fillStyle=i%2?'#68280030':'#fff3d53a';t.fillRect(r()*260,r()*260,.45+r()*2,1.2)}}
c.save();c.globalAlpha*=alpha;c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(x,y,w,h);c.restore()}
export function sheet(c,x,y,w,h){
rect(c,x,y,w,h,4,ramp(c,x,y,x+w,y+h,'#ffefcb','#f7e5bf','#e4c48b'));grain(c,x,y,w,h,.38)
rect(c,x+11,y+11,w-22,h-22,2,null,'#ac723988',1.6);rect(c,x+15,y+15,w-30,h-30,0,null,'#b48d5455')}
export function chop(c,str,x,y,r=32){
c.save();c.translate(x,y);c.rotate(-.064);rect(c,-r,-r,r*2,r*2,r*.16,'#a62b19','#751300',1)
rect(c,-r+3,-r+3,r*2-6,r*2-6,r*.1,null,'#fbd79f',1.5)
for(let i=0;i<str.length;i++)brush(c,str[i],((i%2)-.5)*r*.8,(Math.floor(i/2)-.46)*r*.79,r*.79,'#ffe7a4')
grain(c,-r,-r,r*2,r*2,.45);c.restore()}
