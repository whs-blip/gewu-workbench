import * as T from 'three';
import {forecast,runSpeed} from './mechanics.js';
import {GUARDS,MIRRORS,BRIDGE} from './layout.js';
import {gearXs,gearY,gearZ,teeth} from './court.js';
const V=(...p)=>new T.Vector3(...p),{PI,cos,sin,max,min}=Math;
const amber=[1,.618,.19],lime=[.17,1,.66],alert=[1,.15,.035],chalk=[1,.89,.66];
function cables(parent){
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(16384*3),3),c=p.clone();
 g.setAttribute('position',p);g.setAttribute('color',c);
 const mesh=new T.LineSegments(g,new T.LineBasicMaterial({fog:false,vertexColors:true,transparent:true,
   opacity:.91,depthTest:false,depthWrite:false,toneMapped:false}));
 mesh.frustumCulled=false;mesh.renderOrder=15;parent.add(mesh);
 let i=0;
 function line(a,b,col=amber){
    p.setXYZ(i,...a);p.setXYZ(i+1,...b);c.setXYZ(i,...col);c.setXYZ(i+1,...col);i+=2
 }
 function box(x,y,z,w,h,d,col){
   const r=[w/2,h/2,d/2],m=[x,y,z];
   for(let k=0;k<3;k++)for(let j=0;j<4;j++){
    const a=m.map((q,n)=>q+r[n]*(n===k?-1:j&(1<<(n===(k+1)%3?0:1))?1:-1));
    const b=a.slice();b[k]+=r[k]*2;line(a,b,col)
   }
 }
 function arrow(p,dir,len,col){
   const d=V(...dir).normalize(),end=V(...p).addScaledVector(d,len);
   const t=V().crossVectors(d,V(0,1,0)).normalize();
   line(p,end.toArray(),col);
   for(const j of [-1,1])line(end.toArray(),end.clone().addScaledVector(d,-.138).addScaledVector(t,.065*j).toArray(),col)
 }
 return {line,box,arrow,end(){
   g.setDrawRange(0,i);mesh.visible=i>0;
   for(const a of [p,c])if(i){a.clearUpdateRanges();a.addUpdateRange(0,i*3);a.needsUpdate=true}
   i=0
 }}
}
function visual(color,opacity){
 return new T.MeshBasicMaterial({color,side:T.DoubleSide,opacity,transparent:true,fog:false,depthWrite:false,toneMapped:false})
}
function fan(parent){
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(33*3),3);
 g.setAttribute('position',p);const index=[];
 for(let j=0;j<31;j++)index.push(0,j+1,j+2);g.setIndex(index);
 const o=new T.Mesh(g,visual(0xff7b2b,.14));o.frustumCulled=false;o.renderOrder=11;parent.add(o);return o
}
function mechanisms(){
 const group=new T.Group(),projections=cables(group);
 const {line,box,arrow}=projections;
 const bridge=new T.Mesh(new T.BoxGeometry(1,.055,.87),visual(0x0dff94,.63));
 const cage=new T.Mesh(new T.CapsuleGeometry(.22,.91,5,12,1),visual(0x6dffbe,.22));
 cage.material.wireframe=true;cage.material.depthTest=false;
 const guard=GUARDS.map(()=>fan(group));
 group.add(bridge,cage);
 function update(s,k,state,paused){
  const scan=state.mode==='dissolve',xray=state.xray;
  const edge=(xray||(s.law===1&&paused&&!scan&&!document.body.classList.contains('clean')))&&s.coyoteLeft>0;
  const watch=xray||s.law===4;
  group.visible=scan||xray||edge||watch;
  if(!group.visible)return;
  cage.visible=edge||xray;bridge.visible=edge;
  cage.position.set(s.x,s.y+.675,s.z);
  if(edge){
    const w=s.coyoteLeft*.001*runSpeed,dx=s.vx>=0?1:-1,h=BRIDGE[s.departed]?.h??0;
    bridge.position.set(s.x+.5*w*dx,h-.028,s.z);bridge.scale.x=w;
    box(bridge.position.x,h-.03,s.z,w,.06,.87,lime);
    const a=s.x-dx*(k.coyoteMs-s.coyoteLeft)*.001*runSpeed;
    line([a,h,s.z+.42],[s.x+w*dx,h,s.z+.42],lime)
  }
  if((xray||edge)&&s.law===1){
   const path=forecast(s,k);
   for(let j=1;j<path.length;j++)line(path[j-1],path[j],j%3===0?chalk:lime)
  }
  if(scan||xray){
    for(const t of BRIDGE)box(t.x,t.h-.14,t.z,t.w,.286,t.d,scan?[.31,.2,.095]:[.08,.63,.37]);
    for(const [j,loc] of MIRRORS.entries()){
     const n=s.optics.normals[j];
     arrow(loc,n,1.24,scan?amber:lime);
     const bend=s.optics.angles.find(o=>o.index===j);
     if(!bend)continue;
     arrow(bend.point,bend.r,1.13,chalk);
     const neg=bend.d.map(v=>-v);
     for(const dir of [neg,bend.r]){
       let p;
       for(let t=0;t<=14;t++){
        const q=V(...n).lerp(V(...dir),t/14).normalize().multiplyScalar(.68).add(V(...loc)).toArray();
        if(t)line(p,q,amber);p=q
       }
     }
    }
    for(let j=0;j<3;j++){
     const x=gearXs[j],r=teeth[j]*.026;
     const v=t=>[x+r*cos(t*PI/48),gearY+r*sin(t*PI/48),gearZ+.195];
     for(let i=0;i<96;i++)if(i%4!==3)line(v(i),v(i+1),amber);
     line([x,gearY,gearZ-.55],[x,gearY,gearZ+.33],chalk)
    }
  }
  guard.forEach((o,i)=>{
   o.visible=watch;
   if(!watch)return;
   const g=s.guards[i],color=g.detected?alert:amber;
   const attr=o.geometry.attributes.position;
   attr.setXYZ(0,...GUARDS[i]);
   for(const [j,p] of g.rays.entries()){
    attr.setXYZ(j+1,...p);if(xray||j%4===0||j===31)line(GUARDS[i],p,color);
    if(j)line(g.rays[j-1],p,color)
   }
   o.material.color.setHex(g.detected?0xff3519:0xff9627);attr.needsUpdate=true
  });
  projections.end()
 }
 return {group,update}
}
export function instruments(shell){
 const {model,view}=shell.scene,g=mechanisms(),el=document.getElementById('survey'),ctx=el.getContext('2d');
 model.overlay.add(g.group);
 function update(s,k,state){
  g.update(s,k,state,!shell.clock.running)
 }
 function hud(s,k,state){
   el.hidden=!state.xray;if(el.hidden)return;
   const r=el.getBoundingClientRect(),w=r.width,h=r.height,dpr=devicePixelRatio;
   if(!w||!h)return;
   const ratio=max(.71,min(w/1320,h/744));
   if(el.width!==Math.round(dpr*w)||el.height!==Math.round(dpr*h)){
     el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   const point=a=>{const p=V(...a).project(view.camera);return [(1+p.x)*w*.5,(1-p.y)*h*.5,p.z]};
   const brass='#ffcb80',green='#88f4c3',fog='#f6edde';
   function stroke(color,pts,size=.95,dotted=false){
     ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=size*ratio;ctx.setLineDash(dotted?[3*ratio,4*ratio]:[]);
     for(const p of pts)ctx.lineTo(p[0],p[1]);
     ctx.stroke();ctx.setLineDash([])
   }
   function circle(p,r,tint){
     ctx.fillStyle=tint;ctx.beginPath();ctx.arc(p[0],p[1],ratio*r,0,2*PI);ctx.fill()
   }
   function font(n){ctx.font='500 '+n*ratio+'px "SFMono-Regular", Consolas, "Microsoft YaHei", monospace'}
   function panel(target,head,value,note,fraction,side,tint=brass){
     const [x,y,z]=point(target);
     if(x<0||y<0||x>w||y>h||z< -1||z>1)return;
     const clean=document.body.classList.contains('clean'),rows=w<830||(!clean&&h<450)?2:3;
     let top=min(h-76*ratio,max(23*ratio,h*fraction));
     const W=ratio*max(...[head,value,note].slice(0,rows).map((v,i)=>{font(i===1?14:11);return ctx.measureText(v).width/ratio}))+26*ratio;
     const H=ratio*(rows===2?52:72);
     let t=side?w-W-w*.025:w*.025;
     if(!clean){
       // In editor mode the viewport corners are occupied by the tools and the axis.
       const rail=document.getElementById(side?'orientation':'tools').getBoundingClientRect();
       if(top<rail.bottom-r.top+8){
         if(side)top=rail.bottom-r.top+8;
         else t=max(t,rail.right-r.left+10)
       }
       if(!side&&fraction>.5){
         const stats=document.getElementById('stats').getBoundingClientRect();
         if(stats.width)top=min(top,stats.top-r.top-H-9)
       }
     }
     const anchor=side?t:t+W,mid=top+H/2;
     stroke(tint+'ba',[[anchor,mid],[anchor+(side?-1:1)*28*ratio,mid],[x,y]],.92,true);
     circle([x,y],6,'#251707c4');circle([x,y],3,tint);
     ctx.beginPath();ctx.roundRect(t,top,W,H,4*ratio);ctx.fillStyle='#1b1411e8';ctx.fill();
     ctx.strokeStyle=tint+'48';ctx.stroke();stroke(tint,[[t,top+ratio*5],[t,top+H-ratio*5]],1.65);
     ctx.textAlign='left';ctx.textBaseline='middle';
     [head,value,note].slice(0,rows).forEach((v,j)=>{
       font(j===1?14:11);ctx.fillStyle=[tint,fog,'#c7bbb0'][j];
       ctx.fillText(v,t+13*ratio,top+ratio*(15+21*j))
     })
   }
   const deg=n=>(n*180/PI).toFixed(2)+'°',pulse=model.rig.pin();
   const p=point(pulse),arm=point(model.rig.lightPosition(V()).toArray());
   if(w>690&&h>350){
    const wide=w/h>1.25,full=document.body.classList.contains('clean'),offset=full?.066:.153;
    panel([s.x,s.y+.04,s.z],'01   越障   /   宽容窗',k.coyoteMs+' ms  ·  余 '+s.coyoteLeft.toFixed(1)+' ms',
        '离崖 '+(s.grounded?'0':s.elapsedMs.toFixed(1))+' ms',wide?.672:.625,false,green);
    const hit=s.optics.angles[0];
    if(hit)panel(hit.point,'02   折光   /   镜面法线','θᵢ '+deg(hit.incidence)+' = θᵣ '+deg(hit.reflection),
       '接收盘  '+(s.optics.focused?'合焦':'失焦')+'   ·   '+s.optics.ids.length+' 面',offset,false);
    panel(GUARDS[1],'04   守卫   /   遮挡','±18°  ·  '+s.guards[1].rays.length+' 束','全角 36°   ·   '+(s.guards[1].blocked?'受遮挡':s.guards[1].detected?'已发现':'未发现'),offset,true);
    panel([gearXs[2],gearY,gearZ+.22],'传动   /   节圆齿数',teeth.join(' ∶ '),'门程  '+(s.gate*100).toFixed(1)+' %',full?.806:.695,true);
    panel(pulse,'风灯   /   二阶响应','θ '+deg(s.theta),'fₙ '+k.lanternFn.toFixed(2)+' Hz   ζ '+k.lanternZeta.toFixed(2),.361,false);
   }
   if(p[2]<1)stroke(fog,[p,arm],1.4);
   if(s.law===1){
    const arc=forecast(s,k).map(point);
    for(let i=1;i<arc.length;i++)if(arc[i][2]<1&&arc[i-1][2]<1)stroke(green,[arc[i-1],arc[i]],1.6);
    for(let j=0;j<arc.length;j+=5)if(arc[j][2]<1)circle(arc[j],2.5,fog)
   }
 }
 return {update,hud,dispose(){el.width=el.height=1}}
}
