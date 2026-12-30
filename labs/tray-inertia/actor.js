// Use the exact same character drawings, surface and footwork on this short stretch.
const Actor=(()=>{
let c,p=make(),t=0,ended=0,freeze=false,renderingTrial=true
const manual=false,img={},focus=true
/*RENDERER*/
async function prepare(){
 await Promise.all(['walk','serve','steps','turn','left','front','pivot','catch','notice','duck','props','tables','floor'].map(async n=>{
   let a=img[n]=new Image();a.src='../../special/steady-tray/assets/art/'+n+'.webp';await a.decode()
 }))
 split();moreCels();buildPoses();makeLayer(1);resetMotion()
}
function render(context,current,time,width,height){
 c=context
 if(current!==p||current.tick===0&&t>0){p=current;resetMotion();t=ended=0}
 if(t===0||p.state==='walk'&&p.tick*DT>t+.0001||p.state==='spill'&&p.tick*DT>t+.0001){
   t=p.tick*DT;inputMotion()
   for(const e of p.events)if(e.t===p.tick)actionBeat(e)
   rigStep()
 }else if(p.state==='spill'){t+=.007;ended+=.007;rigStep()}
 const s=min(width/374,height/334)
 c.save();c.scale(s,s);c.translate(width/(2*s)-X(0),height/(2*s)-Y(p.y)+117)
 const bg=layers[1],key=tableKey()
 if(key!==bg.last){bg.repaint(key);bg.last=key}
 c.drawImage(bg.base,0,0,1448,1086);worldLight(time);drawWaiter(time);c.restore()
}
function bowl(ctx){
 ctx.drawImage(img.served,-.42,-.43,.84,.64)
}
return {prepare,render,bowl}
})()
