// Display colours use normalized, gamma-encoded sRGB. OKLab uses D65.
const toDisplay=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
const toLinear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const radians=Math.PI/180;
const fromHex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const hex=v=>'#'+v.map(x=>Math.round(255*x).toString(16).padStart(2,'0')).join('');
export function srgbToOKLCH(rgb){
 const [r,g,b]=rgb.map(toLinear);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 const x=1.9779984951*l-2.428592205*m+.4505937099*s;
 const y=.0259040371*l+.7827717662*m-.808675766*s;
 return [.2104542553*l+.793617785*m-.0040720468*s,Math.hypot(x,y),(Math.atan2(y,x)/radians+360)%360]
}
function channels(L,C,H){
 const a=C*Math.cos(H*radians),b=C*Math.sin(H*radians);
 const l=(L+.3963377774*a+.2158037573*b)**3;
 const m=(L-.1055613458*a-.0638541728*b)**3;
 const s=(L-.0894841775*a-1.291485548*b)**3;
 return [4.0767416621*l-3.3077115913*m+.2309699292*s,
  -1.2684380046*l+2.6097574011*m-.3413193965*s,
  -.0041960863*l-.7034186147*m+1.707614701*s]
}
// Contract chroma along the hue ray. Never clip individual channels.
export function oklchToSrgb(L,C,H){
 if(!(L>=0&&L<=1&&C>=0&&Number.isFinite(C+H)))throw RangeError('非法 OKLCH');
 const inside=a=>a.every(x=>x>=0&&x<=1);
 let v=channels(L,C,H);
 if(!inside(v)){
  let lo=0,hi=C;
  for(let i=0;i<26;i++){
   const c=(lo+hi)/2;
   if(inside(channels(L,c,H)))lo=c;else hi=c
  }
  v=channels(L,lo,H)
 }
 return v.map(x=>+toDisplay(x).toFixed(9))
}
export function luminance(rgb){
 if(typeof rgb==='string')rgb=rgb.startsWith('#')?fromHex(rgb):rgb.match(/[\d.]+(?=%)/g).map(x=>Number(x)/100);
 const [r,g,b]=rgb.map(toLinear);
 return .2126*r+.7152*g+.0722*b
}
export function contrast(a,b){
 const u=luminance(a),v=luminance(b);
 return (Math.max(u,v)+.05)/(Math.min(u,v)+.05)
}
export function hueDistance(a,b){return Math.abs(((a-b+540)%360)-180)}
const themes=[
 ['玄黑朱砂','#0d0e11','#f1eadc','#d5ad6b','#454448',.204,31],
 ['宋瓷米白','#f3efe6','#29211d','#8a622c','#ccc2b3',.157,28],
 ['瑞士蓝图','#101b32','#e1edf9','#e4bf7d','#3c5170',.154,230]
];
function signature(data){
 // Non-cryptographic FNV-1a fingerprint of the canonical UTF-8 style fields.
 let n=2166136261;
 for(const byte of new TextEncoder().encode(JSON.stringify(data)))n=Math.imul(n^byte,16777619);
 return (n>>>0).toString(16).padStart(8,'0')
}
export function tokens(k){
 const {themePreset=0,accentLightness=.64,strokeRatio=.75,curveTension=.65,poissonRadius=48}=k;
 const [theme,bg,ink,gold,grid,c,h]=themes[themePreset];
 const rgb=oklchToSrgb(accentLightness,c,h),lab=srgbToOKLCH(rgb);
 const accent='rgb('+rgb.map(x=>(x*100).toFixed(7)+'%').join(', ')+')';
 const style={themePreset,theme,bg,ink,accent,gold,grid,accentRGB:rgb,accentHex:hex(rgb),
  accentLightness,strokeRatio,curveTension,poissonRadius,horizontal:108*strokeRatio,vertical:108};
 return {...style,lightness:lab[0],chroma:lab[1],hue:lab[2],ratio:contrast(rgb,bg),
  fallbackRatio:contrast(hex(rgb),bg),oklch:{bg:srgbToOKLCH(fromHex(bg)),ink:srgbToOKLCH(fromHex(ink)),
   gold:srgbToOKLCH(fromHex(gold)),grid:srgbToOKLCH(fromHex(grid)),accent:lab},tokenHash:signature(style)}
}
export function poor(k){return {...k,accentLightness:k.themePreset===1 ? .85 : .30}}
export function repair(k){
 const pass=x=>{const t=tokens(x);return t.ratio>=4.5&&t.fallbackRatio>=4.5};
 if(pass(k))return {...k};
 const step=k.themePreset===1?-1:1;
 const test=n=>({...k,accentLightness:n/1000});
 let bad=Math.round((k.accentLightness??.64)*1000),good=step>0?850:300;
 if(!pass(test(good)))throw RangeError('当前范围内无可用明度');
 while(Math.abs(good-bad)>1){
  const mid=Math.floor((bad+good)/2);
  if(pass(test(mid)))good=mid;else bad=mid
 }
 return test(good)
}

