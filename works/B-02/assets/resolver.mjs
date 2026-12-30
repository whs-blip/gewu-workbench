// Offline import map for Node. Resolve the same three installation as live.html.
export function resolve(specifier, context, nextResolve) {
  const path=specifier==='three'?'three/three.module.js':
    specifier.startsWith('three/addons/')?'addons/'+specifier.slice(13):null;
  if(path)return {url:new URL('../../../vendor/'+path,import.meta.url).href,shortCircuit:true};
  return nextResolve(specifier,context);
}
