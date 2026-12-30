import {surface,shade,grain,drawText} from './studio.js'
import {randomSource} from '../../../labs/recoil-risk/sim.js'
// Cast-iron and cloisonné tile faces. Each casting uses an independent wear field.
export function foundry(){
 const list=document.querySelectorAll('#links > *')
 if(list[0]?.querySelector('canvas'))return
 for(let [i,entry] of [...list].entries()){
   const {c,map}=surface(792,344),r=randomSource(1945+i*358)
   const {canvas}=c
   let cast=c.createLinearGradient(4,5,57,338)
   for(let [f,col] of [[0,'#644022'],[.14,'#ffdd9a'],[.23,'#9f6334'],[.45,'#624422'],[.7,'#b18642'],[.85,'#ffce80'],[1,'#2c1e10']])cast.addColorStop(f,col)
   function plate(x,y,w,h,col,b=23){
     c.fillStyle=col;c.beginPath()
     c.moveTo(x+b,y);c.lineTo(x+w-b,y);c.quadraticCurveTo(x+w-b,y+b,x+w,y+b);c.lineTo(x+w,y+h-b)
     c.quadraticCurveTo(x+w-b,y+h-b,x+w-b,y+h)
     c.lineTo(x+b,y+h);c.quadraticCurveTo(x+b,y+h-b,x,y+h-b);c.lineTo(x,y+b)
     c.quadraticCurveTo(x+b,y+b,x+b,y);c.fill()
   }
   plate(12,64,768,244,'#482912',38);plate(8,51,770,242,cast,38)
   plate(19,65,749,212,'#161919',32);plate(27,74,733,194,cast,29)
   plate(32,79,723,184,i?'#131d1e':'#134340',27)
   c.save();c.clip()
   for(let j=0;j<185;j++)shade(c,r()*790,r()*230+60,12+111*r(),r()*63,.15,j%2?'102,73,28':'12,85,82')
   for(let j=0;j<120;j++){
     c.strokeStyle=j%3?'#ffd9941b':'#0d171ea9';c.lineWidth=r()*4
     let x=r()*800,y=r()*340;c.beginPath();c.moveTo(x,y);c.lineTo(x+69*r(),y-20*r());c.stroke()
   }
   c.restore()
   const w=+!i
   for(let X of [99,688]){
     c.save();c.translate(X,57);c.rotate((r()-.5)*.11)
     c.fillStyle='#462019';c.fillRect(-10,-57,20,24)
     c.lineWidth=22;c.strokeStyle='#1e150d';c.beginPath();c.ellipse(0,17,29,43,0,0,7);c.stroke()
     c.strokeStyle=cast;c.lineWidth=15;c.stroke()
     for(let j=0;j<4+i%3;j++){
       c.fillStyle=j%2?'#a63616':'#611e0b';c.fillRect(-19,-27-j*6,38,6)
     }
     c.restore()
     for(let y of [114,222]){
       c.beginPath();c.arc(X,y,19,0,7);c.fillStyle='#0a0e0e';c.fill()
       c.fillStyle=cast;c.beginPath();c.arc(X-2,y-2,14,0,7);c.fill()
       c.save();c.translate(X-2,y-2);c.rotate(r()*6);c.fillStyle='#482c12';c.fillRect(-10,-2,21,5);c.restore()
     }
   }
   if(i===4)for(let j=0;j<7;j++){c.fillStyle=j%2?'#b62d15':'#611a0c';c.fillRect(366+8*j,295,7,48)}
   const label=entry.textContent.trim().split('').join(i?' ':'')
   c.shadowBlur=13;c.shadowColor='#040404'
   drawText(c,label,395,170,w?113:87,i?'#edcd91':'#ffe8aa','center')
   c.shadowBlur=0;grain(c,792,344,15)
   entry.setAttribute('aria-label',entry.textContent.trim())
   entry.replaceChildren(canvas);map.dispose()
 }
}
