import {FastCloud} from './gpu.js';
import {mulberry32,sampleIslandGroundY} from './depth-engine.js';
const {sin,cos,abs,min,max,sqrt,floor,ceil,hypot,exp}=Math;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const clamp=(x,a,b)=>max(a,min(b,x));
const TAU=2*Math.PI;
// Orthographic light-space visibility. Accumulate a soft key and skylight once per edit.
export function shade(f){
 const {targetPositions:p,particleScales:r,particleColors:c,glow,particleCount:n}=f;
 const N=448,map=new Float32Array(N*N),v=new Float32Array(n);
 const result=new Float32Array(n*3);
 for(const [sx,sz,weight] of [[.59,-.264,.26],[.33,-.498,.16],[.86,.04,.156],[-.17,.46,.145],[-.68,-.12,.095],[0,.05,.184]]){
    map.fill(-10);
    for(let i=0;i<n;i++){
       const y=p[i*3+1],x=((p[i*3]+sx*y)*137+194)|0,z=((p[i*3+2]+sz*y)*137+219)|0;
       const k=z*N+x;
       if(k<N+1||k>=N*N-N-1||glow[i]>.8)continue;
       if(y>map[k])map[k]=y;
       if(r[i]>.006){
         const h=y-.004;
         if(h>map[k-1])map[k-1]=h;if(h>map[k+1])map[k+1]=h;
         if(h>map[k-N])map[k-N]=h;if(h>map[k+N])map[k+N]=h;
       }
    }
    for(let i=0;i<n;i++){
       const y=p[i*3+1],x=((p[i*3]+sx*y)*137+194)|0,z=((p[i*3+2]+sz*y)*137+219)|0,k=z*N+x;
       let total=0;
       if(k>=N*2+2&&k<N*N-N*2-2){
          for(let offset=-2;offset<=2;offset+=2)for(let a=-2;a<=2;a+=2){
             const d=map[k+offset*N+a]-y;
             total+=d<.008?1:d<.023?.47:d<.072?.19:0;
          }
          v[i]+=weight*total/9;
       }else v[i]+=weight;
    }
 }
 for(let i=0;i<n;i++){
    const k=i*3,a=v[i],m=min(1,glow[i]);
    const b=.442+.602*a;
    result[k]=c[k]*255*(b*(1-m)+m);
    result[k+1]=c[k+1]*255*((b+.031*(1-a))*(1-m)+m);
    result[k+2]=c[k+2]*255*((b+.142*(1-a))*(1-m)+m);
 }
 // A low-frequency colour wash keeps small strokes coherent without black gaps.
 // Each sample contributes to a 3D colour lattice, then reads back a trilinear neighbourhood.
 const W=62,D=W*W,grid=new Float32Array(W*W*W*4);
 const wash=new Float32Array(result.length);

 for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){
   const k=i*3,fx=29+26*p[k],fy=min(W-2,6+26*p[k+1]),fz=29+26*p[k+2];
   const ix=floor(fx),iy=floor(fy),iz=floor(fz),dx=fx-ix,dy=fy-iy,dz=fz-iz;
   const base=ix+W*iy+D*iz;
   let red=0,green=0,blue=0;
   for(let b=0;b<8;b++){
      const j=4*(base+(b&1)+(b&2?W:0)+(b&4?D:0));
      const a=(b&1?dx:1-dx)*(b&2?dy:1-dy)*(b&4?dz:1-dz);
      if(!pass){
        grid[j]+=a*result[k];grid[j+1]+=a*result[k+1];grid[j+2]+=a*result[k+2];grid[j+3]+=a;
      }else{
        const w=a/max(.00001,grid[j+3]);
        red+=w*grid[j];green+=w*grid[j+1];blue+=w*grid[j+2];
      }
   }
   if(pass){
      const q=glow[i]>.45?1:f.id==='custom'?.82:i>=f.surfaceCount?.48:.36;
      wash[k]=result[k]*q+red*(1-q);wash[k+1]=result[k+1]*q+green*(1-q);wash[k+2]=result[k+2]*q+blue*(1-q);
   }
 }
 f.wash=wash;
 f.shaded=result;
 return f;
}
// Point sprite normals and specular lobe, sampled per fragment with per-pixel Z.
const LUT=128,depth=new Float32Array(LUT*LUT),diff=new Float32Array(LUT*LUT),spec=new Float32Array(LUT*LUT),cool=new Float32Array(LUT*LUT);
for(let y=0;y<LUT;y++)for(let x=0;x<LUT;x++){
 const i=y*LUT+x,u=(x+.5)/64-1,v=(y+.5)/64-1,z=1-u*u-v*v;
 if(z<=0){depth[i]=-1;continue}
 const w=sqrt(z),l=(-.46*u-.74*v+.48*w),edge=(1-w)**2;
 depth[i]=w;
 diff[i]=.53+.55*max(l,0)+.092*w-.113*v-.082*edge;
 spec[i]=40*max(0,-.28*u-.423*v+.861*w)**31+14*max(0,l)**4+4*edge;
 cool[i]=max(0,.78*u-.57*v-.25*w)**3*62+4*edge;
}
function sky(surface,w,h,day,star){
 const ctx=surface.getContext('2d');
 const grad=ctx.createRadialGradient(w*.483,h*.434,0,w*.49,h*.47,max(h*.83,w*.66));
 const colors=day?['#fffdf4','#f1eada','#d4cdbf']:star?['#152f56','#08172d','#020612']:['#223846','#0e1b2a','#050912'];
 colors.forEach((c,i)=>grad.addColorStop(i*.5,c));
 ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 const rng=mulberry32(8715);
 for(let i=0;i<w*h/14800;i++){
    ctx.beginPath();ctx.arc(rng()*w,rng()*h,(.36+rng()**4*1.21)*h/1050,0,TAU);
    ctx.fillStyle=(day?'rgba(96,76,36,':'rgba(255,236,181,')+(rng()**2*(star?.84:.51)+.05)+')';ctx.fill();
 }
 const frame=ctx.getImageData(0,0,w,h),a=frame.data;
 for(let k=0;k<a.length;k+=4){
    const n=(rng()-.5)*3;
    a[k]+=n;a[k+1]+=n;a[k+2]+=n;
 }
 return frame;
}
function cloudlets(){
 const rng=mulberry32(193);
 const dots=[];
 for(let k=0;k<3;k++)for(let j=0;j<7;j++){
    const a=j*2.4,b=j/7;
    const x=cos(a)*.102*sqrt(b),y=.04-.055*b,z=sin(a)*.08*sqrt(b),r=.079-rng()*.025;
    for(let i=0;i<377;i++){
      const t=rng()*2-1,phi=rng()*TAU,u=sqrt(1-t*t),mag=r*(.77+.32*rng());
      const X=x+mag*u*cos(phi),Y=y+mag*t*.8,Z=z+mag*u*sin(phi);
      const f=clamp(.78+Y*2.2-.52*X+.135*t+.19*rng(),.43,1.08);
      dots.push([X,Y,Z,k,.005*(.7+rng()*.69),f]);
    }
 }
 return dots;
}
export const vapor=cloudlets();
// A single projection is used for depth sorting, orbit, walking, picking and exports.
export function cameraFor(f,s,w,h){
 let yaw=s.yaw,pitch=s.view==='roam'?-s.pitch:s.pitch,sy=sin(yaw),cy=cos(yaw),cp=cos(pitch),sp=sin(pitch);
 const walk=s.view==='roam',printing=s.print<1&&!walk,glass=s.view==='crystal';
 const t=printing?smooth((1-s.print)/.145):0;
 const height=f.highest,mid=(height-f.plinthThickness)*.5;
 const dist=walk?0:4.46;
 let focusX=walk?s.walk.x:0,focusY=walk?s.walk.y:mid,focusZ=walk?s.walk.z:0;
 const cx=focusX+dist*sy*cp,cy0=focusY+dist*sp,cz=focusZ+dist*cy*cp;
 let ox=w*.5,oy=h*.5,focal=h/(2*Math.tan(.554));
 function project(x,y,z){
   const dx=x-cx,dy=y-cy0,dz=z-cz;
   const along=sy*dx+cy*dz,d=-cp*along-sp*dy;
   const m=focal/d;
   return [ox+(cy*dx-sy*dz)*m,oy-(cp*dy-sp*along)*m,d,m];
 }
 if(walk)focal=max(h*.69,w*.476);
 else {
    const a=s.home[0],b=s.home[1],c=cos(a),d=sin(a),e=cos(b),g=sin(b);
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    const extend=(x,y,z)=>{
      const l=x*d+z*c,v=y-mid,q=1/(dist-l*e-v*g),X=(x*c-z*d)*q,Y=(v*e-l*g)*q;
      x0=min(x0,X);x1=max(x1,X);y0=min(y0,Y);y1=max(y1,Y);
    };
    const pts=f.targetPositions;
    if(glass){
       for(const x of [-1.04,1.04])for(const z of [-1.04,1.04])for(const y of [height+.067,-f.plinthThickness-.052])extend(x,y,z);
    }else{
       const end=s.view==='solid'?f.surfaceCount:f.particleCount;
       for(let i=0;i<end*3;i+=21)extend(pts[i],pts[i+1],pts[i+2]);
    }
    const mobile=w/h<.95,clean=s.clean;
    if(t>0)y1+=t*max(.023,(height+.372-mid+.53*g)/(dist-.34)-y1);
    const short=h/w<.52;
    const sw=clean?.843:mobile?.79:.72,sh=clean?.68:mobile?.488:short?.524:.552;
    const fit=min(w*sw/(x1-x0+.008),h*sh/(y1-y0+.007));
    focal=fit*s.zoom;
    const colShift=s.panel&&w/h>1.3?.111:0;
    ox=w*(.5-colShift+(s.panX||0))-fit*(x1+x0)*.5;
    oy=h*((clean?.5:mobile?.435:.474)+(s.panY||0))+fit*(y1+y0)*.5;
 }
 return {project,cx,cy0,cz,sy,cy,cp,sp,ox,oy,focal,walk};
}
function haze(ctx,x,y,r,opacity,color='255,182,51'){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'rgba('+color+','+opacity+')');g.addColorStop(.38,'rgba('+color+','+opacity*.51+')');g.addColorStop(1,'rgba('+color+',0)');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function grid(ctx,f,c,s){
 const {gridSize:N,spacing:D,heights:H,mask}=f;
 ctx.strokeStyle=s.day?'#46606d5c':'#9fcbb64a';ctx.lineWidth=max(.66,ctx.canvas.height/1250);
 ctx.beginPath();
 for(let a=0;a<N;a+=5)for(let v=0;v<2;v++){
    let move=true;
    for(let b=0;b<N;b+=2){
       const i=v?a:b,j=v?b:a,k=j*N+i;
       if(mask[k]<.4){move=true;continue}
       const [x,y]=c.project(i*D-.96,H[k],j*D-.96);
       if(move)ctx.moveTo(x,y);else ctx.lineTo(x,y);
       move=false;
    }
 }
 ctx.stroke();
}
function crystal(ctx,c,f,before){
 const bound=1.036;
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
 const y1=f.highest+.078,y0=-f.plinthThickness-.06;
 const box=[y0,y1].map(y=>corners.map(([x,z])=>c.project(x*bound,y,z*bound)));
 ctx.save();
 const polys=[box[1],...corners.map((_,i)=>[box[0][i],box[0][(i+1)%4],box[1][(i+1)%4],box[1][i]])];
 ctx.lineJoin='round';
 for(const [i,p] of polys.entries()){
    const area=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[2][0]-p[0][0])*(p[1][1]-p[0][1]);
    if(i?(area<0)!==before:before)continue;
    const g=ctx.createLinearGradient(p[0][0],p[0][1],p[2][0],p[2][1]);
    for(const [t,a] of [[0,.33],[.035,.08],[.36,.028],[.49,.11],[.501,.03],[.87,.055],[.982,.13],[1,.39]])g.addColorStop(t,'rgba(158,222,255,'+a+')');
    ctx.beginPath();for(const [x,y] of p)ctx.lineTo(x,y);ctx.closePath();
    ctx.fillStyle=g;ctx.fill();
    ctx.strokeStyle='rgba(130,210,255,.16)';ctx.lineWidth=ctx.canvas.height/125;ctx.stroke();
    ctx.strokeStyle='rgba(191,240,255,.62)';ctx.lineWidth=ctx.canvas.height/840;ctx.stroke();
 }
 ctx.restore();
}
// The relief is triangulated from the edited grid, including its edge skirt.
function relief(f,c,w,h,buf,zbuf,level){
 const {heights:H,mask,colors,spacing:D,gridSize:N}=f;
 const pts=Array(N*N);
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++)pts[k]=c.project(i*D-.96,H[k]-.009*level,j*D-.96);
 function tri(a,b,c,red,green,blue){
    const x0=max(0,ceil(min(a[0],b[0],c[0]))),x1=min(w-1,floor(max(a[0],b[0],c[0])));
    const y0=max(0,ceil(min(a[1],b[1],c[1]))),y1=min(h-1,floor(max(a[1],b[1],c[1])));
    const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],det=x*v-y*u;
    if(abs(det)<1e-7)return;
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
       const xx=i-a[0],yy=j-a[1],p=(xx*v-yy*u)/det,q=(yy*x-xx*y)/det;
       if(p<-.0001||q<-.0001||p+q>1.0001)continue;
       const k=j*w+i,z=a[2]+p*(b[2]-a[2])+q*(c[2]-a[2]);
       if(z>=zbuf[k])continue;
       zbuf[k]=z;buf[k*4]=red;buf[k*4+1]=green;buf[k*4+2]=blue;
    }
 }
 function wall(i,j){
    const a=pts[i],b=pts[j],bottom=(k)=>c.project(k%N*D-.96,-f.plinthThickness,floor(k/N)*D-.96);
    const d=bottom(i),e=bottom(j);
    const color=[34+colors[i*3]*78,40+colors[i*3+1]*79,56+colors[i*3+2]*81];
    tri(a,b,d,...color);tri(d,b,e,...color);
 }
 const inside=k=>mask[k]>=.42;
 const ok=k=>inside(k)&&inside(k+1)&&inside(k+N)&&inside(k+1+N);
 for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){
   const k=j*N+i;if(!ok(k))continue;
   const a=pts[k],b=pts[k+1],d=pts[k+N],e=pts[k+N+1];
   const shade=clamp(1+(H[k+1]-H[k])*19-(H[k+N]-H[k])*14,.52,1.22)*255;
   const r=colors[k*3]*shade,g=colors[k*3+1]*shade,l=colors[k*3+2]*shade;
   tri(a,b,e,r,g,l);tri(a,d,e,r,g,l);
   if(i===0||!ok(k-1))wall(k,k+N);
   if(j===0||!ok(k-N))wall(k,k+1);
   if(i===N-2||!ok(k+1))wall(k+1,k+1+N);
   if(j===N-2||!ok(k+N))wall(k+N,k+N+1);
 }
}
export class Renderer{
 constructor(canvas,useGPU=false){
   if(useGPU)try{this.gpu=new FastCloud(vapor)}catch(e){console.info('Canvas fallback',e.message)}
   this.canvas=canvas;
   this.ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:!this.gpu});
 }
 draw(f,s,w,h){
   const {canvas,ctx}=this;
   const tag=[w,h,s.day,f.id==='starry'].join('/');
   if(this.tag!==tag){
      canvas.width=w;canvas.height=h;
      if(this.gpu){
         const back=document.createElement('canvas');back.width=w;back.height=h;
         const bg=sky(back,w,h,s.day,f.id==='starry');
         back.getContext('2d').putImageData(bg,0,0);
         this.back=back;this.bg=null;
      }else this.bg=sky(canvas,w,h,s.day,f.id==='starry');
      this.frame=null;this.z=null;
      this.tag=tag;
   }
   const c=cameraFor(f,s,w,h),{project,cx,cy0,cz,sy,cy,cp,sp,ox,oy,focal,walk}=c;
   const {targetPositions:p,shaded:litColors,particleScales:r,glow,seed,particlePhases:phase,particleCount:n}=f;
   const glass=s.view==='crystal',printing=s.print<1&&!walk;
   const morph=s.view==='solid'?0:walk?1:s.morph;
   const voxel=s.voxel,fine=!!s.fine,colors=fine?f.wash:litColors;
   const accelerated=this.gpu&&!this.gpu.lost&&(walk||morph>=.84||printing);
   if(!accelerated&&!this.z){
     this.z=new Float32Array(w*h);this.frame=ctx.createImageData(w,h);
     if(!this.bg)this.bg=this.back.getContext('2d').getImageData(0,0,w,h);
   }
   const zbuf=this.z;if(!accelerated)zbuf.fill(1e8);
   let frame=this.frame;
   if(!walk){
     if(this.back)ctx.drawImage(this.back,0,0);else ctx.putImageData(this.bg,0,0);
     ctx.save();ctx.translate(ox,h*(s.clean?.816:w/h<.95?.62:.744));ctx.scale(1,.155);
     haze(ctx,0,0,min(w,h)*.416,s.day?.155:.49,s.day?'55,36,24':'0,1,6');
     ctx.restore();
     if(printing)grid(ctx,f,c,s);
     if(glass)crystal(ctx,c,f,true);
     if(!accelerated)frame=ctx.getImageData(0,0,w,h);
   }else if(accelerated)ctx.drawImage(this.back,0,0);
   else frame.data.set(this.bg.data);
   if(accelerated){
     this.gpu.draw(ctx,c,f,s,w,h,morph);
   }else{
   const buf=frame.data;
   if(morph<.84&&!printing&&!walk)relief(f.relief,c,w,h,buf,zbuf,morph);
   const lightF=s.day?1.035:1;
   const cameraDistanceScale=(fine?1.04:s.size)*(glass?.72:1);

   function bead(wx,wy,wz,R,red,green,blue,E,cube,random=.5){
      const x=wx-cx,y=wy-cy0,z=wz-cz,v=x*sy+z*cy,dist=-v*cp-y*sp;
      if(dist<=max(.013,R*.82))return;
      const m=focal/dist,X=ox+(x*cy-z*sy)*m,Y=oy+(v*sp-y*cp)*m;
      let radius=max(.59,m*R);
      if(X<-radius*1.8||Y<-radius*1.8||X>w+radius*1.8||Y>h+radius*1.8)return;
      const bound=cube?radius*1.6:fine?radius*1.34:radius;
      const grain=fine?max(.68,min(radius,h*.014)*s.size):1,offset=random*39,slant=(random-.5)*.72;
      const aa=1/(radius*radius);
      const x0=max(0,ceil(X-bound)),x1=min(w-1,floor(X+bound)),y0=max(0,ceil(Y-bound)),y1=min(h-1,floor(Y+bound));
      const inv=64/radius;
      for(let j=y0;j<=y1;j++){
        const v=(j-Y)*inv,base=(floor(v)+64)*128;
        for(let i=x0;i<=x1;i++){
          const u=(i-X)*inv,k=j*w+i;
          if(zbuf[k]<dist-R*1.8)continue;
          let multiplier,specular,bounce,d;
          if(fine){
             const px=i-X+(j-Y)*slant,py=j-Y;
             const edge=(.77*px*px+1.09*py*py)*aa;
             if(edge>1.18)continue;
             const gx=(px+py*slant)/grain+offset,gy=(py-px*slant)/grain*1.38+offset*.713;
             const ix=floor(gx),iy=floor(gy),hash=ix*.75487766+iy*.5698403+offset+ix*iy*.1031;
             const q=hash-floor(hash);
             if(edge>.78+.4*q)continue;
             d=dist-R*(.48-.38*edge+.39*q);
             if(d>=zbuf[k])continue;
             multiplier=.988-.045*edge+(q-.5)*.156;
             specular=1.8+q*2;bounce=3;
          }else if(!cube){
             if(u>=64||v>=64)continue;
             const l=base+floor(u)+64,q=depth[l];if(q<0)continue;
             d=dist-R*q;
             if(d>=zbuf[k])continue;
             multiplier=diff[l];specular=spec[l];bounce=cool[l];
          }else{
             // Slab intersection in the local cube frame; three face tones.
             const xx=(cy*u+sy*sp*v)/64,yy=-cp*v/64,zz=(-sy*u+cy*sp*v)/64;
             const vx=sy*cp||1e-7,vy=sp||1e-7,vz=cy*cp||1e-7;
             const tx=((vx>0?.86:-.86)-xx)/vx,ty=((vy>0?.86:-.86)-yy)/vy,tz=((vz>0?.86:-.86)-zz)/vz;
             const t=min(tx,ty,tz);
             if(abs(xx+t*vx)>.86001||abs(yy+t*vy)>.86001||abs(zz+t*vz)>.86001)continue;
             d=dist-t*R;if(d>=zbuf[k])continue;
             multiplier=t===ty?1.074:t===tx?.62:.795;specular=t===ty?7:0;bounce=3;
          }
          zbuf[k]=d;
          const b=k*4,M=multiplier*(1-E)+E*1.08;
          buf[b]=red*M+specular+bounce*.64+E*17;
          buf[b+1]=green*M+specular*.92+bounce*.86+E*9;
          buf[b+2]=blue*M+specular*.76+bounce+(1-M)*8;
        }
      }
   }
   const T=s.print,cloudY=f.highest+.326,cloudX=(t)=>clamp((t-.115)*2.58-1.005,-.78,.77);
   const baseRadius=max(0,min(1,morph*1.24))*cameraDistanceScale;
   for(let i=0;i<n&&morph>0;i++){
      const k=i*3,isBase=i<f.surfaceCount;
      let x=p[k],y=p[k+1],z=p[k+2],R=r[i]*(isBase?baseRadius:cameraDistanceScale),E=glow[i];
      let fLight=lightF;
      if(!isBase&&morph<.84&&!walk){
          const m=smooth(morph/.84);
          y=sampleIslandGroundY(f.relief,x,z)*(1-m)+y*m;
          R*=.19+.81*m;
      }
      if(printing){
        const dt=phase[i]-T,q=seed[i];
        if(dt>0){
           const duration=.076+q*.012;
           if(dt>=duration||q>.277){
             if(!isBase&&q<.047)bead(x,y,z,r[i]*.32,79,100,119,.18,false);
             continue;
           }
           const a=1-dt/duration,travel=a*a;
           const kCloud=clamp(Math.round(1+z*1.67+(q-.138)*1.48),0,2);
           const fromX=cloudX(phase[i]-duration)+.116*sin(i*9.172);
           const fromZ=(kCloud-1)*.541+.077*cos(i*3.264);
           x=fromX+(x-fromX)*a+.024*sin(i*4+a*4)*sin(a*Math.PI);
           y=(cloudY+.035*sin(kCloud*4))*(1-travel)+travel*y;
           z=fromZ+(z-fromZ)*a;
           R*=(fine?.21:.41)+.34*travel;E=.72;fLight=1.34;
        }else if(dt>-.012){
           const settle=1+dt/.012;
           y+=.009*sin(Math.PI*settle);
           E+=settle*.31;
        }
      }
      bead(x,y,z,R,colors[k]*fLight,colors[k+1]*fLight,colors[k+2]*fLight,E,voxel,seed[i]);
   }
   if(printing){
     const fade=smooth((1-T)/.083);
     for(const [dx,dy,dz,j,radius,m] of vapor){
       if(m<1-fade)continue;
       bead(cloudX(T)+dx+.062*sin(4*j+T*4),cloudY+dy+.035*sin(j*4),(j-1)*.541+dz,radius*fade,248*m,241*m+4,195*m+53,.14,false);
     }
   }
   ctx.putImageData(frame,0,0);
   }
   ctx.globalCompositeOperation='lighter';
   for(const [x,y,z,radius,a,i] of f.lights){
     if(phase[i]>s.print||morph<.84)continue;
     const [u,v,d,m]=project(x,y,z);
     if(d<.05||u<0||v<0||u>=w||v>=h||(!accelerated&&zbuf[floor(v)*w+floor(u)]<d-radius*.52)|| (accelerated&&c.cy<.03&&!walk))continue;
     haze(ctx,u,v,radius*m,a*.54);
   }
   ctx.globalCompositeOperation='source-over';
   if(glass)crystal(ctx,c,f,false);
   this.projection=c;
   return canvas;
 }
}
