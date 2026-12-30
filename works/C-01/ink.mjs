export function art(T){
 const tau=Math.PI*2
 function sheet(w,h,paint){
  const el=document.createElement('canvas');el.width=w;el.height=h
  let g=el.getContext('2d');paint(g,w,h)
  const m=new T.CanvasTexture(el);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4
  return m
 }
 const radial=(colors)=>sheet(512,512,(g,w,h)=>{let a=g.createRadialGradient(256,256,0,256,256,256);colors.forEach(([t,c])=>a.addColorStop(t,c));g.fillStyle=a;g.fillRect(0,0,w,h)})
 function tag(label,w=512){return sheet(w,128,(g,a,b)=>{
  g.fillStyle='#2b1711';g.fillRect(0,0,a,b);g.strokeStyle='#dba765';g.lineWidth=4;g.strokeRect(5,5,a-10,b-10)
  g.textBaseline='middle';g.textAlign='center';g.font='bold 70px "Noto Serif CJK SC",serif';g.fillStyle='#ffe0a3';g.fillText(label,w/2,64,w-38)
 })}
 const paper=sheet(640,960,(g,w,h)=>{
  g.fillStyle='#eacf9d';g.fillRect(0,0,w,h);g.strokeStyle='#ab643f';g.strokeRect(39,43,562,873)
  g.fillStyle='#3e3027';let lines=['天有时地有气','材有美工有巧','合此四者','然后可以为良']
  for(let i=0;i<6;i++){g.strokeRect(45+i*92,51,92,850);g.font='58px "Noto Serif CJK SC",serif';for(let [j,s] of [...(lines[i]||'')].entries())g.fillText(s,515-92*i,145+87*j)}
  g.strokeStyle='#a83220';g.lineWidth=6;g.strokeRect(82,725,78,78);g.fillStyle='#a83220';g.font='bold 52px serif';g.fillText('巧',95,784)
 })
 return {sheet,tag,paper,
 halo:radial([[0,'#ffffffe0'],[.23,'#ffffff66'],[.62,'#ffffff18'],[1,'#ffffff00']]),
 contact:radial([[0,'#000000ff'],[.55,'#000000b0'],[1,'#00000000']])}
}
