import {$} from './ui.js';
export function percentile(a,q){return a.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(q*a.length)-1)]}
function trace(canvas,series,span,low,high,line){
  const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas;
  ctx.clearRect(0,0,w,h);
  for(const r of [.25,.5,.75]){
    ctx.fillStyle='rgba(157,224,206,0.07)';
    ctx.fillRect(0,Math.round(h*r),w,1);
  }
  function y(v){return h-4-(h-8)*(v-low)/(high-low)}
  if(line!==undefined){
    const ly=Math.round(y(line));
    ctx.fillStyle='rgba(232,194,141,0.52)';
    ctx.fillRect(0,ly,w,1);
  }
  if(!series.length)return;
  const pts=[];
  series.forEach(([v,event],i)=>{
    const x=(i+span-series.length)*w/span,py=y(v);
    if(event){ctx.fillStyle='rgba(244,182,89,0.78)';ctx.fillRect(x-.5,0,2,h)}
    pts.push([x,py]);
  });
  if(pts.length>1){
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'rgba(143,218,198,0.28)');
    grad.addColorStop(1,'rgba(143,218,198,0.01)');
    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.moveTo(pts[0][0],h);
    for(const [x,py] of pts)ctx.lineTo(x,py);
    ctx.lineTo(pts[pts.length-1][0],h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle='#9be6d2';
  ctx.lineWidth=1.85;
  ctx.lineJoin='round';
  ctx.beginPath();
  pts.forEach(([x,py],i)=>i?ctx.lineTo(x,py):ctx.moveTo(x,py));
  ctx.stroke();
}
export function profiler(){
  const frames=[];let last=-Infinity;
  return {frames,paint(now,raw,stat,line,external){
    if(raw>0){frames.push(raw*1000);if(frames.length>60)frames.shift()}
    if(now-last<175)return;last=now;
    const mean=frames.reduce((s,v)=>s+v,0)/frames.length;
    $('fps').textContent=mean?(1000/mean).toFixed(1):'—';$('ms').textContent=raw?(1000*raw).toFixed(1)+' ms':'—';
    $('calls').textContent=stat.calls??'—';$('tri').textContent=stat.tri?.toLocaleString()??'—';
    $('stats').title='引擎计数，含阴影等通道。帧间隔非 GPU 耗时。'+(stat.renderCalls==null?'':'累计渲染调用 '+stat.renderCalls);
    trace($('hist'),frames.map(f=>[f]),60,0,Math.max(33,...frames),16.67);
    const s=line.s;
    $('sim').textContent=(s.tick/120).toFixed(3)+' s';$('hitCount').textContent='触钟 '+s.hits;
    $('tick').textContent='步 '+s.tick;
    const seek=$('seek');seek.max=line.tape.end;seek.value=s.tick;seek.style.setProperty('--p',100*s.tick/(line.tape.end||1)+'%');
    if(!$('profiler').hidden){
      const c=$('wave');c.width=c.clientWidth*devicePixelRatio;c.height=c.clientHeight*devicePixelRatio;
      $('measure').textContent='摆角 '+(s.theta*180/Math.PI).toFixed(3)+'°　碰撞步 '+(s.last?.tick??'—')+'　帧间隔 P50 / P95 '+[.5,.95].map(q=>percentile(frames,q)?.toFixed(2)??'—').join(' / ')+' ms　'+frames.length+' 帧';
      if(external)external(c,s);else trace(c,line.samples,480,-.28,.28,0)
    }
  }}
}
