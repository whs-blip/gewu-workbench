import {create} from './engine.mjs'
import {initial} from './physics.mjs'
import {Sound} from './sound.mjs'
export async function lifecycle(path,n=10){
 const rows=[],canvas=document.createElement('canvas')
 for(let i=0;i<n;i++){
 const eng=await create(canvas.cloneNode(),path),audio=new Sound()
 eng.size(360,203)
 await audio.enable();audio.play(1)
 let o={bronze:i===2||i===5,stage:i%2?'lab':'world',mode:i%3===1?'xray':'game',explode:30,cx:1,cy:40,cz:18,radius:32,edge:1,glow:1,grain:.4,freq:1}
 eng.draw(initial(),o);let counts={...eng.counts}
 if(eng.r.backend?.device)await eng.r.backend.device.queue.onSubmittedWorkDone()
 if(path==='gl')eng.r.getContext().finish()
 let before={...counts,audio:audio.active.size,contexts:+!!audio.ctx}
 let after={...eng.dispose(),...await audio.close()}
 rows.push({i:i+1,actual:eng.actual,before,after,renderer:{...eng.r.info.memory}})
 console.log(JSON.stringify(rows.at(-1)));await new Promise(f=>setTimeout(f,100))
 }
 return rows
}
