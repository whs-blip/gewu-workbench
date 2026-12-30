import {start} from './serve.mjs'
import {createRequire} from 'node:module'
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const dir=resolve(process.argv[2]||'rushes')
mkdirSync(dir,{recursive:true})
const {chromium}=createRequire(import.meta.url)('playwright')
const host=start(0)
await new Promise(r=>host.once('listening',r))
const addr='http:'+String.fromCharCode(47,47)+'127.0.0.1:'+host.address().port
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-watchdog']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 await p.goto(addr+'/special/hotel-1999/export.html')
 await p.evaluate(async()=>{
   let {theatre}=await import('./runtime/film/theatre.js')
   let {sample}=await import('./runtime/film/reel.mjs')
   let stage=await theatre(document.createElement('canvas'))
   window.atFrame=k=>{
      let {s,cam}=sample(k/24)
      return stage.render(s,1280,720,{cam,passage:true}).toDataURL('image/jpeg',.952).split(',')[1]
   }
 })
 for(let k=0;k<2160;k++){
   writeFileSync(join(dir,String(k).padStart(4,'0')+'.jpg'),Buffer.from(await p.evaluate(i=>atFrame(i),k),'base64'))
   if(k%24===0)console.log(k/24)
 }
}finally{await b.close();host.close()}
const run=(cmd,args)=>{if(spawnSync(cmd,args,{stdio:'inherit'}).status!==0)throw Error(cmd)}
run(process.execPath,[fileURLToPath(new URL('mix90.mjs',import.meta.url)),dir])
run('ffmpeg',['-nostdin','-n','-framerate','24','-i',join(dir,'%04d.jpg'),'-f','s16le','-ar','48000','-ac','2','-i',join(dir,'mix.raw'),'-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','16','-preset','veryfast','-threads','6','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','224k','-af','volume=0.9dB','-movflags','+faststart',join(dir,'hotel_1999_director_cut.mp4')])
