import {studio} from './paint.js'
import {maison} from './maison.js'
import {plate,shot} from './plan.mjs'
export async function stage(canvas,gl){
 const p=await studio(canvas,gl),m=maison(p)
 function frame(s,w,h,opt={}){
   p.size(w,h);m.cam.aspect=w/h;m.update(s,opt.cut,opt.hand)
   p.render(m.scene,m.cam,s,opt)
   return canvas
 }
 return {frame,m,p,plate,shot,canvas,dispose(){m.dispose();return p.dispose()}}
}
