import {create} from './engine.mjs'
import {initial,settings} from './physics.mjs'
import {Sound} from './sound.mjs'
export async function lifecycle(path,n=10){
 const rows=[],canvas=document.createElement('canvas')
 for(let i=0;i<n;i++){
 const eng=await create(canvas.cloneNode(),path),audio=new Sound()
 eng.size(320,180)
 await audio.enable();audio.play(1)
 let o={stage:i%2?'lab':'world',mode:['game','xray','dissolve'][i%3],...settings,flash:1,still:false}
 eng.draw(initial(o.stage),o);let counts={...eng.counts}
 if(eng.r.backend?.device)await eng.r.backend.device.queue.onSubmittedWorkDone()
 if(path==='gl')eng.r.getContext().finish()
 let before={...counts,audio:audio.active.size,contexts:+!!audio.ctx}
 let after={...eng.dispose(),...await audio.close()}
 rows.push({i:i+1,actual:eng.actual,before,after,renderer:{...eng.r.info.memory}})
 console.log(JSON.stringify(rows.at(-1)));await new Promise(f=>setTimeout(f,100))
 }
 return rows
}
