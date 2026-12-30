import {clamp} from "./physics.mjs"
export const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
export function gauge(parent,name,min,max,step,unit,get,change,digits=1,labels=null){
 let g=document.createElement('div');g.className='gauge';g.tabIndex=0;g.role='slider'
 g.setAttribute('aria-label',name);g.setAttribute('aria-valuemin',min);g.setAttribute('aria-valuemax',max)
 g.innerHTML='<label>'+name+'<output></output></label><i></i>';parent.appendChild(g)
 function sync(){let a=clamp(+get(),min,max)
 g.style.setProperty('--val',100*(a-min)/(max-min)+'%');g.setAttribute('aria-valuenow',a);g.querySelector('output').textContent=labels?.[a]??(a.toFixed(digits)+unit)}
 function set(a){change(+clamp(min+Math.round((a-min)/step)*step,min,max).toFixed(5));sync()}
 drag(g,(x)=>set(min+x*(max-min)))
 g.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End','Home'].includes(e.key)){
 e.preventDefault();e.stopPropagation();set(e.key==='End'?max:e.key==='Home'?min:get()+step*(['ArrowUp','ArrowRight'].includes(e.key)?1:-1))}}
 sync();return sync
}
export function drag(g,on,up=()=>{}){
 let id
 function run(e){const b=g.getBoundingClientRect();on(clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1),e)}
 g.onpointerdown=e=>{id=e.pointerId;g.setPointerCapture(id);run(e)}
 g.onpointermove=e=>{if(id===e.pointerId)run(e)}
 g.onlostpointercapture=()=>{id=null;up()}
}
export function grade(c,xray=false,lab=false){
 let g=c.getContext('2d'),w=c.width,h=c.height,port=w/h<1.04
 g.clearRect(0,0,w,h)
 const wash=(gradient,stops)=>{for(let [k,col] of stops)gradient.addColorStop(k,col);g.fillStyle=gradient;g.fillRect(0,0,w,h)}
 const x=lab||port?.5:.595
 wash(g.createRadialGradient(x*w,h*.45,h*.17,x*w,h*.45,Math.max(.68*w,.74*h)),[[0,'#1b0c0000'],[.47,'#100d050c'],[.78,'#08090852'],[1,'#040505d6']])
 if(!lab&&!port)wash(g.createLinearGradient(0,0,w,0),[[0,'#080905ef'],[.17,'#100f0bd1'],[.27,'#100d0a96'],[.44,'#100b0700'],[.95,'#0a090619'],[1,'#0a09068a']])
 wash(g.createLinearGradient(0,0,0,h),[[0,'#070705a3'],[.2,'#17100a00'],[.7,'#1c100400'],[.91,'#0b080664'],[1,'#030303dc']])
 if(!lab&&!xray)wash(g.createLinearGradient(0,0,w*.35,h),[[0,'#ffcd7029'],[.38,'#ffdb8221'],[.76,'#ffe3a000']])
 if(port)wash(g.createLinearGradient(0,0,0,h),[[0,'#090c09ab'],[.23,'#15160944'],[.43,'#0c0d0b00'],[.65,'#0c0c0900'],[.82,'#0909067f'],[1,'#110804ce']])
}
