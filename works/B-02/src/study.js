import {BRAND_NAME} from '../../../portal/brand.js';
import {defaults,hash,parseHash} from '../../../shared/preset.js';
import {initialState,advance,pipeDepth,hz,preset,validate,Qfull,storage} from './hydro.js';

const $=id=>document.getElementById(id),fmt=(v,d=4)=>v.toFixed(d);
const maxSec=1800, middle=900;
const time=tick=>{
  const sec=tick/hz;
  return Math.floor(sec/60)+' 分 '+((sec%60).toFixed(3)).padStart(6,'0')+' 秒'
};
const svg=(id,attrs)=>{for(const k in attrs)$(id).setAttribute(k,attrs[k])};
function decorate(){
  let stones='',bolts='';
  for(let j=0;j<6;j++)for(let i=0;i<47;i++){
    const x=14+i*11+(j%2)*5,y=77+j*12,q=Math.sin((i+1)*(j+3)*13.25);
    stones+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+(5.6+.7*q)+'" ry="'+(5.9-q*.8)+'" transform="rotate('+(q*40)+' '+x+' '+y+')" fill="hsl(160,5%,'+(39+15*q)+'%)" stroke="#344648"/>'
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    bolts+='<circle r="1.9" cx="'+(415+33*Math.cos(a))+'" cy="'+(183+33*Math.sin(a))+'"/>'
  }
  $('stones').innerHTML=stones;$('studs').innerHTML=bolts
}
function schematic(s,k){
  const head=s.bedRatio*62,y=137-head,h=56*pipeDepth(s.use);
  svg('bedWater',{y,height:head});svg('pipeWater',{y:211-h,height:h});
  svg('meniscus',{d:head?'M14 '+(y-2)+'q4 2 10 2H502q6 0 10 -2':''});
  const rise=Math.sqrt(s.surfaceMm)*1.35;
  svg('surface',{d:'M175 44V'+(44-rise)+'H512V44Z'});
  $('bedLabel').textContent='水尺 '+fmt(s.bedHeadMm,1)+' / 450 mm';
  const ratio=s.use<.95&&s.use>=.9495?'<95.0':fmt(s.use*100,1);
  $('pipeLabel').textContent='管流利用率 '+ratio+'%　'+(s.use>=.95?'达到警戒':'低于警戒');
  $('depthLabel').textContent='管深比 '+fmt(h/56*100,1)+'%';
  $('inlet').textContent=fmt(s.inlet);$('pond').textContent=fmt(s.surface);$('bed').textContent=fmt(s.bed);$('out').textContent=fmt(s.out);
  $('residual').textContent='守恒残差 '+s.error.toExponential(2)+' m³';
  $('window').style.opacity=k.lamp?'1':'.12'
}

// Only the graph decimates to seconds. The cursor starts at a cached whole
// second and advances at 120 Hz without interpolating thresholds.
function series(k){
  const s=initialState(),samples=[];
  for(let sec=0;sec<=maxSec;sec++){
    if(sec)for(let i=0;i<hz;i++)advance(s,k);
    samples.push({...s})
  }
  return {samples,k}
}
function readAt(run,tick){
  const s={...run.samples[Math.floor(tick/hz)]};
  while(s.tick<tick)advance(s,run.k);
  s.pipeFill=pipeDepth(s.use);return s
}

