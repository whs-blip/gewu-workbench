import {windowSVG,windowPaths,windowLoops,patternNames,moduleMM} from './patterns.js';

const cross=([a,b],[c,d],[x,y])=>(c-a)*(y-b)-(d-b)*(x-a);
function intersects([a,b],[c,d]){
 for(let i=0;i<2;i++)if(Math.min(a[i],b[i])>Math.max(c[i],d[i])||Math.max(a[i],b[i])<Math.min(c[i],d[i]))return false;
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
}
function inside(point,loop){
 const [x,y]=point;
 let contained=false;
 for(let i=0;i<loop.length;i++){
   const [a,b]=loop[i],[c,d]=loop[(i+1)%loop.length];
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)contained=!contained
 }
 return contained
}
function check(value,msg){if(!value)throw Error('P4 · '+msg)}
function parsePath(d){
 check(/^M \d+(?:\.\d+)? \d+(?:\.\d+)?(?: L \d+(?:\.\d+)? \d+(?:\.\d+)?){2,} Z$/.test(d),'仅允许绝对坐标和闭合轮廓');
 const points=d.slice(2,-2).split(' L ').map(pair=>pair.split(' ').map(v=>Math.round(Number(v)*100)));
 check(points.flat().every(n=>Number.isSafeInteger(n)&&n>=0&&n<=moduleMM*100),'轮廓超出毫米画幅');
 check(new Set(points.map(p=>p.join(','))).size===points.length,'重叠顶点');
 return points
}

export function testPatterns(){
 const counts=[],unique=new Set();
 check(patternNames.length===12,'漏窗数不符');
 for(let id=1;id<=patternNames.length;id++){
   const svg=windowSVG(id),d=Array.from(svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g),m=>m[1]);
   check(/width="980mm" height="980mm" viewBox="0 0 980 980"/.test(svg),'1:1 毫米尺寸');
   check(svg.trim().endsWith('</svg>')&&!/<(?:image|script|foreignObject|use)\b/i.test(svg),'非法 SVG 内容');
   if(typeof DOMParser!=='undefined'){
     const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
     check(!doc.querySelector('parsererror')&&doc.querySelectorAll('path').length===d.length,'SVG XML 格式')
   }
   const defs=windowPaths(id),source=windowLoops(id);
   check(d.length>1&&d.length===source.length&&d.length===defs.length,'未导出全部轮廓');
   d.unshift(d.pop());
   unique.add(d.join('/'));counts.push(d.length);
   const rings=d.map(parsePath),edges=[];
   for(const [j,ring] of rings.entries()){
     check(d[j]===defs[j]&&ring.length===source[j].length&&ring.every(([x,y],k)=>x/100===source[j][k][0]&&y/100===source[j][k][1]),'三维与 SVG 轮廓不一致');
     if(j){
       check(inside(ring[0],rings[0]),'孔洞不在外框内');
       for(let h=1;h<j;h++)check(!inside(rings[h][0],ring)&&!inside(ring[0],rings[h]),'孔洞嵌套')
     }
     let area=0;
     for(const [k,a] of ring.entries()){
       const b=ring[(k+1)%ring.length],edge=[a,b];
       area+=a[0]*b[1]-a[1]*b[0];
       for(const other of edges){
         if(other[1]===a||other[0]===b)continue;
         check(!intersects(edge,other),'闭合线存在交叉或重复切线')
       }
       edges.push(edge)
     }
     check(j===0?area>0:area<0,'内外方向或面积无效')
   }
 }
 check(unique.size===patternNames.length,'重复花纹');
 return counts
}
