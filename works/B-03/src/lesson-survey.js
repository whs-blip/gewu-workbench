import {Box3,Vector3} from 'three';

const v3=(x,y,z)=>new Vector3(x,y,z);
const deg=180/Math.PI,ice='#b7f0fc',amber='#ffd795',light='#f0f8ff';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const number=(n,d)=>Number.isFinite(n)?n.toFixed(d):'待测';
const font=size=>size+'px ui-monospace, Consolas, "PingFang SC", "Microsoft Yahei", monospace';

// Labels are anchored to points in the actual scene, also in orthographic
// projection. The HUD never paints an object that falls behind the camera.
export function survey(canvas,engine){
  const {view,model}=engine.scene,{src}=model;
  const ctx=canvas.getContext('2d');
  const hull=src?.boat?.getObjectByName('Hull'),box=new Box3();
  function stroke(color,points,width=1,dash=[]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);
    ctx.beginPath();for(const p of points)ctx.lineTo(p.x,p.y);
    ctx.stroke();ctx.setLineDash([])
  }
  function dot(p,color,size=2){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,size,0,Math.PI*2);ctx.fill()
  }
  function label(x,y,text,color,size=13){
    ctx.font=font(size);ctx.fillStyle=color;ctx.fillText(text,x,y)
  }
  function panel(x,y,w,h,color){
    ctx.fillStyle='rgba(8,24,34,.87)';ctx.strokeStyle=color+'66';ctx.lineWidth=.8;
    ctx.beginPath();ctx.roundRect(x,y,w,h,3);ctx.fill();ctx.stroke();
    ctx.fillStyle=color;ctx.fillRect(x,y+7,2,h-14)
  }
  return ()=>{
    const active=engine.state.xray;
    if(canvas.hidden===active)canvas.hidden=!active;
    if(!active)return;
    const cw=canvas.clientWidth,ch=canvas.clientHeight;
    if(!cw||!ch)return;
    const ratio=devicePixelRatio,scale=Math.max(.74,Math.min(cw/1280,ch/720));
    const w=cw/scale,h=ch/scale;
    if(canvas.width!==Math.round(cw*ratio))canvas.width=Math.round(cw*ratio);
    if(canvas.height!==Math.round(ch*ratio))canvas.height=Math.round(ch*ratio);
    ctx.setTransform(ratio*scale,0,0,ratio*scale,0,0);ctx.clearRect(0,0,w,h);
    const {camera}=view,{s,f}=engine.tape,clean=document.body.classList.contains('clean');
    const occupied=[];
    if(!clean){
      const axis=document.getElementById('orientation');
      occupied.push({x:(axis.offsetLeft-4)/scale,y:0,right:w,bottom:(axis.offsetTop+axis.offsetHeight+6)/scale})
    }
    const project=p=>{
      const q=p.clone().project(camera);
      return {x:(1+q.x)*w*.5,y:(1-q.y)*h*.5,visible:Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<=1}
    };
    const world=obj=>obj.getWorldPosition(new Vector3());
    const tight=w<820||h<500;
    function call(p,dx,dy,title,value,color,extra=0){
      const width=tight?152:174,height=54+extra;
      let x=p.x+dx-(dx<0?width:0);
      if((dx<0&&p.x<width+22)||(dx>0&&w-p.x<width+22))x=p.x-dx-(dx>0?width:0);
      x=clamp(x,9,w-width-9);
      let y=clamp(p.y+dy-height*.5,10,h-height-(clean?10:68));
      for(const r of occupied)if(x<r.right&&x+width>r.x&&y<r.bottom&&y+height>r.y){
        y=r.bottom+height<h-14?r.bottom:r.y-height
      }
      if(y<0||y+height>h)return;
      occupied.push({x:x-8,y:y-8,right:x+width+8,bottom:y+height+8});
      const right=x>p.x,end=right?x:x+width;
      stroke(color+'cc',[p,{x:p.x+(right?1:-1)*Math.min(28,Math.abs(end-p.x)*.6),y:y+height*.5},{x:end,y:y+height*.5}]);
      panel(x,y,width,height,color);
      label(x+11,y+18,title,color,12);label(x+11,y+40,value,light,tight?14:16);
      return {x,y,width,height}
    }
    function ruler(a,b,color,n){
      const q=project(a),r=project(b);
      if(!q.visible&&!r.visible)return;
      if(Math.hypot(q.x-r.x,q.y-r.y)<8)return;
      stroke(color,[q,r]);
      for(let i=0;i<=n;i++){
        const p=project(a.clone().lerp(b,i/n)),major=i%n===0||i%5===0;
        stroke(color,[{x:p.x-(major?6:0),y:p.y},{x:p.x+(major?8:4),y:p.y}],major?1.5:.85)
      }
    }
    if(clean||!tight){
      const left=clean?32:80,top=clean?32:16;
      panel(left,top,246,79,ice);
      label(left+12,top+19,'水线观测   /   '+number(s.tick*f.dt,3)+' s',light,13);
      label(left+12,top+40,'Re '+number(f.re,1)+'    St '+number(f.st,4),ice);
      dot({x:left+16,y:top+61},'#ffa063',4);label(left+26,top+65,'正涡量',light,12);
      dot({x:left+93,y:top+61},'#59bcff',4);label(left+103,top+65,'负涡量',light,12);
      label(left+158,top+65,number(f.frequency,4)+' Hz',ice,12);
      occupied.push({x:left,y:top,right:left+256,bottom:top+89})
    }
    if(!model.root.visible||!src)return;
    if(src.rock.visible){
      const rock=world(src.rock),d=(f.px-f.cx)*f.dx,probe=rock.clone().add(v3(d,0,(f.py-f.cy)*f.dx));
      const a=project(rock),p=project(probe);
      if(p.visible){
        if(a.visible){
          stroke(ice,[a,p],1,[3,3]);dot(a,ice);
          for(const u of [a,p])stroke(ice,[{x:u.x,y:u.y-6},{x:u.x,y:u.y+6}])
        }
        ctx.lineWidth=1.5;ctx.strokeStyle=ice;
        ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.stroke();dot(p,'#ffffff',3);
        const distance=number(d/(2*f.r*f.dx),0);
        call(p,tight?-35:-108,tight?61:113,'P  /  礁后 '+distance+'D 横速',number(f.signal,4)+' m/s',ice)
      }
    }
    const front=v3(6.3,0,6.1),base=v3(6.3,-2.1,6.1),mid=project(front.clone().lerp(base,.5));
    if(mid.visible&&Math.abs(project(front).y-project(base).y)>12){
      const depth=front.distanceTo(base);
      ruler(front,base,ice,Math.round(depth*10));
      call(mid,tight?29:80,tight?55:0,'水深  /  0.10 m 每格',number(depth,2)+' m',ice)
    }
    if(!src.boat.visible)return;
    if(src.emitter&&src.lamp.visible){
      const pivot=world(src.lamp),bulb=world(src.emitter),q=project(pivot),b=project(bulb);
      if(q.visible&&b.visible){
        const down=project(pivot.clone().add(v3(0,-pivot.distanceTo(bulb)*2,0)));
        stroke(light,[q,down],1,[3,3]);stroke(amber,[q,b],2);dot(q,amber);dot(b,amber,3);
        const rel=bulb.sub(pivot).normalize(),angle=Math.acos(clamp(-rel.y,-1,1))*deg*Math.sign(src.lamp.rotation.z||1);
        const seat=call(q,tight?36:80,tight?-82:-139,'渔灯  /  铅垂夹角',number(angle,2)+'°',amber,22);
        if(seat){
          const {x,y,width}=seat,half=width/2,span=half-15;
          const range=Math.max(20,Math.ceil(Math.abs(angle)/20)*20);
          stroke(amber+'77',[{x:x+15,y:y+57},{x:x+width-15,y:y+57}]);
          for(let n=-10;n<=10;n++){
            const tx=x+half+n*span/10;
            stroke(amber,[{x:tx,y:y+57},{x:tx,y:y+(n%5?60:64)}],.9)
          }
          const ax=x+half+angle*span/range;
          stroke(light,[{x:ax,y:y+50},{x:ax,y:y+66}],2.1);
          label(x+width-53,y+39,'±'+range+'°',amber,10)
        }
      }
    }
    if(hull?.visible){
      const a=src.boat.localToWorld(v3(0,0,.54));a.y=0;
      const q=project(a);
      if(q.visible){
        box.setFromObject(hull);
        const draft=Math.max(0,-box.min.y);
        ruler(a,a.clone().setY(-draft),ice,3);
        dot(q,ice,2.5);call(q,tight?34:140,tight?-26:-40,'吃水  /  自由液面',number(draft,3)+' m',ice)
      }
    }
  }
}
