// Street modules use +Z for the shopfront. A single transform maps each lot into the town.
// Static architecture is batched by surface rather than by storey or window.
import * as T from 'three';

import {storefronts,shops,windows} from './shops.js';
export {shops};
const PI=Math.PI, TAU=2*PI, V=T.Vector3;
const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry(), bulb=new T.SphereGeometry(1,14,9);
const shaft=new T.CylinderGeometry(1,1,1,10), disc=new T.CircleGeometry(1,24);
let baked;
export async function preloadStreet(){
  const loader=new T.TextureLoader();
  baked=await Promise.all(shops.map(async(_,id)=>{
    const map=await loader.loadAsync(new URL('../assets/street-'+id+'.webp',import.meta.url).href);
    map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;return map
  }))
}
function random(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
function label(item,id,txt){item.name='Street'+id+txt;item.userData.label=txt;return item}
function sheet(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
function tex(g,color=true,repeat=false){
  const t=new T.CanvasTexture(g.canvas);
  t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  return t
}

// One source height field supplies the grout, concrete stains, normals and gloss breakup.
function masonry(){
  const n=512,d=sheet(n,n),ng=sheet(n,n),rg=sheet(n,n),rng=random(18571);
  const a=d.createImageData(n,n),b=ng.createImageData(n,n),r=rg.createImageData(n,n);
  const h=new Float32Array(n*n);
  for(let freq=4;freq<=n;freq*=2){
    const nodes=Float32Array.from({length:freq*freq},()=>rng()-.5);
    function sample(u,v){return nodes[(v%freq)*freq+(u%freq)]}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x*freq/n,v=y*freq/n,i=Math.floor(u),j=Math.floor(v),p=u-i,q=v-j;
      h[y*n+x]+=((1-q)*((1-p)*sample(i,j)+p*sample(i+1,j))+q*((1-p)*sample(i,j+1)+p*sample(i+1,j+1)))*50/freq**.15;
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const z=x+n*y,i=z*4,grout=(x%48===0&&x<480)||y%24===0;
    const v=196+h[z]-(grout?54:0);
    if(grout)h[z]-=52;
    a.data.set([v,v+2,v+4,255],i);r.data.set([255,228-h[z]*.8,255,255],i)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const z=y*n+x;
    b.data.set([128+h[y*n+((x-1)&511)]-h[y*n+((x+1)&511)],
      128+h[((y+1)&511)*n+x]-h[((y-1)&511)*n+x],246,255],z*4)
  }
  d.putImageData(a,0,0);ng.putImageData(b,0,0);rg.putImageData(r,0,0);
  return new T.MeshStandardMaterial({map:tex(d,true,true),normalMap:tex(ng,false,true),
    normalScale:new T.Vector2(.7,.7),roughnessMap:tex(rg,false,true),vertexColors:true,roughness:.85})
}

export function atlas(id){
  const {name,mark,english,tint}=storefronts[id],g=sheet(1024,1024),rnd=random(1994+id*213);
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const ellipse=(x,y,w,h,c)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill()};
  const txt=(s,x,y,size,c,font='"Noto Serif CJK SC","Songti SC",serif')=>{
    g.font='bold '+size+'px '+font;g.fillStyle=c;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y)
  };
  function lamp(x,y,r,c){
    const l=g.createRadialGradient(x,y,0,x,y,r);
    l.addColorStop(0,c);l.addColorStop(.35,c+'65');l.addColorStop(1,c+'00');rect(x-r,y-r,r*2,r*2,l)
  }
  rect(0,0,1024,1024,'#040d16');
  g.save();g.beginPath();g.rect(0,0,1024,500);g.clip();
  const grad=g.createLinearGradient(0,0,0,500);
  grad.addColorStop(0,'#170f0a');grad.addColorStop(.3,tint);grad.addColorStop(.72,tint+'b7');grad.addColorStop(1,'#171510');
  rect(0,0,1024,500,grad);
  for(let i=0;i<7;i++)rect(i*156,0,5,500,'#0a152188');
  for(let c=0;c<3;c++){
    const cx=170+c*340;
    lamp(cx,130,255,'#fff4cd');
    rect(cx-150,90,300,310,'#151b2580');
    for(let row=0;row<4;row++){
      for(let x=cx-140;x<cx+126;){
        const w=8+rnd()*19,h=(id===4?.9:rnd())*34+19,y=158+row*67;
        rect(x,y-h,w,h,['#8d4336','#ecb878','#324648','#15394b','#f4e6bc',tint][Math.floor(rnd()*6)]);
        rect(x+2,y-h+4,w-4,rnd()*9,'#faf0d2bb');
        if(id===1)rect(x+w*.23,y-h-6,w*.55,7,'#343124');
        x+=w+2
      }
      rect(cx-150,158+row*67,300,9,'#191821');
      rect(cx-150,156+row*67,300,3,'#dccda1')
    }
    if(id===0){
      // Slatted kitchen window, a copper stockpot and two stacks of porcelain bowls.
      rect(cx-150,93,300,270,'#5b2311');
      for(let i=0;i<19;i++)rect(cx-146+i*16,97,8,259,'#8a4621');
      lamp(cx,182,146,'#ffa343');
      for(const d of [-104,104])for(let i=0;i<6;i++){
        ellipse(cx+d,340-i*11,37,13,'#dcc096');ellipse(cx+d,334-i*11,39,7,'#732f24')
      }
      rect(cx-48,254,96,101,'#673a25');rect(cx-43,254,11,101,'#9c6639');rect(cx+11,254,3,101,'#ce9757');
      ellipse(cx,353,48,6,'#302327');ellipse(cx,249,51,9,'#9a765d');ellipse(cx,249,44,6,'#3b2015');
      for(let i=0;i<26;i++)ellipse(cx+7*Math.sin(i*.48),234-i*5,7+i*.75,10,'#fff9cb17');
      for(let i=-2;i<=2;i++){
        const x=cx+i*52-22;
        rect(x,106,45,79,'#611b16');
        txt(['手','工','鲜','汤','面'][i+2],x+22,145,34,'#f2bc79')
      }
    }
    if(id===3){
      rect(cx-152,107,304,277,'#415460');rect(cx-149,111,298,269,'#c0d3d4');
      rect(cx-142,115,286,33,'#425665');rect(cx-120,123,80,16,'#182736');rect(cx+73,124,44,9,'#ffac3b');
      ellipse(cx,258,105,105,'#283e4a');ellipse(cx,258,100,100,'#77929e');
      ellipse(cx,258,91,91,'#f7ffff');ellipse(cx,258,80,80,'#082836');
      ellipse(cx-33,227,17,24,'#76bccc');ellipse(cx+8,302,56,32,'#70989b55');
      if(c===1){rect(cx-153,8,306,430,'#112630');lamp(cx,258,175,'#337693')}
    }
    if(id===2){
      for(let row=0;row<2;row++){
        const y=99+row*136;rect(cx-138,y,276,131,'#30212a');
        for(let i=0;i<3;i++){
          let x=cx-125+i*85;rect(x,y+9,78,112,'#fff0cc');
          rect(x+5,y+14,68,80,i===row?'#20414e':'#af6453');ellipse(x+40,y+39,16,17,'#39272a');
          ellipse(x+40,y+81,28,24,'#151921');
        }
      }
    }
    if(id===5){
      rect(cx-148,108,296,245,'#232935');
      for(let i=0;i<4;i++){
        let x=cx-90+i*52;
        rect(x,167,8,76+rnd()*76,'#c4ccda');ellipse(x+4,160,15,16,'#dfd8ae');ellipse(x+4,153,9,13,'#232935')
      }
    }
    rect(cx-155,365,310,120,'#1a2225');rect(cx-160,362,320,9,'#d7c2a3');
    for(let i=0;i<30;i++)rect(cx-147+i*10,385,5,100,'#553534');
    rect(cx-3,0,6,48,'#020510');ellipse(cx,48,55,19,'#27211d');
    ellipse(cx,56,58,6,'#fffbd6');lamp(cx,61,136,'#ffe7ad')
  }
  const fade=g.createRadialGradient(512,235,20,512,235,555);
  fade.addColorStop(0,'#0b192529');fade.addColorStop(.48,'#0b192544');fade.addColorStop(1,'#08121ad9');
  rect(0,0,1024,500,fade);
  for(let i=0;i<14;i++){
    g.fillStyle=i%2?'#6395ab20':'#d7eded14';
    g.save();g.transform(1,0,-.61,1,0,0);
    g.fillRect(rnd()*1320,0,3+rnd()*47,500);g.restore()
  }
  for(let i=0;i<570;i++){
    const x=rnd()*1024,y=rnd()*500;
    rect(x,y,1+2*rnd(),1+Math.pow(rnd(),5)*50,'#e5f9ff4d')
  }
  g.restore();
  const signBg=['#401e16','#102d31','#321729','#103747','#261c17','#172936'][id];
  rect(0,512,1024,164,signBg);rect(12,523,1000,3,tint);rect(12,662,1000,2,tint);
  g.shadowBlur=18;g.shadowColor=tint;
  [...name].forEach((c,i)=>txt(c,512+(i-(name.length-1)/2)*153,592,101,id===3?'#edffff':tint));
  for(const x of [97,927]){
    ellipse(x,592,38,38,tint);ellipse(x,592,34,34,signBg);
    txt(x===97?'巷':String(id+1).padStart(2,'0'),x,592,42,tint)
  }
  rect(0,690,132,334,signBg);
  g.strokeStyle=tint;g.lineWidth=4;g.strokeRect(8,699,116,316);
  [...mark].forEach((s,i)=>txt(s,66,793+i*121,90,tint));
  g.shadowBlur=0;
  // Apartments have curtains, mullions and a few plants on their ledges.
  for(let j=0;j<2;j++){
    const x=150+340*j,y=692;
    const l=g.createLinearGradient(0,690,0,974);
    l.addColorStop(0,'#18262d');l.addColorStop(.3,j?'#407282':'#b97742');l.addColorStop(1,'#252431');
    rect(x,y,320,260,l);lamp(x+160,y+88,148,j?'#688fa6':'#ffe8b9');
    for(let k=0;k<2;k++)for(let n=0;n<7;n++){
      rect(x+(k?320-n*9:n*9),y+5,8,238, n%2?'#17142199':'#b09b8466')
    }
    rect(x+94,y,4,260,'#161e21');rect(x+223,y,5,260,'#161e21');rect(x,y+57,320,6,'#161e21');
    rect(x,y+236,320,24,'#0a1216');
    const pot=x+(id%2?78:195);
    if(j===0){
      rect(pot,y+202,35,39,'#121921');
      for(let n=0;n<13;n++)ellipse(pot+16+(rnd()-.5)*54,y+204-rnd()*38,5,13,'#172021');
    }else for(let n=0;n<13;n++)rect(x+4,y+9+n*11,310,5,'#131921ab');
    rect(x,y,320,260,j?'#0206085e':'#0309073c')
  }
  // Two less luminous flats use a separate UV area. The map passes through both
  // Three material backends without relying on vertex colour in the emissive term.
  for(let i=0;i<2;i++){
    g.drawImage(g.canvas,490,692,320,260,825,692+132*i,196,128);
    rect(825,692+132*i,196,128,i?'#0710199c':'#030a10d6')
  }
  rect(840,961,181,60,'#07111ee0');
  rect(150,963,678,55,signBg);txt(english,490,991,35,tint,'monospace');
  for(let i=0;i<16000;i++)rect(rnd()*1024,rnd()*1024,rnd()*4,rnd()*3,'#100e1320');
  return tex(g)
}

