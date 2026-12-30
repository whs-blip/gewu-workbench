export async function resolve(id,context,next){
 let file=id==='three'?'three/three.module.js':id.startsWith('three/addons/')?id.slice(6):null
 if(file)return {url:new URL('../runtime/'+file,import.meta.url).href,shortCircuit:true}
 return next(id,context)
}
