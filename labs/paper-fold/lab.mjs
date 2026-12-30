import {mechanism,pressure,gauge} from '../../special/banquet-popup/runtime/drawing.mjs'
import {beam,stock,bounds} from '../../special/banquet-popup/runtime/model.mjs'
const $=k=>document.getElementById(k),v=k=>+$(k).value,put=(k,s)=>$(k).textContent=s
let fault=false,g=250,hidden=false,start,done,x,y,pause,timer
function draw(){
 let a=v('crease'),b=v('press'),r=beam(a,b),f=v('fold'),l=v('layers'),c=v('cal'),t=stock(g,l,c)
 $('a').innerHTML=pressure(a,b);put('a1',a+'°');put('a2',b.toFixed(1)+' N')
 put('load','截面高 '+r.h.toFixed(1)+' mm　·　挠度 '+(r.drop>=32?'≥32':r.drop.toFixed(3))+' mm　·　0° 平展，180° 对折')
 $('b').innerHTML=['弹起 · V 折桌','拉动 · 上菜条','旋转 · 合圆盘'].map((s,i)=>'<div>'+mechanism(i,f,.84,fault)+s+'</div>').join('')
 put('b1',f+'°');$('report').classList.toggle('bad',fault)
 put('report',fault?'止折线外移 10 mm，吃掉 2 mm 余边，纸端越出 '+(bounds(1,1,true).box[1][1]-150)+' mm。请移回折线。':f?'拖向 0°，看桌沿收回、拉片退进书口、圆盘沿中缝折起。':'三组纸样已归位，0° 投影均在 150 × 210 mm 页内。')
 $('d').innerHTML=gauge(g,l,c);put('d1',l+' 层');put('d2',c.toFixed(2))
 $('gap').classList.toggle('bad',t.gap<.04);put('gap','槽高 0.68 − '+l+' × '+c.toFixed(2)+' = '+t.gap.toFixed(2)+' mm。'+(t.gap<.04?'预留不足，易卡滞。减一层再试。':'克重按 g/m² 计，纸厚可按实测调节。'))
}
document.querySelectorAll('input').forEach(e=>e.oninput=draw)
function errorTest(x){fault=x;$('fold').value=0;$('wrong').classList.toggle('on',x);$('fix').classList.toggle('on',!x);draw()}
$('wrong').onclick=()=>errorTest(true);$('fix').onclick=()=>errorTest(false);$('open').onclick=()=>{errorTest(false);$('fold').value=180;draw()}
let grams=[...$('grams').children];grams.forEach((e,i)=>e.onclick=()=>{g=[180,250,350][i];$('cal').value=stock(g).cal;grams.forEach(q=>q.classList.toggle('on',e===q));draw()})
function reset(h){hidden=h;$('tab').textContent='➜';start=pause=null;done=false;clearTimeout(timer);$('hide').classList.toggle('on',h);$('show').classList.toggle('on',!h);$('tab').className=h?'hide':'';put('log','请新读者试着开席。进入纸面开始计时，停留 0.6 秒记一处。')}
$('retry').onclick=()=>reset(hidden);$('hide').onclick=()=>reset(true);$('show').onclick=()=>reset(false)
function enter(e){
 if(done)return
 let r=$('trial').getBoundingClientRect()
 if(!start)start=performance.now()
 if(pause)return
 x=Math.round((e.clientX-r.x)/r.width*100);y=Math.round((e.clientY-r.y)/r.height*100);clearTimeout(timer)
 timer=setTimeout(()=>{if(!done){pause=(x<35?'左页':x<69?'中缝附近':'右页')+' ('+x+'%, '+y+'%)';put('log','首次停顿在'+pause)}},600)
}
$('trial').onpointermove=enter;$('trial').onpointerenter=enter;$('trial').onpointerleave=()=>clearTimeout(timer)
$('trial').onpointerdown=e=>{enter(e);if(e.target!==$('tab')||done)return;done=true;clearTimeout(timer);$('tab').className='found';$('tab').textContent='✓'
 let row={version:hidden?'隐藏':'缺口',seconds:((performance.now()-start)/1000).toFixed(2),pause:pause||'未停顿'}
 let records=JSON.parse(localStorage.getItem('gw-s4-first')||'[]');records.push(row);localStorage.setItem('gw-s4-first',JSON.stringify(records.slice(-100)))
 put('log',row.version+' · 找到用时 '+row.seconds+' 秒　/　'+row.pause+'　·　本机第 '+records.length+' 次')}
$('retry').addEventListener('click',()=>$('tab').textContent='➜')
reset(false);draw()
let loop
function cancel(){cancelAnimationFrame(loop);loop=0;put('demo','▷ 试动')}
$('fold').addEventListener('input',cancel)
for(let id of ['wrong','fix','open'])$(id).addEventListener('click',cancel)
$('demo').onclick=()=>{
 if(loop){cancel();return}
 errorTest(false)
 let t0=performance.now();put('demo','Ⅱ 暂停')
 function step(now){
 let f=Math.min(1,(now-t0)/4200)
 $('fold').value=Math.round(90*(1-Math.cos(f*Math.PI*2)));draw()
 if(f<1)loop=requestAnimationFrame(step)
 else cancel()}
 loop=requestAnimationFrame(step)}
$('csv').onclick=()=>{
 let data=JSON.parse(localStorage.getItem('gw-s4-first')||'[]')
 let content='\ufeff版本,耗时秒,首次停留\n'+data.map(row=>[row.version,row.seconds,'"'+String(row.pause).replaceAll('"','""')+'"'].join(',')).join('\n')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));a.download='first-reading.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)}