function drumGlass(){
  const g=sheet(512,512),rng=random(812);
  const l=g.createRadialGradient(284,182,22,256,256,257);
  l.addColorStop(0,'#0a1a28');l.addColorStop(.59,'#193a54');l.addColorStop(.91,'#407081');l.addColorStop(1,'#102a39');
  g.fillStyle=l;g.fillRect(0,0,512,512);
  // Perforated inner rim and the watery arc of a single load.
  for(let k=0;k<3;k++)for(let i=0;i<96;i++){
    const a=i*TAU/96+k*.04,r=244-k*12;
    g.fillStyle='#07131c';g.beginPath();g.arc(256+Math.cos(a)*r,256+Math.sin(a)*r,3.6,0,TAU);g.fill()
  }
  for(let k=0;k<80;k++){
    const a=rng()*3.72-.29;
    g.strokeStyle=['#9bc9d1a6','#1b5975d4','#80bfbcbe','#dc8e5cbe','#d8e5ddc8'][k%5];g.lineCap='round';
    g.lineWidth=1+Math.pow(rng(),3)*19;g.beginPath();g.arc(256,256,131+71*rng(),a-.13,a+.14);g.stroke()
  }
  for(let i=0;i<1300;i++){
    const a=rng()*TAU,r=244*Math.sqrt(rng());
    g.strokeStyle=i%3?'#96c6c688':'#1c415878';g.lineWidth=.96;g.beginPath();
    g.arc(256+Math.cos(a)*r,256+Math.sin(a)*r,rng()**3*4.9+.2,0,TAU);g.stroke()
  }
  return tex(g)
}

