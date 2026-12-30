import {Vector3} from 'three';
import {$,all} from '../../../shared/ui.js';
import {patternNames,windowPaths} from './patterns.js';
import {testCompliance} from './compliance.js';

const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US'):'—';
const paths=patternNames.map((_,j)=>windowPaths(j+1).length);
const put=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v};
const v=(...p)=>new Vector3(...p);
export function survey(engine){
 const {model:{fx:{pool}},view}=engine.scene;
 const c=$('survey'),g=c.getContext('2d'),buttons=all('#pins [data-audit]');
 const test=testCompliance();
 put('privacyStats','拦截 '+test.caught+' / '+test.total+'　误报 '+test.falsePositives+' / '+test.controls.length);
 return (m=engine.metrics)=>{
  const show=engine.state.xray;
  if(c.hidden===show)c.hidden=$('pins').hidden=!show;
  if(!show)return;
  const {sunElevation:e,sunAzimuth:a,windowPattern:i}=engine.tape.values;
  const count=pool.counts,angle=a*Math.PI/180,alt=e*Math.PI/180;
  const length=1.43/Math.tan(alt),x=(i-6.5)*1.12;
  const dir=v(Math.sin(angle),0,Math.cos(angle)),foot=v(x,0,0);
  const at=foot.clone().addScaledVector(dir,length);
  const inCourt=at.z<=2.6&&Math.abs(at.x)<=7.2;
  put('projectStats','高度 '+e+'°　方位 '+a+'°');
  put('lightStats',engine.state.light?'窗心投影 '+length.toFixed(2)+' m'+(inCourt?'':' · 超出台基'):'光照已关');
  put('patternStats',String(i).padStart(2,'0')+'　'+patternNames[i-1]);
  put('pathStats','1:1 mm　·　'+paths[i-1]+' 条闭合路径');
  put('pairStats','A '+fmt(count.cleanA??count.A)+' → B '+fmt(count.B)+' 次');
  put('meshStats','瓦 '+fmt(m.tiles)+'　砖椽 '+fmt(m.bricks)+'　竿枝 '+fmt(m.stems));
  put('poolStats','叶 '+fmt(m.leaves)+'　母件 '+fmt(m.masters)+' 类');
  const r=c.getBoundingClientRect(),w=r.width,h=r.height;
  if(!w||!h)return;
  const dpr=devicePixelRatio,scale=Math.max(.71,Math.min(w/1340,h/750));
  if(c.width!==Math.round(w*dpr))c.width=Math.round(w*dpr);
  if(c.height!==Math.round(h*dpr))c.height=Math.round(h*dpr);
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  function project(p){
    const a=p.clone().project(view.camera);
    return {x:(1+a.x)*w/2,y:(1-a.y)*h/2,ok:Math.max(Math.abs(a.x),Math.abs(a.y),Math.abs(a.z))<=1}
  }
  function line(color,points,size=1,dash=[]){
    g.lineWidth=size*scale;g.strokeStyle=color;g.setLineDash(dash.map(d=>d*scale));g.beginPath();
    for(const p of points)g.lineTo(p.x,p.y);
    g.stroke();g.setLineDash([])
  }
  function circle(p,color,r,fill=false){
    g.lineWidth=1.2*scale;g.fillStyle=color;g.strokeStyle=color;
    g.beginPath();g.arc(p.x,p.y,r*scale,0,2*Math.PI);fill?g.fill():g.stroke()
  }
  const brass='#ffd28b',mint='#ade4cc',glass='#171619db';
  const win=v(x,1.43,0),base=project(foot),centre=project(win),shadow=project(at);
  const points=[inCourt?at:foot,v(3.74,3.31,.92),win,v(5.75,-.45,2.54)];
  if(w>540&&inCourt&&shadow.ok&&centre.ok&&base.ok&&engine.state.light){
    line(brass+'c8',[base,shadow],.95,[3,3]);
    line(brass+'d8',[centre,shadow],1.26);
    const radius=Math.min(1.03,length*.51);
    const arc=Array.from({length:23},(_,j)=>{
      const a=j*alt/22;
      return project(at.clone().addScaledVector(dir,-Math.cos(a)*radius).add(v(0,Math.sin(a)*radius,0)))
    });
    line(brass,arc,1.32);
    const anchor=arc[10],tx=anchor.x-9*scale,ty=anchor.y+15*scale;
    g.textAlign='center';g.font='500 '+12*scale+'px monospace';g.textBaseline='middle';
    const s=e+'°',bw=g.measureText(s).width+14*scale;
    g.fillStyle=glass;g.beginPath();g.roundRect(tx-bw/2,ty-10*scale,bw,20*scale,3*scale);g.fill();
    g.fillStyle=brass;g.fillText(s,tx,ty)
  }
  for(const btn of buttons){
    const id=+btn.dataset.audit,target=project(points[id]);
    if(!target.ok)continue;
    const box=btn.getBoundingClientRect(),left=id%2===0,col=left?box.right-r.x:box.left-r.x,row=box.top-r.y+box.height*.51;
    const color=id<2?brass:mint;
    const bend=col+(left?1:-1)*Math.min(Math.abs(target.x-col)*.32,54*scale);
    line(color+'bc',[{x:col,y:row},{x:bend,y:row},target],.85,[4,4]);
    circle(target,glass,6.2,true);circle(target,color,2.6,true);circle(target,color,6.2)
  }
 }
}
