import {BRAND_NAME} from '../../../portal/brand.js';
import {hash,parseHash,defaults} from '../../../shared/preset.js';
import {preset,validate} from './timeline.js';
import {makeLevel,flood} from './level.js';
import {trace,gateGeo,niche,goalLight} from './sight.js';
import {Mesh,MeshBasicMaterial,DoubleSide,Vector3} from 'three';
import defs from '../KNOBS.json' with {type:'json'};

const $=id=>document.getElementById(id);
const put=(id,t)=>$(id).textContent=t;
const toggle=(el,v)=>el.setAttribute('aria-pressed',String(v));
const k=defaults(defs);
$('brand').lastElementChild.textContent=BRAND_NAME;
if(location.hash.startsWith('#p=')){
 try{Object.assign(k,validate(parseHash(location.hash),defs))}
 catch(e){put('status','配方读取失败，使用默认值。'+e.message)}
}
function line(g,points,color,width=1,dash=[]){
 g.setLineDash(dash);g.lineWidth=width;g.strokeStyle=color;g.beginPath();
 for(const p of points)g.lineTo(...p);
 g.stroke();g.setLineDash([])
}
function dot(g,[x,y],r,color){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()
}

// Sample the same gate geometry in the plane through the light and the line of eye points. No drawing is used for the occlusion test.
function archStudy(){
 const c=$('gate'),g=c.getContext('2d'),area=new Mesh(gateGeo([]),new MeshBasicMaterial({side:DoubleSide}));
 const X=x=>420+326*(x-goalLight.x),Y=z=>86+332*(z-goalLight.z),point=p=>[X(p.x),Y(p.z)];
 const section=(x,z)=>new Vector3(x,goalLight.y+(niche.y+1.6-goalLight.y)*(z-goalLight.z)/(niche.z+.36-goalLight.z),z);
 const eye=offset=>section(niche.x+offset,niche.z+.36);
 const probe=eyePoint=>trace(eyePoint,goalLight,[area]);
 const backdrop=document.createElement('canvas');backdrop.width=c.width;backdrop.height=c.height;
 const b=backdrop.getContext('2d');
 b.fillStyle='#22282f';b.fillRect(0,0,c.width,c.height);
 for(let n=-6;n<7;n++)line(b,[[X(niche.x+n*.2),0],[X(niche.x+n*.2),560]],'#353d46');
 for(let n=-1;n<8;n++)line(b,[[0,Y(goalLight.z+n*.2)],[840,Y(goalLight.z+n*.2)]],'#353d46');
 // Radial visibility from the lamp, clipped at the first real obstacle.
 const lamp=point(goalLight);
 b.beginPath();b.moveTo(...lamp);
 for(let i=0;i<=450;i++){
  const a=Math.PI*i/450;
  const end=section(goalLight.x+2*Math.cos(a),goalLight.z+2*Math.sin(a));
  const ray=trace(goalLight,end,[area]);
  b.lineTo(...point(ray.point))
 }
 b.closePath();const grad=b.createRadialGradient(...lamp,0,...lamp,499);
 grad.addColorStop(0,'#f2c46e66');grad.addColorStop(1,'#f2c46e0a');b.fillStyle=grad;b.fill();
 // The inclined sections of the jambs are sampled from both sides.
 for(let i=0;i<c.width;i+=2){
  const x=niche.x+(i-420)/326,start=section(x,niche.z-.36),end=section(x,niche.z+.36);
  const front=trace(start,end,[area]),back=trace(end,start,[area]);
  if(!front.visible&&!back.visible){
   b.fillStyle='#eee9df';b.fillRect(i,Y(front.point.z),2,Y(back.point.z)-Y(front.point.z))
  }
 }
 b.font='24px sans-serif';b.fillStyle='#ecc782';b.textAlign='center';b.fillText('信标',420,44);
 dot(b,lamp,14,'#fbca83');dot(b,lamp,6,'#fff8e2');
 b.fillStyle='#d3d3cb';b.fillText('观察点  /  横移范围 ±1.10 m',420,525);
 line(b,[point(eye(-1.1)),point(eye(1.1))],'#bbc6d0',2,[4,8]);
 function draw(){
  const dx=+$('offset').value,p=eye(dx),r=probe(p),A=point(p),B=point(r.point),col=r.visible?'#75ebbe':'#ffc074';
  g.drawImage(backdrop,0,0);
  if(!r.visible)line(g,[B,lamp],'#e7bf7944',4,[5,7]);
  line(g,[A,B],col,5,r.visible?[]:[11,8]);
  if(!r.visible)dot(g,B,8,'#ff9d58');
  dot(g,A,15,'#17222a');dot(g,A,11,col);dot(g,A,4,'#1f242a');
  put('offsetLabel',(dx>0?'+':'')+dx.toFixed(3)+' m');
  put('rayState',r.visible?'瞭望 · 直视信标':'庇护 · 石柱遮挡');
  put('rayLength',r.distance.toFixed(3)+' m');
  $('rayState').dataset.visible=r.visible
 }
 $('offset').oninput=draw;
 $('center').onclick=()=>{$('offset').value='0';draw()};
 $('side').onclick=()=>{$('offset').value='.905';draw()};
 draw()
}
archStudy();