function aura(){
  const g=sheet(256,256),l=g.createRadialGradient(128,128,0,128,128,128);
  l.addColorStop(0,'#ffffff');l.addColorStop(.28,'#ffffff75');l.addColorStop(.7,'#ffffff14');l.addColorStop(1,'#ffffff00');
  g.fillStyle=l;g.fillRect(0,0,256,256);
  return tex(g)
}

// Indexed buffers avoid duplicate object and material work for balusters and cladding.
class Batch {
  constructor(){this.p=[];this.n=[];this.uv=[];this.col=[];this.idx=[]}
  put(geo,x,y,z,w,h,d,color,rot,uv){
    const q=rot?.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0])));
    const c=color?.isColor?color:new T.Color(color);
    const pos=geo.attributes.position,nor=geo.attributes.normal,tc=geo.attributes.uv;
    const p=new V(),n=new V(),start=this.p.length/3;
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);n.fromBufferAttribute(nor,i);
      p.set(p.x*w,p.y*h,p.z*d).applyQuaternion(q);
      n.set(n.x/w,n.y/h,n.z/d).normalize().applyQuaternion(q);
      this.p.push(p.x+x,p.y+y,p.z+z);this.n.push(n.x,n.y,n.z);
      if(uv){
        this.uv.push((uv[0]+tc.getX(i)*uv[2])/1024,1-(uv[1]+(1-tc.getY(i))*uv[3])/1024)
      }else{
        this.uv.push(((Math.abs(n.x)>.7?p.z+z:p.x+x)+11)/3,((Math.abs(n.y)>.7?p.z+z:p.y+y)+2)/3)
      }
      this.col.push(c.r,c.g,c.b)
    }
    const list=geo.index?.array;for(let j=0;j<(list?.length||pos.count);j++)this.idx.push(start+(list?list[j]:j))
  }
  box(...args){this.put(cube,...args)}
  line(a,b,r,color){
    const from=new V(...a),to=new V(...b),p=from.clone().lerp(to,.5),dir=to.sub(from),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.normalize());
    this.put(shaft,p.x,p.y,p.z,r,len,r,color,q)
  }
  panel(x,y,z,w,h,uv,angle=0,scale=1){
    this.put(plane,x,y,z,w,h,1,new T.Color(scale,scale,scale),[0,angle,0],uv)
  }
  finish(){
    const geo=new T.BufferGeometry();
    for(const [a,values] of [['position',this.p],['normal',this.n],['uv',this.uv],['color',this.col]])
      geo.setAttribute(a,new T.Float32BufferAttribute(values,a==='uv'?2:3));
    geo.setIndex(this.idx);return geo
  }
}