// Bridson (2007), k=30 trials. Fixed-density grid, O(1) active-list deletion.
export function poisson(w,h,r,seed=734){
 if(![w,h,r].every(v=>Number.isFinite(v)&&v>0))throw RangeError('采样尺度必须为正数');
 let u=seed>>>0;
 function rand(){u=(Math.imul(u,1664525)+1013904223)>>>0;return u/4294967296}
 const cell=r/Math.SQRT2,cols=Math.ceil(w/cell),rows=Math.ceil(h/cell);
 const grid=new Int32Array(cols*rows).fill(-1),live=[],out=[];
 function insert(x,y){
  if(x<0||x>=w||y<0||y>=h)return false;
  const a=Math.floor(x/cell),b=Math.floor(y/cell);
  for(let j=Math.max(0,b-2);j<=Math.min(rows-1,b+2);j++){
   for(let i=Math.max(0,a-2);i<=Math.min(cols-1,a+2);i++){
    const p=grid[j*cols+i];
    if(p>=0&&(x-out[p][0])**2+(y-out[p][1])**2<r*r)return false
   }
  }
  grid[b*cols+a]=out.length;live.push(out.length);out.push([x,y]);return true
 }
 insert(w*rand(),h*rand());
 while(live.length){
  const n=Math.floor(rand()*live.length),[x,y]=out[live[n]];
  let ok=false;
  for(let j=0;j<30;j++){
   const angle=rand()*Math.PI*2,d=r*Math.sqrt(1+3*rand());
   if(insert(x+d*Math.cos(angle),y+d*Math.sin(angle))){ok=true;break}
  }
  if(!ok){live[n]=live.at(-1);live.pop()}
 }
 return out
}

// Ideal true solar noon. Interpret the reference as height H for the ground
// shadow and as horizontal overhang D for the separate wall shadow.
export function solar(declination,projection=2.4){
 if(!Number.isFinite(declination)||Math.abs(declination)>23.44+1e-9||!Number.isFinite(projection)||projection<0)
  throw RangeError('检查太阳赤纬与基准尺度');
 const latitude=34.8;
 const angle=90-Math.abs(latitude-declination),u=Math.tan(angle*radians);
 return {latitude,declination,projection,angle,shadow:projection/u,wallShadow:projection*u}
}

export function controls({curveTension:q=.65}={}){
 return [[.04,.71],[.27+.15*q,.735],[.63+.23*q,.702-.12*q],[.962,.42-.364*q]]
}
export function cubic(k,t){
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=controls(k),a=1-t;
 function evaluate(p,q,r,s){
  const u=q-p,v=r-q,w=s-r;
  return [a*a*a*p+3*a*a*t*q+3*a*t*t*r+t*t*t*s,
   3*(a*a*u+2*a*t*v+t*t*w),6*(a*(v-u)+t*(w-v))]
 }
 const [x,dx,ddx]=evaluate(x0,x1,x2,x3),[y,dy,ddy]=evaluate(y0,y1,y2,y3);
 const speed=Math.hypot(dx,dy),curvature=(dx*ddy-dy*ddx)/speed**3;
 return {x,y,dx,dy,ddx,ddy,curvature}
}

