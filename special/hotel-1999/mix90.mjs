import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import {start} from './serve.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const folder=resolve(process.argv[2]||'passage-export')
mkdirSync(folder,{recursive:true})
const server=start(0)
await new Promise(r=>server.once('listening',r))
const address='http:'+String.fromCharCode(47,47)+'127.0.0.1:'+server.address().port
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>console.error(e))
 await p.goto(address+'/special/hotel-1999/export.html')
 if(!process.argv[4]){const pcm=await p.evaluate(async()=>{
    let {sound}=await import('./runtime/film/mix.js'),{sample}=await import('./runtime/film/reel.mjs')
    const c=new OfflineAudioContext(2,48000*90,48000),engine=await sound(c)
    for(let j=0;j<90*60;j++)engine.tick(sample(j/60).s,j/60)
    let b=await c.startRendering(),left=b.getChannelData(0),right=b.getChannelData(1),data=new Int16Array(b.length*2)
    for(let i=0;i<b.length;i++){let r=Math.min(1,i/3500,(b.length-i)/27500)*32766;data[i*2]=r*Math.max(-1,Math.min(1,left[i]));data[i*2+1]=r*Math.max(-1,Math.min(1,right[i]))}
    let d=new Uint8Array(data.buffer),s=''
    for(let k=0;k<d.length;k+=32000)s+=String.fromCharCode(...d.slice(k,k+32000))
    return btoa(s)
 })
 writeFileSync(join(folder,'mix.raw'),Buffer.from(pcm,'base64'))
}}finally{await b.close();server.close()}