function apartment(b,lights,x,y,z,ang,shade,balcony,ac){
  const sn=Math.sin(ang),cs=Math.cos(ang),rot=[0,ang,0];
  function part(xx,yy,zz,w,h,d,c){
    b.box(x+xx*cs+sn*zz,y+yy,z-xx*sn+cs*zz,w,h,d,c,rot)
  }
  const frame='#263534';
  part(0,0,0,2.52,1.91,.12,'#3c3e40');
  part(0,.99,.06,2.72,.11,.32,'#c9bfa3');
  part(0,-.96,.06,2.69,.09,.27,'#897e70');
  const area=shade<.065?[850,965,158,49]:shade<.26?[828,695+(shade>.11?132:0),190,122]:[152+(shade>.6?0:340),695,316,252];
  lights.panel(x+.07*sn,y,z+.07*cs,2.37,1.78,area,ang,shade);
  for(const dx of [-.38,.38])part(dx,0,.096,.043,1.8,.045,frame);
  if(balcony){
    part(0,-1.26,.42,3.34,.21,1.2,'#aca198');
    for(let i=-6;i<=6;i++)part(i*.26,-.73,.98,.038,.91,.04,frame);
    for(const yy of [-.27,-.84])part(0,yy,.98,3.21,.047,.05,frame);
    for(const xx of [-1.58,1.58])part(xx,-.27,.49,.05,.047,.98,frame);
    for(let i=-1;i<2;i++)part(-.79+i*.33,-.94,.68,.28,.41,.36,i===0?'#5e6c50':'#994e34');
  }else if(ac){
    part(.71,-.81,.31,.94,.62,.55,'#beb39c');
    part(.54,-.79,.59,.52,.52,.038,'#434d50');
    for(let i=-3;i<=3;i++)part(.54,-.79+i*.071,.62,.46,.021,.022,'#929594');
    for(let i=-2;i<3;i++)part(1,-.78+i*.07,.596,.18,.025,.01,'#615546');
  }
}