const compact=matchMedia('(max-width:620px)');
const options=[...$('seedList').children];
let repaired=false,L,wave,depth,maximum,timer;
function drawGrid(){
 const c=$('grid'),g=c.getContext('2d'),stack=compact.matches;
 const width=stack?600:1800,height=stack?2016:672;
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 g.clearRect(0,0,width,height);g.font='23px sans-serif';g.textAlign='center';g.textBaseline='middle';
 const sx=j=>stack?0:600*j,sy=j=>stack?672*j:0;
 for(let j=0;j<3;j++){
  const x=sx(j),y=sy(j);
  g.fillStyle='#eeeae1';g.fillRect(x+6,y+6,588,660);g.fillStyle='#534e45';
  g.fillText(['Ⅰ　塔基与下段','Ⅱ　回廊与中段','Ⅲ　露台与上段'][j],x+300,y+51);
  for(let n=0;n<5;n++){
   const a=94+103*n;
   line(g,[[x+a,y+110],[x+a,y+618]],'#d6d0c5',2);
   line(g,[[x+46,y+a+62],[x+554,y+a+62]],'#d6d0c5',2)
  }
 }
 const locations=L.nodes.map(n=>{
  const j=Math.max(0,Math.min(2,Math.round(n.y/4)));
  return [sx(j)+300+103*n.x/1.525,sy(j)+362+103*n.z/1.525-17*(n.y-j*4)]
 });
 const marked=wave.distance.map(d=>d>=0&&d<=depth),done=marked[L.goal];
 const route=new Set(L.path.slice(1).map((id,i)=>[id,L.path[i]].sort().join()));
 for(const {a,b,pass,bridge} of L.edges){
  const A=locations[a],B=locations[b],color=!pass?'#b35543':bridge?'#bb7936':'#938d80';
  line(g,[A,B],color,bridge?5:4,!pass||bridge&&!L.open?[10,9]:[]);
  if(done&&route.has([a,b].sort().join()))line(g,[A,B],'#2c8a65',bridge?4:8);
  if(bridge){
   const t=.66,x=(1-t)*A[0]+t*B[0],y=(1-t)*A[1]+t*B[1];
   g.save();g.translate(x,y);g.rotate(Math.atan2(B[1]-A[1],B[0]-A[0]));
   line(g,[[-17,-13],[2,0],[-17,13]],'#ab6729',7);g.restore()
  }
 }
 L.nodes.forEach((n,id)=>{
  const point=locations[id],active=wave.distance[id]===depth;
  if(active)dot(g,point,30,'#55b39448');
  dot(g,point,22,n.repair?'#b78435':'#b1aa98');
  dot(g,point,19,!marked[id]?'#fbf9f3':active?'#117d5f':'#486776');
  g.fillStyle=marked[id]?'#fff':'#686156';g.font='20px monospace';
  g.fillText(id===L.start?'起':id===L.goal?'终':String(id),...point)
 });
 put('count','深度 '+depth+' / '+maximum);
 $('frame').max=maximum;$('frame').value=depth;
 put('connect','已入队 '+marked.filter(Boolean).length+' / '+L.nodes.length+'　'+(done?'到达终点':depth===maximum?'无路可达':'扩张中'));
 $('one').disabled=depth===maximum;
 if(depth===maximum)pause()
}
function pause(){
 clearInterval(timer);timer=null;put('play','播放')
}
function refresh(){
 pause();
 L=makeLevel(k,repaired);wave=flood(L);maximum=Math.max(...wave.distance);depth=maximum;
 $('scale').value=k.elevationScale;$('jump').value=k.maxJumpHeight;
 put('scaleLabel',k.elevationScale.toFixed(2)+'×');put('jumpLabel',k.maxJumpHeight.toFixed(2)+' m');
 options.forEach((b,i)=>toggle(b,k.seedIndex===i));toggle($('lower'),L.open);
 put('lower',L.open?'升起吊桥':'放下吊桥');
 $('fix').disabled=!repaired&&L.pass;put('fix',repaired?'撤销修复':'架阶修复');
 const a=L.stepsBase??'—',b=L.stepsShortcut??'—',percent=L.saving==null?'—':L.saving.toFixed(2)+'%';
 put('comparison','闭桥 '+a+'　开桥 '+b+'　节省 '+percent);
 $('diagnosis').dataset.fail=!L.pass;
 const gap=L.blocked;
 put('diagnosis',gap?'格点 '+gap.a+' 与 '+gap.b+' 高差 '+gap.dy.toFixed(3)+' m，超过跳高限制。':
  '入口至信标最少 '+L.steps+' 步。'+(L.repaired?'修复插入 '+L.nodes.filter(n=>n.repair).length+' 个格点。':''));
 $('back').href=$('toEngine').href='./live.html'+hash(preset(defs,k));
 drawGrid()
}
options.forEach((b,i)=>b.onclick=()=>{k.seedIndex=i;repaired=false;refresh()});
$('lower').onclick=()=>{k.shortcutOpen=+!k.shortcutOpen;refresh()};
$('fix').onclick=()=>{repaired=!repaired;refresh()};
$('scale').oninput=e=>{k.elevationScale=+e.target.value;refresh()};
$('jump').oninput=e=>{k.maxJumpHeight=+e.target.value;refresh()};
$('rewind').onclick=()=>{pause();depth=0;drawGrid()};
$('one').onclick=()=>{pause();depth=Math.min(maximum,depth+1);drawGrid()};
$('frame').oninput=e=>{pause();depth=+e.target.value;drawGrid()};
$('play').onclick=()=>{
 if(timer)return pause();
 if(depth===maximum){depth=0;drawGrid()}
 put('play','暂停');timer=setInterval(()=>{depth++;drawGrid()},410)
};
compact.addEventListener('change',drawGrid);
window.addEventListener('pagehide',pause);
refresh();
$('run').onclick=async()=>{
 $('run').disabled=true;$('probes').replaceChildren();put('status','验算中…');
 try{
  const {runProbes}=await import('./checks.js');
  const results=runProbes(defs);
  const labels=['三套种子的拓扑差异','有向吊桥与最短路','断崖定位与自动修复','高差倍率越界','拱门洞心与柱后射线','120 Hz 漫步与回放'];
  for(const [i,label] of labels.entries()){
   const key='P'+(i+1),box=document.createElement('details'),head=document.createElement('summary'),pre=document.createElement('pre');
   if(!results[key])throw Error('缺少 '+key+' 的实算记录');
   head.textContent=key+'　'+label+'　通过';pre.textContent=JSON.stringify(results[key],null,2);
   box.append(head,pre);$('probes').append(box)
  }
  put('status',$('probes').children.length+' / '+labels.length+' 项通过')
 }catch(e){put('status','未通过　'+e.message)}
 finally{$('run').disabled=false}
}
