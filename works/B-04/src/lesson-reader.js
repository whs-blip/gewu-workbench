import {BRAND_NAME} from '../../../portal/brand.js';
import {hash,parseHash,defaults} from '../../../shared/preset.js';
import {preset,validate} from './timeline.js';
import {population} from './parts.js';
import {windowSVG,windowPaths,patternNames,moduleMM} from './patterns.js';
import defs from '../KNOBS.json' with {type:'json'};

const by=id=>document.getElementById(id);
const number=n=>n.toLocaleString('zh-CN');
const label=i=>String(i).padStart(2,'0')+'　'+patternNames[i-1];
const k=defaults(defs);
by('brand').lastChild.textContent=BRAND_NAME;
if(location.hash.startsWith('#p=')){
 try{Object.assign(k,validate(parseHash(location.hash),defs))}
 catch(e){by('status').textContent='配方未载入，使用定稿参数。'+e.message}
}
function link(){
 const route='./live.html'+hash(preset(defs,k));
 by('back').href=by('toEngine').href=route
}
function update(){
 const p=population(k.tileDensity,k.bambooLeaves);
 const total=Object.values(p).reduce((s,n)=>s+n,0);
 const roles=[
   ['瓦',p.barrel+p.pan+p.end,'#4a5655'],['砖椽',p.rafter+p.brick,'#b38356'],
   ['竹节与枝',p.stem+p.twig,'#a9ae77'],['叶',p.leaf,'#68836b']
 ];
 by('bar').replaceChildren();by('breakdown').replaceChildren();
 for(const [part,count,col] of roles){
  const cell=document.createElement('span'),swatch=document.createElement('i'),item=document.createElement('span');
  cell.style.background=swatch.style.background=col;cell.style.flex=count;
  item.append(swatch,part+' '+number(count));by('bar').append(cell);by('breakdown').append(item)
 }
 by('sum').textContent=number(total);by('types').textContent=Object.values(p).filter(n=>n>0).length;
 by('payload').textContent=number(total*76)+' B';
 const a=k.sunAzimuth*Math.PI/180,L=1.43/Math.tan(k.sunElevation*Math.PI/180);
 by('distance').textContent='投影长 '+L.toFixed(2)+' m　·　沿墙 '+(L*Math.sin(a)).toFixed(2)+' m　·　垂直墙 '+(L*Math.cos(a)).toFixed(2)+' m';
 link()
}
for(const [id,key] of [['density','tileDensity'],['leaves','bambooLeaves'],['elev','sunElevation'],['azim','sunAzimuth']]){
 const {min,max,step,unit}=defs[key],el=by(id);
 Object.assign(el,{min,max,step,value:k[key]});
 el.oninput=()=>{
   k[key]=+el.value;by(id+'V').value=number(k[key])+' '+unit;
   update()
 };
 el.oninput()
}
const big=by('window');
big.setAttribute('viewBox',[0,0,moduleMM,moduleMM].join(' '));
const forms=patternNames.map((_,j)=>windowPaths(j+1));
function select(id){
 k.windowPattern=id;
 const paths=forms[id-1];
 big.firstChild.setAttribute('d',paths.join(' '));
 by('scale').textContent=moduleMM+' × '+moduleMM+' mm　 /　通孔 '+(paths.length-1)+' 处';
 by('pathCount').textContent='闭合路径 '+paths.length;by('selected').textContent=label(id);
 [...by('patternList').children].forEach((button,index)=>button.setAttribute('aria-pressed',index===id-1));
 link()
}
for(const [j,paths] of forms.entries()){
 const button=document.createElement('button'),img=big.cloneNode(true);
 img.removeAttribute('id');img.setAttribute('aria-hidden','true');img.firstChild.setAttribute('d',paths.join(' '));
 button.append(img,patternNames[j]);button.onclick=()=>select(j+1);by('patternList').append(button)
}
select(k.windowPattern);
by('svg').onclick=()=>{
 const id=k.windowPattern,url=URL.createObjectURL(new Blob([windowSVG(id)],{type:'image/svg+xml;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='B-04_'+id+'_'+patternNames[id-1]+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
};
const titles=['矩阵与回放重现','独立网格释放','按母件合批','矢量闭合与毫米标尺','凭据脱敏正反例','五段文档解析'];
by('run').onclick=async()=>{
 const status=by('status'),host=by('probes');
 by('run').disabled=true;host.replaceChildren();status.textContent='正在本机执行…';
 try{
   const {runProbes}=await import('./checks.js');
   const results=await runProbes(defs);
   for(const [j,title] of titles.entries()){
     const key='P'+(j+1),data=results[key];
     if(data==null)throw Error(key+' 未返回结果');
     const item=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('pre');
     head.textContent=key+'　'+title+'　✓';
     body.textContent=JSON.stringify(data,null,2);
     item.append(head,body);host.append(item)
   }
   status.textContent=host.childElementCount+' / '+titles.length+' 项通过，展开查看本次读数。'
 }catch(e){status.textContent='未通过 · '+e.message}
 finally{by('run').disabled=false}
};
