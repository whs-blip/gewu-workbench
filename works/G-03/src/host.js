// Pack-00 r2 native integration boundary via shared/renderer.js & portal/brand.js
export async function connect(kind,canvas){
 const [{makeRenderer},{BRAND_NAME}]=await Promise.all([import('../../../shared/renderer.js'),import('../../../portal/brand.js')]);
 document.title=BRAND_NAME+' · 天一阁 · 暗阁守藏人';
 const logs=[];
 const dev=await makeRenderer(kind,(lvl,msg)=>logs.push({lvl,msg}));
 const renderer=dev.renderer;
 if(!renderer?.domElement)throw Error('底座未交付渲染设备');
 const shared=renderer.domElement;
 shared.id='stage';shared.tabIndex=0;shared.setAttribute('aria-label','天一阁教学场景');
 canvas.replaceWith(shared);
 return {
  renderer,
  nodes:dev.nodes,
  back:dev.label,
  canvas:shared,
  logs,
  dispose:async()=>{await renderer.dispose()}
 }
}