// 4 drawing units per mm. Filled geometry is separated from measurement marks.
export function svg(k){
 const t=tokens(k),q=n=>Number(n.toFixed(3)),w=t.horizontal,r=t.vertical;
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=controls(k).map(([x,y])=>[q(80+960*x),q(162+355*y)]);
 const top=q(750-w/2),bottom=q(750+w/2);
 const [,b,c,d]=controls(k).map(([x,y])=>[q(735+212*(x-.04)),q(top+110*(y-.71))]);
 const pt=([x,y],dx=0,dy=0)=>q(x+dx)+' '+q(y+dy);
 const lines=[];
 function line(x,y,u,v,color=t.grid,width=1,dash=''){
  lines.push('<line x1="'+q(x)+'" y1="'+q(y)+'" x2="'+q(u)+'" y2="'+q(v)+'" stroke="'+color+
   '" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>')
 }
 function label(x,y,value,color=t.ink,size=18){
  return '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'">'+value+'</text>'
 }
 let grid='';
 for(let i=0;i<=12;i++)grid+='<path d="M'+(80+120*i)+' 135h1v734h-1Z"/>';
 const pts=[[x0,y0],[x1,y1],[x2,y2],[x3,y3]];
 for(let i=1;i<4;i++)line(...pts[i-1],...pts[i],t.gold,1.7,'6 6');
 let marks='';
 pts.forEach(([x,y],i)=>{
  marks+=i===0||i===3?'<rect x="'+(x-7)+'" y="'+(y-7)+'" width="14" height="14" fill="'+t.ink+'"/>':
   '<circle cx="'+x+'" cy="'+y+'" r="6.2" fill="'+t.gold+'"/>';
  marks+=label(x-9,y+(i===3?-19:38),'P'+i,t.gold,16)
 });
 for(let i=0;i<=38;i++){
  const p=cubic(k,i/38),x=80+960*p.x,y=162+355*p.y,dx=p.dx*960,dy=p.dy*355;
  const d=Math.hypot(dx,dy),kap=960*355*(p.dx*p.ddy-p.dy*p.ddx)/d**3;
  const a=118*Math.tanh(340*kap);
  line(x,y,x-dy*a/d,y+dx*a/d,t.accent,1.4)
 }
 line(80,551,1520,551,t.grid,2);line(80,136,1520,136,t.grid,2);line(80,870,1520,870,t.grid,2);
 line(1090,136,1090,870,t.grid,2);
 line(619,top,721,top,t.gold,1.6);line(619,bottom,721,bottom,t.gold,1.6);
 line(670,top,670,bottom,t.ink,2);
 for(const y of [top,bottom])line(664,y+6,676,y-6,t.ink,2);
 for(const x of [1250,1250+r]){
  line(x,792,x,857,t.gold,1.6);line(x-6,850,x+6,838,t.gold,2)
 }
 line(1250,844,1250+r,844,t.gold,2);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="400mm" height="256mm" viewBox="0 0 1600 1024">
<title>飞檐与字骨 · 檐口及笔画比例测绘</title>
<desc>四个控制点共用张力。曲率梳按图纸坐标的曲率压缩显示。笔画以设计单位标注，每单位等于图纸上 0.25 mm。输出为教学设计示意。</desc>
<rect width="1600" height="1024" fill="${t.bg}"/>
<g id="columns" opacity=".38" fill="${t.grid}">${grid}</g>
<g id="contours" fill="${t.ink}">
 <path id="eave" d="M${x0} ${y0} C${x1} ${y1} ${x2} ${y2} ${x3} ${y3} Q${x3-11} ${y3+93} ${x3-89} ${y3+156} C${x2-24} ${y2+67} ${x1} ${y1+54} ${x0} ${y0+53} Z"/>
 <path id="horizontal" fill="${t.accent}" d="M118 ${top} H735 C${pt(b)} ${pt(c)} ${pt(d)} L${pt(d,.48*w,-.43*w)} L${pt(d,.68*w,.62*w)} C${pt(c,0,w)} ${pt(b,0,w)} 735 ${bottom} H118 Z"/>
 <path id="vertical" d="M1218 623 H1345 L1380 650 L1358 661 V789 L1398 816 H1211 L1250 789 V652 Z"/>
</g>
<g id="measure" font-family="system-ui,sans-serif">
${lines.join('\n')}${marks}
${label(80,93,'飞檐与字骨',t.ink,49)}${label(578,89,'M–01　/　檐口曲线与挑钩',t.gold,22)}
${label(1320,88,'01　/　01',t.ink,23)}
${label(80,199,'A　边缘曲线',t.ink,21)}
${label(1140,231,'张力',t.gold,18)}${label(1140,304,t.curveTension.toFixed(3),t.ink,58)}
${label(1140,394,'□　端点　　 ●　控制柄',t.ink,18)}
${label(1140,440,'梳齿沿法线 · 等参数取样',t.ink,18)}
${label(80,617,'B　横画挑钩',t.ink,21)}${label(1130,599,'C　竖画',t.ink,21)}
${label(640,838,'横 '+q(w),t.gold,18)}${label(1410,850,'竖 '+r,t.gold,18)}
${label(80,953,'格物工坊　/　'+t.theme,t.ink,21)}
${label(570,953,'横竖比  '+q(w)+' ÷ '+r+' = '+q(w/r),t.ink,21)}
${label(1234,953,'令牌  '+t.tokenHash,t.gold,20)}
</g></svg>`
}
