/* Node harness for the offline controls, assets and scene. Does not replace browser GPU testing. */
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), crypto=require('node:crypto')
process.chdir(__dirname)
const file=name=>fs.readFileSync(name,'utf8')
const html=file('../index.html'), js=html.split('<script>')[1].split('</script>')[0],input=JSON.parse(file('../original/Asia-City.html').split('\n')[35].split('=').slice(1).join('=').replace(/;$/,''))
let n=0
for(let key of ['ART','SOUND','LABEL','POSTER']){
 const array=key==='POSTER'?[input[key]]:input[key]
 for(let [i,src] of array.entries()) {
 const name=key==='POSTER'?'frame.jpg':key+i+(key==='SOUND'?'.mp3':'.png')
 assert(fs.readFileSync('../art/'+name).equals(Buffer.from(src.split(',')[1],'base64')),name)
 n++
 }
}
assert.equal(n,27)
console.log('OK',n,'original image, poster, layer, sound and label files matched byte by byte')
assert(!/\b(?:href|src)=["']https?:|fetch\(/i.test(html))
assert(fs.existsSync('../film/ASIA-CITY_R2.2_35s.mp4'))
const digest=arr=>crypto.createHash('sha256').update(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)).digest('hex')
const times=new Map;let rt=0,raf=0,checks=0
const g=new Proxy({getError:()=>0,NO_ERROR:0,getProgramParameter:()=>true,getShaderParameter:()=>true,checkFramebufferStatus:()=>1,FRAMEBUFFER_COMPLETE:1,bufferData(x,a){assert(a.every(Number.isFinite));assert.equal(a.length%24,0);checks++}},{get(a,b){return b in a?a[b]:()=>0}})
function trial(fallback=false){
 const elements={}
 function el(id){
 let s=new Set()
 return {id,hidden:['page','chapter','backup'].includes(id),children:[],setAttribute(){},focus(){},appendChild(a){this.children.push(a)},addEventListener(){},getContext(){return g},style:{setProperty(){}},clientWidth:1280,classList:{add(k){s.add(k)},remove(k){s.delete(k)},toggle(k,b=!s.has(k)){if(b)s.add(k);else s.delete(k)},contains(k){return s.has(k)}},setPointerCapture(){},getBoundingClientRect(){return {left:0,top:0,width:1280,height:720}},play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}}
 }
 const doc={addEventListener(){},getElementById(id){return elements[id]??=el(id)},querySelector:s=>el(s),createElement:el,createTextNode:t=>({textContent:t})}
 const win={},args={window:win,document:doc,location:{search:fallback?'?film':''},innerWidth:1280,Audio:class{paused=true;currentTime=0;play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}},Image:class{decode(){return Promise.resolve()}},ResizeObserver:class{observe(){}},performance:{now:()=>rt},requestAnimationFrame(cb){times.set(++raf,cb);return raf},setTimeout:()=>0,clearTimeout(){}}
 const state=new Function(...Object.keys(args),js+';return ()=>({playing,t,pending,selected,cues,scene,imgs,shaders:[z,d,v,f],audio})')(...Object.values(args))
 return {state,e:elements,key:(key,code='')=>win.onkeydown({key,code,preventDefault(){}})}
}
async function check(){
 let {state,e,key}=trial()
 await new Promise(resolve=>setImmediate(resolve))
 assert(!state().pending&&e.status.hidden)
 assert.equal(e.list.children.length,12);assert.equal(e.chapter.children.length,6)
 assert.equal(state().imgs.length,21)
 assert.deepEqual(state().shaders,['z','d','v','f'].map(k=>file(k+'.glsl')))
 function step(now){if(!state().audio.paused)state().audio.currentTime+=(now-rt)/1000;rt=now;let L=[...times.values()];times.clear();L.forEach(fn=>fn(now))}
 step(0);e.play.onclick();assert(state().playing)
 step(1500);assert.equal(state().t,1.5)
 e.play.onclick();assert(!state().playing);e.seek.value=11.47;e.seek.oninput()
 let cv=e.stage
 cv.onpointerdown({pointerId:1,clientX:400});cv.onpointermove({pointerId:1,clientX:530});cv.onpointerup({pointerId:1})
 assert(Math.abs(state().t-(11.47+35*130/1280))<1e-6)
 key('ArrowLeft');assert(Math.abs(state().t-(11.47+35*130/1280-1/30))<1e-6)
 e.audio.onclick();assert(state().audio.muted);e.audio.onclick();assert(!state().audio.muted)
 step(1700);e.play.onclick();step(3000);assert(state().playing&&state().t>15)
 e.chap.onclick();assert(!e.chapter.hidden&&!state().playing)
 for(let i=0;i<6;i++){key(String(i+1));assert.equal(state().t,state().cues[i][0]);step(rt+80)}
 e.slow.onclick();assert(!state().playing&&!e.page.hidden)
 for(let i=0;i<12;i++){e.list.children[i].onclick();assert.equal(state().selected,i);assert.equal(e.artwork.src,input.ART[i])}
 e.next.onclick();assert.equal(state().selected,0);key('ArrowLeft');assert.equal(state().selected,11)
 e.artwork.onclick();key('Escape');assert(!e.page.hidden);key('Escape');assert(state().playing&&e.page.hidden)
 step(rt+8500);assert(!state().playing);assert.equal(state().t,35)
 e.play.onclick();assert.equal(state().t,0);assert(state().playing)
 key('h');assert(e.show.classList.contains('clean'));key('r');assert(!state().playing)
 let alt=trial(true);assert.equal(alt.e.backup.src,'film/ASIA-CITY_R2.2_35s.mp4')
 alt.key('5');assert.equal(alt.e.backup.currentTime,20.78)
 console.log('OK simulated DOM and graphics bindings / play, pause, drag, audio, step, cues, viewer, zoom, end, replay, fallback')
 console.log('OK',checks,'JS draws incl. geometry validation, not browser frames')
 let count=0,scene=state().scene
 const pts=[0,2.33,4.5,6.5,9,10.5,12.4,13,14,14.966666667,15,15.03333,16.4,17.9,18.5,19.96667,20,20.03333,21.5,23,24.3,25,26.4,27.6,29,31,33,34.96667,35]
 const hashes=[]
 for(const time of pts){
 const geo=scene(0,time,1920,1080,0,0,true)
 assert(geo.every(Number.isFinite));assert.equal((geo.length-32)%24,0)
 hashes.push(digest(geo));count++
 }
 for(let j=pts.length-1;j>=0;j--)assert.equal(hashes[j],digest(scene(0,pts[j],1920,1080,0,0,true)))
 assert.notEqual(digest(scene(0,17.8,1280,720,.4,0,true)),digest(scene(0,17.8,1280,720,-.4,0,true)))
 console.log('OK',count,'deterministic mesh checkpoints in both directions and interactive light')
}
check().catch(err=>{console.error(err);process.exitCode=1})
