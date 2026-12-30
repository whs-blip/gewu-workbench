const vm=require('vm'),fs=require('fs')
const js=['utils.js','layout.js','trip.js','hall.js','stage.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')
const scene=vm.runInThisContext('(()=>{'+js+';return scene})()')
const w=+process.argv[2],fps=+process.argv[3],frames=process.argv.length>5?process.argv.slice(4).map(Number):Array.from({length:+process.argv[4]},(_,i)=>i/fps)
let j=0
function send(){
 if(j>=frames.length)return
 const time=frames[j++],arr=scene(0,time,w,w*9/16,0,0,true),len=Buffer.alloc(4)
 if(!arr.every(Number.isFinite))throw Error(time+' invalid mesh')
 len.writeInt32LE(arr.byteLength);process.stdout.write(len)
 const buf=Buffer.from(new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength))
 if(process.stdout.write(buf))setImmediate(send);else process.stdout.once('drain',send)
}
send()
