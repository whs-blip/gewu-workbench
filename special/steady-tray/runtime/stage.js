export function scope(){
 const ctrl=new AbortController()
 let raf=0,n=0
 return {on(t,k,f,options={}){t.addEventListener(k,f,{...options,signal:ctrl.signal});n++},
 frame(f){if(!ctrl.signal.aborted)raf=requestAnimationFrame(t=>{raf=0;f(t)})},
 close(){ctrl.abort();if(raf)cancelAnimationFrame(raf);raf=n=0},
 count(){return {listeners:n,frames:+!!raf,aborted:ctrl.signal.aborted}}}
}
