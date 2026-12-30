import {digest,windowIndex} from './physics.mjs'
import {$,all} from './studio.mjs'
const windows=[[0,5],[5,15],[15,30]]
export async function leaves({go,download,close,begin,toast}){
 const md=await(await fetch('CREDITS.md')).text()
 const blocks=md.trimEnd().split('\n## '),head=blocks.shift(),last=blocks[2].split('\n\n').pop()
 blocks[2]=blocks[2].slice(0,-last.length-2)
 const fields=all('#credits textarea'),keys=[]
 fields.forEach((a,i)=>{let p=blocks[i].indexOf('\n\n');keys.push(blocks[i].slice(0,p));a.value=blocks[i].slice(p+2).trim();a.oninput=seal})
 $('#last').textContent=last
 const credit=()=>head+fields.map((a,i)=>'\n## '+keys[i]+'\n\n'+a.value.trim()+'\n').join('')+'\n'+last+'\n'
 let token=0
 async function seal(){
 const id=++token,doc=credit(),empty=fields.some(a=>!a.value.trim()||/^## /m.test(a.value))
 $('#sign').disabled=$('#sum').disabled=true
 if(empty){$('#hash').textContent='请写满三栏，每栏保留一个标题。';return}
 const hex=await digest(doc)
 if(id===token){$('#hash').textContent=hex;$('#sign').disabled=$('#sum').disabled=false}
 }
 await seal()
 $('#sign').onclick=()=>download(new Blob([credit()],{type:'text/markdown;charset=utf-8'}),'CREDITS.md')
 $('#sum').onclick=()=>download(new Blob([$('#hash').textContent+'  CREDITS.md\n']),'CREDITS.sha256')
 const notes=all('#notes textarea'),clock=$('#seconds'),marks=[]
 let start=null,ended=null,alarm=0
 function elapsed(){return start===null?0:Math.min(30000,performance.now()-start)}
 function finish(){
 if(start===null||ended!==null)return
 if(performance.now()-start<30000){alarm=setTimeout(finish,Math.max(1,30000-elapsed()));return}
 ended=performance.now();clock.textContent='0.0 s';$('#start').disabled=false;toast('三十秒已到，可在折页写下观察。')
 }
 function watch(){
 if(ended!==null||start===null)return
 const ms=elapsed();clock.textContent=((30000-ms)/1000).toFixed(1)+' s'
 notes.forEach((a,i)=>a.style.borderColor=i===windowIndex(ms)?'#ff9d42':'')
 if(ms<30000)setTimeout(watch,89);else finish()
 }
 function beginTrial(){
 if(start!==null&&ended===null)return
 begin();close()
 start=performance.now();ended=null;marks.length=0
 $('#start').disabled=true;clearTimeout(alarm);alarm=setTimeout(finish,30000);watch()
 }
 const record=()=>({caseId:'X-01',clock:'performance.now',rate:1,elapsedMs:elapsed(),endedMs:ended===null?null:ended-start,
 phases:windows.map(([a,b],i)=>({fromSec:a,toSec:b,observation:notes[i].value,actions:marks.filter(x=>windowIndex(x.ms)===i)}))})
 $('#start').onclick=beginTrial
 $('#record').onclick=()=>download(new Blob([JSON.stringify(record(),null,2)],{type:'application/json'}),'X-01_盲测.json')
 function mark(action){let ms=elapsed();if(start!==null&&ms<30000&&marks.length<100&&!['move','look','zoom','stay'].includes(action))marks.push({ms,action})}
 for(let a of all('#plan [data-go]'))a.onclick=()=>{close();go(+a.dataset.go,true)}
 return {credit,record,beginTrial,mark,active:()=>start!==null&&elapsed()<30000,clear:()=>clearTimeout(alarm)}
}