// Street-level traces of the last shift. Everything is inside the first metre of
// the sidewalk. Attach these to the building batch so the props cost no extra draws.
function nightShift(b,glass,id){
  const brass='#b8a779',smoke='#253539',ink='#101921',oak='#99643e',pale='#ebd19a';
  const randomize=random(615+39*id),flat=[-PI/2,0,0];
  const potWall=new T.CylinderGeometry(1,.7,1,11),leaf=new T.OctahedronGeometry(1);
  const box=(...v)=>b.box(...v),line=(...v)=>b.line(...v);
  function pot(x,z,r,height){
    const clay=['#ad5c3b','#577c78','#c57f56'][id%3],y=.108+height*.5;
    b.put(disc,x,.111,z,r*1.16,r*1.07,1,ink,flat);
    b.put(potWall,x,y,z,r,height,r,clay);
    b.put(shaft,x,y+height*.42,z,r*1.07,height*.15,r*1.07,clay);
    b.put(shaft,x,y+height*.51,z,r*.91,height*.06,r*.91,'#302621');
    const plant=['#669051','#75b367','#779933','#326347'];
    for(let n=0;n<18;n++){
      const a=n*2.399,s=randomize(),spread=.89*r*s;
      const q=new T.Quaternion().setFromEuler(new T.Euler(s*1.32,a,0,'YXZ'));
      const l=(.84+randomize()*.68)*r;
      b.put(leaf,x+Math.sin(a)*spread,y+height*.5+l*Math.cos(s*1.32)*.79,z+Math.cos(a)*spread,
        .33*r,l,.086*r,plant[n%4],q)
    }
  }
  function crate(x,z,y){
    box(x,y+.029,z,.67,.056,.52,oak);
    for(const k of [-1,1]){
      for(const h of [-1,1])box(x+.31*k,y+.2,z+.23*h,.053,.4,.053,brass);
      for(let i=0;i<3;i++){
        box(x,y+.106+i*.115,z+k*.27,.68,.083,.037,oak);
        box(x+k*.35,y+.106+i*.115,z,.032,.086,.52,i===1?'#8e5b36':'#c7895a')
      }
    }
    for(let k=-1;k<=1;k++)for(let j=0;j<2;j++){
      const p=x+k*.174,d=z-.11+j*.22;
      b.put(shaft,p,y+.195,d,.068,.362,.068,'#2e5950');
      b.put(shaft,p,y+.415,d,.029,.148,.029,'#668470');
      b.put(shaft,p,y+.49,d,.033,.03,.033,pale)
    }
  }
  function bench(x){
    for(let k of [-1,1]){
      box(x+k*.73,.329,.63,.086,.45,.42,smoke);
      box(x+k*.73,.153,.63,.15,.084,.52,ink)
    }
    for(let i=0;i<4;i++)box(x,.558,.419+i*.14,1.91,.072,.126,i%2?oak:'#b27c50');
    box(x,.113,.63,1.68,.01,.45,ink)
  }
  function bicycle(x,z,paint){
    const wheel=new T.TorusGeometry(.327,.026,5,22);
    // Model the rim separately so reflective metal catches light as the camera moves.
    const rim=new T.TorusGeometry(.299,.009,4,22);
    for(let k of [-1,1]){
      const hub=x+.579*k;
      b.put(wheel,hub,.458,z,1,1,1,ink);b.put(rim,hub,.458,z,1,1,1,brass);
      b.put(shaft,hub,.458,z,.034,.145,.034,brass,[PI/2,0,0]);
      for(let i=0;i<9;i++){
        const q=new T.Quaternion().setFromAxisAngle(new V(0,0,1),i*PI/9);
        box(hub,.458,z,.601,.0055,.004,'#a4aaa2',q);
      }
    }
    const pts=[[-.579,.458],[-.208,.95],[.3,.975],[.579,.458],[-.052,.425],[-.255,1.092],[.257,1.212]];
    for(const [u,v] of [[0,1],[0,4],[1,2],[3,6],[4,5],[4,2]])
      line([x+pts[u][0],pts[u][1],z],[x+pts[v][0],pts[v][1],z],.021,paint);
    line([x+.25,1.208,z-.234],[x+.25,1.208,z+.234],.02,brass);
    line([x-.048,.425,z],[x-.179,.105,z+.205],.012,brass);
    b.put(shaft,x-.048,.425,z+.029,.102,.04,.102,smoke,[PI/2,0,0]);
    box(x-.268,1.11,z,.247,.06,.146,'#603225');
    for(let i=0;i<3;i++)box(x+.562,.943+i*.073,z,.347,.041,.347,oak);
    for(let i of [-1,1])box(x+.562+i*.149,1.007,z,.029,.209,.365,brass)
  }
  function easel(x,z){
    for(const k of [-1,1]){
      for(let side of [-1,1])box(x+.268*side,.702,z+.131*k,.048,1.207,.055,oak,[k*-.212,0,0]);
      box(x,.731,z+k*.128,.497,.918,.035,'#624332',[-k*.212,0,0])
    }
    for(let i of [-1,1])box(x,.74+i*.406,z+.17-i*.089,.51,.036,.045,brass);
    glass.put(plane,x,.746,z+.153,.423,.737,1,new T.Color(.18,.18,.18),[-.212,0,0],[2,692,128,330])
  }
  if(id===0){crate(-2.04,.61,.11);crate(-1.23,.61,.11);pot(-2.78,.47,.205,.34);easel(2.41,.65)}
  if(id===1){bench(1.27);pot(2.63,.58,.276,.42);pot(-2.57,.59,.207,.33);pot(-2.07,.54,.17,.23)}
  if(id===2){bicycle(1.77,.69,'#eaad55');pot(-2.53,.56,.246,.39)}
  if(id===3){bicycle(-1.97,.69,'#eb6543');pot(2.65,.48,.238,.353);pot(2.05,.54,.17,.24);bench(.85)}
  if(id===4){bench(-1.8);easel(1.65,.57);pot(2.43,.56,.229,.37)}
  if(id===5){bicycle(1.77,.62,'#7cd6c4');crate(-2.4,.64,.11);crate(-1.61,.64,.11)}
}

