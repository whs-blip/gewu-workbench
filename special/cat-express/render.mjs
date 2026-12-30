import {createRequire} from "node:module"
import {mkdir,writeFile} from "node:fs/promises"
import {fileURLToPath} from "node:url"
import {start} from "./serve.mjs"
import {shots,source,duration} from "./src/score.js"
const require=createRequire(import.meta.url),{chromium}=require('playwright'),still=process.argv[2]==='--stills',base=still?fileURLToPath(new URL('./assets/',import.meta.url)):(process.argv[2]||'film')+'/'
await mkdir(base,{recursive:true})
const s=await start(0),b=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog']})
try{let p=await b.newPage();p.on('pageerror',e=>console.error(e));p.on('console',m=>m.type()==='error'&&console.error(m.text().slice(-900)))
const width=1920
await p.goto('http://127.0.0.1:'+s.address().port+'/special/cat-express/camera.html?w='+width);await p.waitForFunction(()=>window.stage)
let info={gpu:await p.evaluate(()=>stage.gpu),width,rate:24,frames:[]}
let list=still?[...shots.map((a,i)=>['s'+i,a[2],{}]),['a',11.96,{match:false}],['b',11.96,{}],['door',12,{}],['break',21,{ex:1}],['bad',21,{reverse:true,plastic:true}],['wide',21,{bare:true}],['wrong',21,{plastic:true}]]:Array.from({length:24*duration},(_,i)=>[('000'+i).slice(-4),source(i/24),{}])
for(let [n,t,o] of list){
 let [f,data]=await p.evaluate(([t,o,webp])=>{let f=stage.draw(t,o);return [f,stage.canvas.toDataURL(webp?'image/webp':'image/jpeg',.962).split(',')[1]]},[t,o,still])
 await writeFile(base+n+(still?'.webp':'.jpg'),Buffer.from(data,'base64'));info.frames.push([n,f.t,f.p,f.eye,f.calls]);if(still||+n%24===0)console.log(n,t,f.pose,new Date().toISOString())}
if(!still)await writeFile(base+'capture.json',JSON.stringify(info))
}finally{await b.close();s.close()}
