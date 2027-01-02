import * as T from './three.webgpu.js'
export function flare(scene){
 const c=document.createElement('canvas');c.width=c.height=256
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(128,128,1,128,128,128)
 for(const [stop,a] of [[0,1],[.105,.51],[.27,.197],[.48,.074],[.75,.025],[1,0]])
   g.addColorStop(stop,'rgba(255,157,48,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const m=new T.SpriteMaterial({map,blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false})
 const o=new T.Sprite(m);scene.add(o);o.renderOrder=6
 return o
}