let chosen,reference,k,tick=middle*hz,scale,defs;
const canvas=$('chart'),ctx=canvas.getContext('2d');
function plot(){
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2);
  canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
  const x=seconds=>40+seconds/maxSec*(w-53),y=mm=>h-28-mm/scale*(h-48);
  ctx.font='12px monospace';ctx.lineWidth=1;ctx.textAlign='right';
  for(let i=0;i<=4;i++){
    const v=i*scale/4,Y=y(v);
    ctx.strokeStyle='#29464c';ctx.beginPath();ctx.moveTo(40,Y);ctx.lineTo(w-13,Y);ctx.stroke();
    ctx.fillStyle='#b3caca';ctx.fillText(fmt(v,scale<.1?3:scale<1?2:1),35,Y+4)
  }
  ctx.textAlign='center';
  for(let i=0;i<=30;i+=w<500?10:5)ctx.fillText(i+'′',x(i*60),h-7);
  ctx.beginPath();ctx.moveTo(x(tick/hz),10);ctx.lineTo(x(tick/hz),y(0));ctx.strokeStyle='#93a7a8';ctx.stroke();
  const full=chosen.samples[maxSec].satTick;
  if(full!==null){
    const X=x(full/hz);
    ctx.beginPath();ctx.moveTo(X,19);ctx.lineTo(X,y(0));ctx.setLineDash([4,4]);ctx.strokeStyle='#89dcd2';ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#89dcd2';ctx.fillText('蓄满',Math.min(w-20,X),13)
  }
  for(const [run,color] of [[reference,'#f1c286'],[chosen,'#89dcd2']]){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2.4;
    run.samples.forEach((s,i)=>ctx.lineTo(x(i),y(s.surfaceMm)));ctx.stroke();
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(tick/hz),y(readAt(run,tick).surfaceMm),4.3,0,2*Math.PI);ctx.fill()
  }
}
function cursor(t){
  tick=Math.max(0,Math.min(maxSec*hz,t));$('time').value=tick;
  const s=readAt(chosen,tick),r=readAt(reference,tick);
  $('back').disabled=tick===0;$('next').disabled=tick===maxSec*hz;
  $('now').textContent=time(tick);$('tick').textContent='第 '+tick+' 步　·　'+hz+' Hz';
  $('actual').textContent='━ 本次分流 '+fmt(k.permeability,2)+'　'+fmt(s.surfaceMm)+' mm';
  $('other').textContent='━ 对照分流 '+fmt(reference.k.permeability,2)+'　'+fmt(r.surfaceMm)+' mm';
  const result=s.satTick===null?'还有 '+fmt(storage-s.bed,3)+' m³ 空隙。雨水仍能进入碎石层。':
    '碎石层在 '+time(s.satTick)+' 蓄满。此后新增降水全部留给地表和暗渠。';
  $('interpret').textContent=result+'当前泄量 '+fmt(s.q*1000,3)+' L/s。'+(s.warningTick===null?'尚未触发 95% 管流警戒。':'首次触发 95% 管流警戒的时间为 '+time(s.warningTick)+'。');
  schematic(s,k);plot()
}
function rerun(){
  chosen=series(k);
  reference=series({...k,permeability:k.permeability<=.5?.95:.05});
  scale=1.08*Math.max(reference.samples[maxSec].surfaceMm,chosen.samples[maxSec].surfaceMm);
  const params=['rainRateMmHr','permeability','culvertCapacity'];
  for(const key of params){
    $(key).value=k[key];$(key+'-value').textContent=k[key]+' '+defs[key].unit
  }
  $('return').href='./live.html'+hash(preset(defs,k));
  $('prediction').value='';$('answer').textContent='先估计，再看曲线。改动参数会清空本次预测。';
  $('context').textContent='当前泄量上限 '+fmt(Qfull*k.culvertCapacity*1000,4)+' L/s。五倍试验把 44 mm/h 提至 220 mm/h，并将分流设为 0.05。';
  let rain='';
  for(let i=0;i<Math.round(k.rainRateMmHr*.36);i++){
    const x=24+(i*31)%477,y=(i*17)%26;
    if(x>=350&&x<485&&y>=3)continue;
    rain+='<path d="M'+x+' '+y+' l'+(8*Math.tan(k.windAngleDeg*Math.PI/180))+' 8"/>'
  }
  $('rain').innerHTML=rain;cursor(tick)
}
function controls(){
  for(const key of ['rainRateMmHr','permeability','culvertCapacity']){
    const d=defs[key],label=document.createElement('label');
    const heading=document.createElement('span');heading.className='row';
    const slider=document.createElement('input'),val=document.createElement('output');
    val.id=key+'-value';heading.append(d.label,val);
    Object.assign(slider,{type:'range',min:d.min,max:d.max,step:d.step,id:key});
    slider.setAttribute('aria-label',d.label);
    slider.oninput=()=>{k[key]=+slider.value;rerun()};
    label.append(heading,slider);$('sliders').append(label)
  }
  const original={...k};
  $('pressure').onclick=()=>{Object.assign(k,{rainRateMmHr:220,permeability:.05,culvertCapacity:1,poolCap:6000});rerun()};
  $('study').onclick=()=>{Object.assign(k,{rainRateMmHr:200,permeability:.95,culvertCapacity:1});tick=middle*hz;rerun()};
  $('reset').onclick=()=>{k={...original};tick=middle*hz;rerun()};
  $('guess').onsubmit=e=>{
    e.preventDefault();
    const actual=chosen.samples[maxSec].surfaceMm,guess=$('prediction').valueAsNumber;
    $('answer').textContent='预测 '+guess+' mm，第 30 分钟实算 '+fmt(actual)+' mm，绝对误差 '+fmt(Math.abs(guess-actual))+' mm。';
    cursor(maxSec*hz)
  };
  $('time').oninput=e=>cursor(+e.target.value);
  canvas.onclick=e=>cursor(Math.round((e.offsetX-40)/(canvas.clientWidth-53)*maxSec*hz));
  $('next').onclick=()=>cursor(tick+1);$('back').onclick=()=>cursor(tick-1);
  $('mid').onclick=()=>cursor(middle*hz);$('end').onclick=()=>cursor(maxSec*hz);
  window.addEventListener('resize',plot);
  const rows=[];
  $('csv').disabled=$('clear').disabled=true;
  $('record').onclick=()=>{
    const s=readAt(chosen,tick);
    const row=[tick,k.rainRateMmHr,k.permeability,k.culvertCapacity,fmt(s.surfaceMm,7),fmt(s.bedHeadMm,7),fmt(s.out,7),fmt(100*s.use,4)];
    const tr=document.createElement('tr');
    row.forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});
    $('log').prepend(tr);rows.unshift(row.join(','));
    $('csv').disabled=$('clear').disabled=false
  };
  $('clear').onclick=()=>{rows.length=0;$('log').replaceChildren();$('csv').disabled=$('clear').disabled=true};
  $('csv').onclick=()=>{
    const a=document.createElement('a');
    const csv=['tick,rain_mm_hr,permeability,capacity_factor,surface_mm,bed_mm,out_m3,use_pct',...rows].join('\r\n');
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='B-02_samples.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
}
$('brand').textContent=BRAND_NAME;
try{
  const res=await fetch('./KNOBS.json');if(!res.ok)throw Error('无法读取 KNOBS.json');
  defs=await res.json();k={...defaults(defs),permeability:.95};
  $('warning').hidden=true;
  if(location.hash.startsWith('#p=')){
    try{k=validate(parseHash(location.hash),defs)}
    catch(e){$('warning').textContent='配方未载入，采用高透水对照。'+e.message;$('warning').hidden=false}
  }
  $('experiment').hidden=false;decorate();controls();rerun()
}catch(e){$('warning').textContent='实验初始化失败。'+e.message;$('warning').hidden=false}
