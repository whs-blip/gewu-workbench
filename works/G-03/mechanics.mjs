// Executed inside the live page, after all three shots have been taken.
// Read joint transforms at each logical step without rendering 1,802 extra frames.
export function measure(){
 const {model:m,stage,canvas}=window.shell
 const {tick:end}=m.replay()
 const state={mode:'game',plane:false}
 const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])))
 let minimumClearance=Infinity,mechanicalError=0,seatError=0,headMotion=0,headError=0,replayError=0
 let firstMotion=null,firstOpen=null,fullyOpen=null,unlock=null
 const positions=[],hits={}
 function sample(){
  stage.place(m,state)
  const a=stage.audit(),p=m.pose(),t=m.s.tick
  if(!a.head.length)throw Error('无头部骨骼')
  const angles=[...a.angles,...a.open]
  if(!m.s.hasArchiveProof&&angles.some(x=>x!==0))throw Error('物证未齐，机关已动')
  if(m.s.hasArchiveProof)unlock=m.s.unlockTick
  if(a.angles.some(x=>x>0))firstMotion??=t
  if(a.open[0]>0)firstOpen??=t
  if(angles.every(x=>Math.abs(x)===90))fullyOpen??=t
  const expected=[...p.locks,p.door,-p.door].map(x=>x*180/Math.PI)
  mechanicalError=Math.max(mechanicalError,diff(expected,angles))
  minimumClearance=Math.min(minimumClearance,a.clearance)
  seatError=Math.max(seatError,a.seatError)
  const hardware=stage.model.locks.flatMap(l=>[...l.bolt.position.toArray(),...l.wheel.matrixWorld.elements])
  return {head:a.head,pose:[...angles,...a.gears,...hardware,...stage.model.conrod.instanceMatrix.array]}
 }
 m.seek(0)
 for(let i=0;i<=end;i++){
  if(i)m.step()
  const row=sample()
  positions.push(row)
  headMotion=Math.max(headMotion,diff(row.head,positions[0].head))
 }
 for(let i=end;i>=0;i--){
  m.seek(i)
  const row=sample()
  headError=Math.max(headError,diff(row.head,positions[i].head))
  replayError=Math.max(replayError,headError,diff(row.pose,positions[i].pose))
 }
 for(const id of ['ledger','seal','ash']){
  stage.move(id,true);stage.place(m,state)
  hits[id]=stage.hit(0,0)||null
 }
 const gl=canvas.getContext('webgl2')
 const ext=gl?.getExtension('WEBGL_debug_renderer_info')
 const adapter=gl?.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
 return {adapter,ticks:end+1,unlock,firstMotion,firstOpen,fullyOpen,minimumClearance,mechanicalError,seatError,headMotion,headError,replayError,hits}
}

