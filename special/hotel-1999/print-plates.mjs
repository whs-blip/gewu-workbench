import {start} from './serve.mjs'
import {createRequire} from 'node:module'
import {writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const {chromium}=createRequire(import.meta.url)('playwright')
const dir=fileURLToPath(new URL('./evidence/',import.meta.url))
mkdirSync(dir,{recursive:true})
const host=start(0)
await new Promise(r=>host.once('listening',r))
const addr='http:'+String.fromCharCode(47,47)+'127.0.0.1:'+host.address().port
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-watchdog']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2})
 p.on('pageerror',e=>console.log(e));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,380))})
 await p.goto(addr+'/special/hotel-1999/plates.html?print',{timeout:120000})
 await p.waitForFunction(()=>!!window.plates,null,{timeout:120000})
 const files=await p.evaluate(()=>plates.files)
 for(let i of [0,1,2,3,6,7,8,9,10,4]){
    const img=await p.evaluate(i=>{plates.render(i);return document.getElementById('out').toDataURL('image/png').split(',')[1]},i)
    writeFileSync(dir+files[i]+'.png',Buffer.from(img,'base64'));console.log(files[i],img.length)
 }
 await p.goto(addr+'/labs/impasto-hotel/?backend=gl',{timeout:120000})
 await p.waitForFunction(()=>!!window.lab,null,{timeout:120000})
 await p.screenshot({path:dir+files[5]+'.png',timeout:120000})
}finally{await b.close();host.close()}
