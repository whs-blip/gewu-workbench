import * as T from 'three';
const jade='#83e7db',blue='#7ab7ff',gold='#ffc27d',white='#edf8ff';
export function chart(canvas,rows,budget){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d');
 if(!w||!h)return;
 g.save();g.scale(w/820,h/96);
 g.strokeStyle='#34444d';g.lineWidth=.65;
 for(let i=1;i<8;i++){g.beginPath();g.moveTo(0,i*12);g.lineTo(820,i*12);g.stroke()}
 function curve(list,read,color,offset,width){
  g.beginPath();g.lineWidth=1.6;g.strokeStyle=color;
  list.forEach((a,i)=>g.lineTo(offset+i*width/Math.max(1,list.length-1),90-84*read(a)));g.stroke()
 }
 const total=rows.length?Math.max(1e-9,rows.at(-1).slice(1,4).reduce((a,b)=>a+b)):1;
 curve(rows,p=>p[1]/total,gold,0,501);
 curve(rows,p=>p[2]/total,jade,0,501);
 curve(rows,p=>p[3]/total,blue,0,501);
 curve(budget,p=>p[0]/6000,white,530,284);
 curve(budget,p=>p[1]/6000,'#f49370',530,284);
 g.restore()
}
export function survey(canvas){
 const c=canvas.getContext('2d');
 function draw(camera,s,k,m,layers,budget){
  const dpr=Math.min(2,devicePixelRatio),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  const f=Math.max(.68,Math.min(w/1270,h/726));
  c.setTransform(dpr*f,0,0,dpr*f,0,0);c.clearRect(0,0,w/f,h/f);
  const W=w/f,H=h/f,vector=new T.Vector3();
  function project(x,y,z){
    vector.set(x,y,z).project(camera);return [(1+vector.x)*W/2,(1-vector.y)*H/2]
  }
  function line(a,b,color,width=1,dash=false){
    c.setLineDash(dash?[4,6]:[]);c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke();c.setLineDash([])
  }
  function arrow(a,b,color,girth){
    line(a,b,color,girth);
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(const v of [-.49,.49])line(b,[b[0]-8*Math.cos(angle+v),b[1]-8*Math.sin(angle+v)],color,girth)
  }
  function label(x,y,text,color){
    c.font='500 13px sans-serif';const ww=c.measureText(text).width+20;
    x=Math.max(2,Math.min(W-ww-2,x));y=Math.max(15,Math.min(H-15,y));
    c.fillStyle='#06171eeb';c.fillRect(x,y-13,ww,26);c.fillStyle=color;c.fillRect(x,y-13,2,26);
    c.fillText(text,x+10,y+4)
  }
  c.fillStyle='#0414215c';c.fillRect(0,0,W,H);
  const heights=[0,-.5,-.86,-1.31,-3.3,-4.2];
  for(const y of heights){
   const linePoints=[[-6.3,-6.1],[6.3,-6.1],[6.3,6.1],[-6.3,6.1],[-6.3,-6.1]].map(([x,z])=>project(x,y,z));
   for(let j=0;j<4;j++)line(linePoints[j],linePoints[j+1],j===2?'#f6ca9baa':'#93d8e98a',1,j!==2);
  }
  const ratio=s.flowIn?s.flowBed/s.flowIn:0;
  const length=.29+.96*ratio;
  if(layers[0].visible){
   for(let i=0;i<7;i++){
    const x=-5.8+i*.57,z=4.8+i%2;
    arrow(project(x,.35,z),project(x,-length,z),jade,1.3+ratio*2.2);
    if(i%2===0)arrow(project(x-.42,-.48,4.21),project(x+.26,-length+.04,4.21),blue,1.65)
   }
   const a=project(-4.45,.58,4.1);label(a[0]-50,a[1]-14,'入床 '+(s.flowBed*1000).toFixed(2)+' L/s',jade)
  }
  const yc=-1.31+s.bedHeadMm/1000;
  if(layers[2].visible){
   line(project(-6.3,yc,6.14),project(6.3,yc,6.14),jade,2.5);
   for(let i=0;i<=9;i++)line(project(-4.4,-1.31+i*.05,6.15),project(-4.4+(i%3?.09:.19),-1.31+i*.05,6.15),white,1.1);
   const a=project(-4.4,yc,6.15);
   line(a,[a[0]-67,a[1]-73],jade);label(a[0]-145,a[1]-76,'蓄层 '+s.bedHeadMm.toFixed(1)+' / 450 mm',jade)
  }
  if(layers[3].visible){
   for(let i=0;i<3;i++)arrow(project(2,-2.31,3.6*i-5),project(2,-2.31,3.6*i-5+3.18*s.use),blue,2);
   const a=project(2,-2.31,6.28),col=s.use>=.95?gold:blue;
   c.beginPath();c.arc(...a,57,-Math.PI*.5,(s.use*2-.5)*Math.PI);c.strokeStyle=col;c.lineWidth=3;c.stroke();
   line([a[0]+33,a[1]-44],[a[0]+105,a[1]-130],col);
   label(a[0]+75,a[1]-139,(s.use>=.95?'警戒':'暗渠')+'　'+(s.use*100).toFixed(1)+'%　'+(s.q*1000).toFixed(2)+' L/s',col)
  }
  const x=Math.max(14,W-296),y=28;
  c.fillStyle='#081a21eb';c.fillRect(x,y,279,106);c.fillStyle=white;c.font='13px monospace';
  c.fillText('雨丝  '+m.active+' / '+m.capacity+'　散装 '+m.unpooled,x+13,y+23);
  for(let j=0;j<3;j++)line([x+12,y+37+j*18],[x+265,y+37+j*18],'#3a5661');
  for(let j=0;j<2;j++){
   c.beginPath();budget.forEach(([a,b],i)=>c.lineTo(x+12+253*i/Math.max(1,budget.length-1),y+74-(j?b:a)/6000*36));
   c.lineWidth=2;c.strokeStyle=j?gold:jade;c.stroke()
  }
  c.fillStyle='#c3e4ed';c.fillText('缓冲 '+(m.bytes/1024).toFixed(1)+' KiB　释放 '+m.retired,x+13,y+95);
  label(19,39,'X-RAY　/　水量分流　　'+(s.tick/120).toFixed(2)+' s',white)
 }
 return draw
}