function frame(root,id,material,auraMap){
  const {name,tint,paint,levels}=storefronts[id],base=label(new T.Group(),id,name);
  const [wx,wy,wz]=windows[id],side=Math.sign(wx);
  base.position.set(wx+side*.06,0,wz);base.rotation.y=-side*PI/2;root.add(base);
  const rnd=random(7028+id*136),H=4.9+levels*3.12, b=new Batch(),glass=new Batch(),fire=new Batch(),mist=new Batch();
  const trim='#6f756e',ink='#172630',bronze='#a38a6d',ivory='#d9ccb3';
  const wall=['#bc9580','#b4c4b2','#958077','#b7c6c1','#c6a988','#87948d'][id];
  const box=(...args)=>b.box(...args),line=(...args)=>b.line(...args);
  const haze=(x,y,z,w,h,angle=0,amount=1)=>mist.panel(x,y,z,w,h,[0,0,1024,1024],angle,amount);
  function add(geo,m,txt,g=base){
    const a=label(new T.Mesh(geo,m),id,name+' · '+txt);g.add(a);return a
  }
  box(0,2.48,-5.55,11.95,4.96,10.92,wall);
  box(0,2.52,-.08,11.94,4.84,.14,paint);
  box(0,4.9,-5.43,11.98,.27,11.12,ivory);
  box(0,.24,-.03,11.94,.48,.31,trim);
  for(const x of [-5.67,-3.01,3.01,5.67]){
    box(x,2.42,.03,.32,4.84,.19,ivory);box(x,.42,.04,.45,.84,.22,trim);
    box(x,4.6,.04,.49,.28,.29,bronze)
  }
  // Shop sign, window and entrance.
  box(0,4.31,.105,5.77,.94,.28,ink);
  glass.panel(0,4.31,.249,5.68,.87,[3,514,1018,158]);
  haze(0,4.31,.267,8.92,2.23,0,.59);
  box(0,2.35,.004,5.72,2.94,.091,ink);
  glass.panel(0,wy,.06,5.52,2.7,[3,3,1018,494]);
  for(const x of [-2.72,-1.35,1.35,2.72])box(x,2.35,.099,.066,2.75,.076,ink);
  for(const y of [.94,3.75])box(0,y,.103,5.6,.09,.11,bronze);
  box(0,.78,.08,5.67,.15,.35,ivory);box(0,.59,.045,5.5,.23,.13,ink);
  glass.panel(0,.59,.117,3.03,.2,[152,966,674,46]);
  for(const x of [-4.34,4.34]){
    box(x,1.94,.005,2.18,3.72,.07,ink);
    glass.panel(x,2.14,.048,2.06,2.83,[x<0?5:667,8,342,480],0,.29);
    for(const dx of [-1.01,0,1.01])box(x+dx,1.89,.083,.072,3.6,.08,bronze);
    for(const y of [.65,2.81,3.59])box(x,y,.085,2.09,.086,.08,bronze);
    for(const dy of [1.15,1.85])line([x-.15,dy,.184],[x-.15,dy,.04],.029,ivory);
    line([x-.15,1.15,.184],[x-.15,1.85,.184],.032,ivory);
    box(x,.088,.27,2.3,.16,.9,trim);
    // Canvas awnings cast a dark silhouette around the central window.
    const count=11;
    for(let i=0;i<count;i++){
      let col=(i%2||id===3)?paint:'#d4b79c';
      box(x-1.11+i*.222,3.71,.56,.223,.055,1.39,col,[.32,0,0]);
      box(x-1.11+i*.222,3.37,1.22,.223,.26,.041,col)
    }
    for(const dx of [-1.12,1.12])line([x+dx,2.96,.08],[x+dx,3.47,1.16],.025,ink);
    // Hanging lantern with wire hoops.
    const lx=x+Math.sign(x)*.66;
    line([lx,3.6,.88],[lx,2.98,.88],.012,ink);
    fire.put(bulb,lx,2.86,.88,.186,.263,.186,tint);
    haze(lx,2.86,1.095,2.34,2.48,0,.87);
    haze(lx+Math.sign(lx)*.193,2.86,.88,1.8,1.96,Math.sign(lx)*PI/2,.87);
    for(const dy of [-.226,-.1,.1,.226]){
      const r=.19*Math.sqrt(1-(dy/.27)**2);
      b.put(shaft,lx,2.86+dy,.88,r,.018,r,ink)
    }
    line([lx,2.61,.88],[lx,2.42,.88],.015,bronze);
  }
  // Blade sign, visible to the cyclist from either direction.
  const bx=side*5.24;
  for(const y of [3.94,6.53])box(bx,y,.65,.127,.113,2.26,ink);
  box(bx,5.235,1.14,.24,2.49,1.076,ink);
  for(const a of [-1,1]){
    glass.panel(bx+a*.124,5.235,1.14,1,2.39,[2,692,128,330],a*PI/2);
    haze(bx+a*.175,5.235,1.14,3.68,5.68,a*PI/2,.87)
  }
  for(let j=0;j<5;j++){
    const y=1.04+.63*j;
    box(0,y,-10.98,11.87,.12,.16,trim)
  }
  for(const lr of [-1,1]){
    const x=lr*5.975;
    for(let i=0;i<3;i++){
      const z=-1.87-i*3.61;
      apartment(b,glass,x,2.48,z,lr*PI/2,rnd()*.36,false,false);
      box(x,2.34,z-1.57,.22,4.68,.24,trim)
    }
  }
  for(let j=0;j<levels;j++){
    const y=5+j*3.12;
    box(0,y+1.54,-5.87,11.62,3.12,10.08,wall);
    box(0,y,-5.84,11.79,.19,10.29,trim);
    for(let col=-1;col<=1;col++){
      const light=()=>rnd()<.32?.47+rnd()*.44:.024+rnd()*.122;
      const terrace=((id+j+col+1)%3)===0;
      apartment(b,glass,col*3.73,y+1.52,-.829,0,light(),terrace,true);
      for(let lr of [-1,1])apartment(b,glass,lr*5.81,y+1.52,-5.86+col*3.24,lr*PI/2,light(),false,rnd()<.36);
      apartment(b,glass,col*3.65,y+1.52,-10.91,PI,light(),false,false)
    }
  }
  for(const x of [-5.53,5.53]){
    line([x,4.98,-.754],[x,H+.2,-.754],.066,bronze);
    line([x,.08,.15],[x,4.81,.15],.054,ink);
    for(let i=1;i<6;i++)box(x,i*.81,.15,.14,.043,.15,bronze)
  }
  // Gently drooping insulated cables, held by two brackets.
  for(const layer of [0,1]){
    const point=u=>[(u-.5)*11.48,5.73+layer*.11-.74*Math.sin(u*PI)+u*.16,.126+layer*.066];
    for(let i=0;i<12;i++)line(point(i/12),point((i+1)/12),.014,ink)
  }
  for(let sx of [-5.72,5.72])line([sx,5.81,-.83],[sx,5.81,.25],.035,ink);
  box(0,H+.14,-5.83,11.99,.34,10.69,wall);
  box(0,H+.32,-5.83,11.93,.055,10.65,ink);
  if(id%2===0){
    // Close the two sloped gables with diagonal boards.
    for(let i=-17;i<=17;i++){
      const h=1.6-Math.abs(i)*.09;
      box(0,H+.375+h*.5,-5.84+i*.305,11.78,h,.304,wall)
    }
    for(const lr of [-1,1]){
      box(0,H+1.16,-5.84+lr*2.67,11.97,.18,5.7,id===0?'#704235':'#35434a',[lr*.293,0,0]);
      for(let i=-17;i<=17;i++)line([i*.336,H+2.075,-5.84],[i*.336,H+.447,-5.84+lr*5.39],.067,trim);
    }
    line([-5.96,H+2.13,-5.84],[5.96,H+2.13,-5.84],.155,ink)
  }else{
    for(const lr of [-1,1]){
      box(lr*5.74,H+.58,-5.86,.15,.59,10.49,trim);box(0,H+.58,-5.83+lr*5.1,11.61,.59,.18,wall)
    }
    for(const dx of [-1,1])for(const dz of [-1,1])box(-2.21+dx*.68,H+.79,-6.19+dz*.68,.12,1,.12,ink);
    b.put(shaft,-2.21,H+2.1,-6.19,1.16,1.97,1.16,'#8b8474');
    for(let i=0;i<5;i++)b.put(shaft,-2.21,H+1.19+i*.44,-6.19,1.19,.053,1.19,trim);
    b.put(shaft,-2.21,H+3.15,-6.19,.5,.16,.5,ink);
    for(let j=0;j<3;j++){
      box(2.22,H+.88,-3.8-j*1.86,2.7,.98,1.43,trim);
      for(let k=-4;k<=4;k++)box(2.22,H+1.38,-3.8-j*1.86+k*.127,2.43,.04,.064,ink)
    }
  }
  line([4,H+.32,-7.5],[4,H+4.11,-7.5],.042,trim);
  for(let j=0;j<3;j++)line([2.91+j*.24,H+3.45+j*.26,-7.5],[5.09-j*.24,H+3.45+j*.26,-7.5],.024,trim);
  nightShift(b,glass,id);
  const mat=material.clone(), wallMesh=add(b.finish(),mat,'建筑');
  wallMesh.receiveShadow=true;
  const map=baked?.[id]??atlas(id);
  const lightMat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:'#ffffff',roughness:.38,metalness:.14,vertexColors:true});
  add(glass.finish(),lightMat,'玻璃与招牌');
  const bulbMat=new T.MeshStandardMaterial({color:tint,emissive:tint,roughness:.65});
  add(fire.finish(),bulbMat,'檐灯');
  const haloMat=new T.MeshBasicMaterial({map:auraMap,vertexColors:true,color:tint,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  add(mist.finish(),haloMat,'灯箱光晕');
  const curtain=new Batch();
  curtain.box(0,-.5,0,5.64,1,.026,'#475058');
  for(let k=0;k<34;k++)curtain.box(0,-(k+.5)/34,.017,5.64,.004,.015,ink);
  curtain.box(0,-.994,.013,5.72,.02,.075,'#a98253');
  const blind=add(curtain.finish(),material.clone(),'可卷帘');
  blind.position.set(0,3.79,.173);
  let drum,white,inner,water;
  if(id===3){
    const drumGeom=new Batch();
    drumGeom.put(disc,0,0,0,1.27,1.27,1,ink);
    for(const r of [1.25,1.12,.97,.88])drumGeom.put(new T.TorusGeometry(r,.033,6,72),0,0,.024,1,1,1,ivory);
    add(drumGeom.finish(),new T.MeshStandardMaterial({vertexColors:true,metalness:.53,roughness:.23}),'滚筒机壳').position.set(0,wy,.14);
    const neon=new Batch();
    neon.put(new T.TorusGeometry(1.065,.058,8,96),0,0,0,1,1,1,0xffffff);
    for(let i=0;i<3;i++)neon.put(new T.TorusGeometry(.822,.026,6,24,1.13),0,0,0,1,1,1,0xffffff,[0,0,i*TAU/3]);
    white=new T.MeshStandardMaterial({color:'#65aebb',emissive:'#e4ffff',roughness:.18});
    drum=add(neon.finish(),white,'白环滚筒');drum.position.set(0,wy,.197);
    const printed=drumGlass();
    water=new T.MeshStandardMaterial({map:printed,emissiveMap:printed,emissive:0xcdeaff,metalness:.32,roughness:.15});
    inner=add(new T.CircleGeometry(.856,64),water,'转筒与水迹');
    inner.position.set(0,wy,.159);
    blind.position.z=.299
  }
  return (t,v)=>{
    v=T.MathUtils.clamp(v,0,1);
    const lit=1-v;
    blind.scale.y=Math.max(.001,v*2.91);blind.visible=v>.001;
    lightMat.emissiveIntensity=lit*1.26;
    lightMat.color.setScalar(.036+lit*.57);
    bulbMat.emissiveIntensity=lit*2.21;
    bulbMat.color.set(tint).multiplyScalar(.02+lit*.94);
    haloMat.opacity=.115*lit;
    if(drum){
      drum.rotation.z=t*1.09;
      inner.rotation.z=t*1.09;
      water.emissiveIntensity=.84*lit;
      white.emissiveIntensity=(3.65+Math.sin(t*2.32)*1.33)*lit
    }
  }
}

export function buildStreet(root){
  const blocks=label(new T.Group(),'All','沿江六铺');root.add(blocks);
  const material=masonry(),auraMap=aura(),shopsUpdate=shops.map((_,i)=>frame(blocks,i,material,auraMap));
  const flagpole=new Batch();
  flagpole.line([8.2,11.16,-3.1],[8.2,16.7,-3.1],.052,'#abada2');
  flagpole.put(bulb,8.2,16.78,-3.1,.105,.105,.105,'#d99c55');
  blocks.add(label(new T.Mesh(flagpole.finish(),material),'Wind','风向杆'));
  const cloth=new T.PlaneGeometry(1,1,20,5),attr=cloth.attributes.position;
  const flag=label(new T.Mesh(cloth,new T.MeshStandardMaterial({color:'#cb3524',emissive:'#68240d',side:T.DoubleSide})),'Wind','风向旗');
  flag.position.set(8.2,16.44,-3.1);flag.frustumCulled=false;blocks.add(flag);
  function update(t,closed,wind){
    for(let id=0;id<shops.length;id++)shopsUpdate[id](t,closed[id]);
    for(let j=0;j<=5;j++)for(let i=0;i<=20;i++){
      const u=i/20,v=j/5,s=Math.abs(wind);
      const wave=(Math.sin(11*u-6*t+.73*v)+Math.cos(20*u-9*t+v)*.33)*u;
      attr.setXYZ(j*21+i,3*u*wind,-(1-.21*u)*v-.74*u*(1-s)+wave*.14,1.68*u*(1-s)+wave*.24)
    }
    attr.needsUpdate=true;cloth.computeVertexNormals()
  }
  update(0,[0,0,0,0,0,0],.4);return {update}
}
