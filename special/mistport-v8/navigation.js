import * as T from './three.js';
const $=id=>document.getElementById(id), pi=Math.PI;
export function navigation(scene,blocks){
  const path=[[0,76,90],[0,76,-40],[0,85,-105],[0,96,-140],[0,99,-160],[20,102,-160],
    [120,116,-160],[175,147,-160],[220,176,-160],[240,184,-160],[240,193,-140],[240,221,0],
    [240,154,165],[240,131,221],[240,121,240],[220,111,240],[80,51,240],[20,22,240],[0,16,240],[0,11,220],[0,2.6,122],[0,2.6,77]].map(a=>new T.Vector3(...a));
  const curve=new T.CatmullRomCurve3(path);
  curve.arcLengthDivisions=1100;
  const gates=[1,4,6,9,11,14,16,20].map(i=>path[i]);
  const ring=new T.Group(),metal=new T.MeshBasicMaterial({color:new T.Color(.26,.117,.042)}),glow=new T.MeshBasicMaterial({color:new T.Color(4.1,1.56,.35)});
  function arc(radius,rim,start,length,mat){
    const mesh=new T.Mesh(new T.TorusGeometry(radius,rim,5,Math.ceil(length*22),length),mat);
    mesh.rotation.z=start;ring.add(mesh);
  }
  arc(8.45,.24,0,2*pi,metal);arc(8.22,.115,0,2*pi,glow);
  for(let i=0;i<8;i++)arc(8.8,.115,i*pi/4+.085,.607,glow);
  for(let i=0;i<4;i++)arc(7.68,.14,i*pi/2-.082,.164,glow);
  scene.add(ring);
  const ctx=$('radar').getContext('2d'),head=$('heading').getContext('2d');
  const tmp=new T.Vector3(),gateDir=new T.Vector3();
  const label=$('aim'),msg=$('distance');
  function choose(n){
    const pos=gates[n];
    $('count').textContent='0'+n+' / 08';
    $('goal').textContent=pos?'穿越航标':'航线完成';
    ring.visible=!!pos;
    if(!pos){label.style.display='none';$('climb').textContent='';return}
    ring.position.copy(pos);const i=path.indexOf(pos);
    gateDir.subVectors(path[i+1],path[i-1]).normalize();
    ring.lookAt(tmp.copy(pos).add(gateDir));
  }
  choose(0);
  function draw(pos,yaw,n,camera,dt){
    const dest=gates[n];
    if(dest){
      ring.rotateZ(.048*dt);
      const dy=Math.round(dest.y-pos.y);
      $('climb').textContent=Math.abs(dy)>5?((dy>0?'↑ ':'↓ ')+Math.abs(dy)+' m'):'';
      const dist=pos.distanceTo(dest);
      tmp.copy(dest);tmp.project(camera);
      const on=tmp.z<1&&tmp.z>0&&Math.abs(tmp.x)<.9&&Math.abs(tmp.y)<.69&&dist>19;
      label.style.display=on?'flex':'none';
      if(on){
        msg.textContent=Math.round(dist)+' m';
        label.style.left=(50+tmp.x*50)+'%';label.style.top=(50-tmp.y*50)+'%';
      }
    }
    if($('heading').offsetWidth){
      head.clearRect(0,0,680,90);
      head.textAlign='center';head.font='bold 26px Arial';
      const deg=yaw*180/pi;
      for(let i=Math.floor(deg/5)-10;i<=Math.ceil(deg/5)+10;i++){
        const x=340+(i*5-deg)*6.6;
        head.globalAlpha=Math.min(1,Math.max(0,(340-Math.abs(x-340))*.011));
        head.fillStyle=i%9===0?'#fff':'#b5d5df';
        head.fillRect(x-1,47,2,i%3===0?15:7);
        if(i%9===0)head.fillText(['N','NE','E','SE','S','SW','W','NW'][((i/9)%8+8)%8],x,33);
      }
      head.globalAlpha=1;head.fillStyle='#95f7f0';head.beginPath();head.moveTo(333,81);head.lineTo(347,81);head.lineTo(340,70);head.fill();
    }
    ctx.clearRect(0,0,360,360);
    ctx.save();ctx.translate(180,180);
    function circle(r,fill,stroke,width=2){
      ctx.beginPath();ctx.arc(0,0,r,0,pi*2);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    circle(159,'rgba(3,18,28,.74)','#b1f0fc66');ctx.clip();
    ctx.save();ctx.rotate(-yaw);
    for(const {x,z,w,d} of blocks){
      if(Math.abs(x-pos.x)>200||Math.abs(z-pos.z)>200)continue;
      ctx.fillStyle='#4a74886b';ctx.strokeStyle='#92d5e342';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.roundRect(x-pos.x-w,z-pos.z-d,w*2,d*2,4);ctx.fill();ctx.stroke();
    }
    circle(82,null,'#aecadb31');circle(149,null,'#b5d3dc2e');
    ctx.fillStyle='#b8eff755';ctx.fillRect(-1,-160,2,320);ctx.fillRect(-160,-1,320,2);
    ctx.restore();
    ctx.fillStyle='#7feafe21';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-79,-150);ctx.lineTo(79,-150);ctx.fill();
    if(dest){
      const a=Math.atan2(dest.x-pos.x,pos.z-dest.z)-yaw;
      const d=Math.min(130,Math.hypot(dest.x-pos.x,dest.z-pos.z));
      ctx.save();ctx.rotate(a);ctx.translate(0,-d);ctx.rotate(pi/4);
      ctx.strokeStyle='#ffc07c';ctx.lineWidth=3.5;ctx.strokeRect(-9,-9,18,18);
      ctx.fillStyle='#ffd599';ctx.fillRect(-4,-4,8,8);ctx.restore();
    }
    ctx.fillStyle='#99fcf8';ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(13,13);ctx.lineTo(0,8);ctx.lineTo(-13,13);ctx.fill();ctx.restore();
    ctx.save();ctx.translate(180,180);ctx.rotate(-yaw);ctx.fillStyle='#d3fcff';
    for(let i=0;i<48;i++){if(i)ctx.fillRect(-1,-168,2,i%4===0?8:4);ctx.rotate(pi/24)}
    ctx.translate(0,-165);ctx.rotate(yaw);ctx.font='bold 23px Arial';ctx.textAlign='center';ctx.fillText('N',0,8);ctx.restore();
  }
  return {choose,curve,gates,draw};
}
