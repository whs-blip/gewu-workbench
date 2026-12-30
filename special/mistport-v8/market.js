import * as T from './three.js';
import {makePeople} from './people.js';
import {streetscape} from './streetscape.js';
import {furnishShop} from './shops.js';
import {makeQuay} from './quay.js';

const stores=[
  ['深夜食堂','MIDNIGHT  NOODLES','ramen',0xff5625,'源叔'],
  ['黑胶唱片','SIDE  B   /   RECORDS','vinyl',0x47e5ff,'阿澈'],
  ['花屿花店','BLOOM  ISLAND','florist',0xff87ad,'小满'],
  ['旧城书局','OLD  TOWN  BOOKS','books',0xffba51,'陆先生'],
  ['极光电玩','AURORA   /   ARCADE','arcade',0xda51ff,'阿拓'],
  ['岛屿咖啡','ISLE  COFFEE','coffee',0x52ffbb,'南音']
];
const pi=Math.PI;
const texture=`
  uniform sampler2D atlas;
  vec3 grain(vec2 p,vec2 tile){
    vec2 st=.5*(tile+.012+.976*abs(fract(p*.5)*2.-1.));
    return textureGrad(atlas,st,dFdx(p)*.48,dFdy(p)*.48).rgb;
  }
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  vec3 fogged(vec3 c,float d){return mix(vec3(.062,.176,.213),c,exp(-d*d*.000093));}
  vec3 light(vec2 p){
    if(p.y>11.)return p.x>0.?vec3(1.,.195,.045):vec3(.036,.58,1.);
    if(p.y< -11.)return p.x>0.?vec3(.58,.045,1.):vec3(.046,1.,.59);
    return p.x>0.?vec3(1.,.12,.46):vec3(1.,.42,.067);
  }
`;
function pavement(ground,atlas,water,clock){
  const floors=new T.Group(),reflect={value:0},wet={value:.84};
  ground.add(floors);
  const mat=new T.ShaderMaterial({
    uniforms:{clock,wet,atlas:{value:atlas},shine:reflect,projector:water.projector,reflected:water.reflected},
    vertexShader:`
      varying vec3 wp;varying vec4 mr;
      uniform mat4 projector;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        mr=projector*vec4(wp,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:texture+`
      varying vec3 wp;varying vec4 mr;
      uniform sampler2D reflected;
      uniform float shine,clock,wet;
      float grid(vec2 p){
        vec2 v=abs(fract(p)-.5);
        return smoothstep(.47,.498,max(v.x,v.y));
      }
      void main(){
        vec3 v=cameraPosition-wp;
        float d=length(v);v/=max(d,.001);
        vec2 p=wp.xz+vec2(160.,0.);
        float x=abs(p.x),z=abs(p.y),a=abs(p.y-22.*clamp(round(p.y/22.),-1.,1.));
        vec3 b=grain(p*.29,vec2(1.,0.));
        vec3 m=grain(p*.48,vec2(0.,1.));
        float h=grain(p*.125,vec2(1.,0.)).r;
        float dust=hash(floor(p*74.));
        vec3 col=vec3(.02,.026,.032)+b*.19+m*.08;
        float slick=smoothstep(.066,.33,h+.21*m.r+.27*b.r+wet*.039);
        float puddle=smoothstep(.134,.298,h+.073*m.r+.036*b.r);
        vec3 side=light(p);
        vec3 tint=side*exp(-.072*abs(x-7.)*abs(x-7.)-.02*a*a);
        bool indoor=x>=8.&&x<=20.&&a<=8.;
        if(indoor){
          vec2 board=p*vec2(2.3,.33);
          board.y+=.38*floor(board.x);
          vec3 wood=grain(p*vec2(.51,.12),vec2(1.,1.));
          col=(.028+wood*.76)*(.9-.63*grid(board))*(.78+.45*hash(floor(board)));
          col*=vec3(1.08,.891,.702)+side*.74;
          if(p.x>0.&&p.y< -11.)col=vec3(.039,.021,.086)+grid(p*.96)*side*.31;
          col*=.37+.63*smoothstep(.02,.76,min(8.-a,20.-x));
          slick=.085;
        }else{
          if(x>3.77&&abs(z-11.)>2.36){
            vec2 stone=p*vec2(1.25,1.79);
            stone.x+=floor(stone.y)*.5;
            col=(.041+b*.44+m*.14)*(.84+.38*hash(floor(stone))-.5*grid(stone));
            if(x<3.95)col+=.11;
            if(abs(x-4.4)<.15) col=vec3(.32,.166,.034)*(.74+.24*sin(x*157.))*(1.-.68*grid(p*2.4));
          }else{
            float yellow=step(abs(abs(x-3.38)-.119),.055)+step(abs(z-49.),.09);
            float white=step(x,3.15)*step(abs(z-11.),1.57)*step(.49,fract(p.x*1.84));
            white+=step(x,.058)*step(.56,fract(p.y*.213))*step(2.3,abs(z-11.));
            float r=length(vec2(x-2.52,mod(p.y+6.,17.)-8.5));
            if(r<.39) col=vec3(.052,.059,.068)*(.38+.54*grid(p*22.)+.81*step(.335,r));
            col+=(yellow*vec3(.46,.25,.033)+white*vec3(.29,.36,.363))*(.41+b.r)*smoothstep(.055,.24,dust);
          }
          col*=vec3(.47,.67,.889)+tint*1.28;
          col+=tint*.059;
          float pool=length(vec2(x-4.6,mod(p.y+4.,14.)-7.));
          col+=vec3(.025,.062,.066)*exp(-.16*pool*pool);
          col*=(.61+.27*dust)*(1.-.32*puddle);
          // Recessed curb, contact darkening at the shop footings and car.
          col*=.62+.38*smoothstep(.0,.68,abs(x-7.96)+max(0.,2.-a));
          col*=.52+.48*smoothstep(.0,.22,abs(x-3.78)+max(0.,2.36-abs(z-11.)));
          col*=.31+.69*smoothstep(.55,1.17,length(vec2(x*.48,(p.y-41.)*.31)));
        }
        if(shine>0.&&mr.w>0.){
          vec2 uv=mr.xy/mr.w*.5+.5;
          vec2 wiggle=vec2(b.r-m.r,m.g-b.g)+vec2(dust-.5,hash(floor(p*97.))-.5)*.112;
          float rough=1.04-.67*slick-.294*puddle;
          if(!indoor){
            vec2 cell=p*1.72;
            float phase=fract(hash(floor(cell))+clock*1.69);
            vec2 o=fract(cell)-.5;
            float wave=length(o)-.4*phase;
            float ripple=sin(wave*82.)*exp(-340.*wave*wave)*(1.-phase);
            wiggle+=o*ripple;
            col+=vec3(.077,.163,.198)*slick*max(0.,ripple)*wet;
            wiggle+=.032*vec2(sin(p.y*15.+b.r*23.),cos(p.x*6.+m.r*18.));
          }
          uv+=wiggle*vec2(.046,.154)*rough;
          vec2 dd=rough*vec2(.0029,.013);
          vec3 ref=texture2D(reflected,uv).rgb*.38+.155*(
            texture2D(reflected,uv+dd).rgb+texture2D(reflected,uv-dd).rgb+
            texture2D(reflected,uv-dd*vec2(1.,-1.)).rgb+texture2D(reflected,uv+dd*vec2(1.,-1.)).rgb);
          float fres=pow(1.-max(0.,v.y),2.);
          col+=ref*shine*(indoor?.054+.17*fres:(.072+.32*slick+.28*fres+wet*puddle*.325));
        }
        gl_FragColor=vec4(fogged(col,d),1.);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(45.6,108),mat);
  plane.rotation.x=-pi/2;floors.add(plane);
  return {floors,reflect,wet,height:ground.position.y};
}

function lettering(){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=2048;
  const c=canvas.getContext('2d');
  c.textAlign='center';c.textBaseline='middle';
  stores.forEach(([name,en,,color],i)=>{
    const neon='#'+color.toString(16).padStart(6,'0');
    const x=1024*(i%2),y=336*Math.floor(i/2);
    function border(x,y,w,h){
      c.shadowBlur=0;c.fillStyle='#0c121c';c.fillRect(x,y,w,h);
      c.shadowColor=neon;c.shadowBlur=19;c.lineWidth=6;c.strokeStyle=neon;c.strokeRect(x+13,y+13,w-26,h-26);
    }
    border(x,y,1024,336);
    c.fillStyle=neon;c.font='bold 169px "PingFang SC",sans-serif';
    c.fillText([...name].join(' '),x+512,y+135);
    c.fillStyle='#ffedce';c.font='600 49px Arial';c.fillText(en,x+512,y+264);
    const l=340*i;
    border(l,1024,340,1024);
    c.fillStyle=neon;c.font='bold 206px "PingFang SC",sans-serif';
    [...name].forEach((ch,j)=>c.fillText(ch,l+170,1169+j*238));
  });
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}

// Static surfaces share one indexed batch, including both sides of the canal.
function architecture(root,atlas,facade,poster,clock){
  const p=[],n=[],st=[],paint=[],idx=[];
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
  const color=new T.Color(),v=new T.Vector3();
  function put(g,x,y,z,w,h,d,tint,type,yaw=0,rect){
    const first=p.length/3,a=g.attributes,cs=Math.cos(yaw),sn=Math.sin(yaw);
    color.set(tint);
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i);
      p.push(x+v.x*w*cs+v.z*d*sn,y+v.y*h,z+v.z*d*cs-v.x*w*sn);
      v.fromBufferAttribute(a.normal,i);n.push(v.x*cs+v.z*sn,v.y,v.z*cs-v.x*sn);
      const u=a.uv.getX(i),b=a.uv.getY(i);
      if(rect)st.push((rect[0]+3+u*(rect[2]-6))/2048,1-(rect[1]+3+(1-b)*(rect[3]-6))/2048);
      else st.push(u,b);
      paint.push(color.r,color.g,color.b,type);
    }
    for(const k of g.index.array)idx.push(first+k);
  }
  const steel=0x536069,ink=0x172430,brass=0xd28b46;
  const box=(x,y,z,w,h,d,tint=ink,type=0)=>put(cube,x,y,z,w,h,d,tint,type);
  const label=(x,y,z,w,h,yaw,rect)=>put(plane,x,y,z,w,h,1,0xffffff,3,yaw,rect);
  box(0,-1.4,0,45.6,2.74,108,steel);
  for(const s of [-1,1]){
    for(const y of [.43,1.09]){
      if(s>0)box(0,y,s*53.74,45.3,.084,.1,brass);
      else for(const k of [-1,1])box(k*20.27,y,-53.74,4.54,.084,.1,brass);
      box(s*22.52,y,0,.12,.083,108,steel);
    }
    for(let j=-7;j<=7;j++)if(s>0||Math.abs(j)>=6)box(j*3.17,.57,s*53.74,.12,1.16,.13);
    for(let j=-17;j<=17;j++)box(s*22.52,.57,j*3.14,.12,1.16,.12);
    for(let j=-2;j<=2;j++){
      if(s<0&&Math.abs(j)<2)continue;
      box(j*9,.7,s*53.74,.34,1.5,.34);
      box(j*9,1.49,s*53.74,.29,.19,.29,0xff8b45,-3);
    }
  }
  const colliders=[{x:-160,z:0,w:22.8,d:54,h:1.2},{x:-160,z:0,w:6.6,d:34,h:10.3}];
  stores.forEach(([,,,neon],i)=>{
    const s=i%2?-1:1,z=22-22*Math.floor(i/2),stories=[1,2,2,1,1,2][i];
    const X=(x,y,b,w,h,d,c,m)=>box(s*x,y,z+b,w,h,d,c,m);
    colliders.push({x:-160+s*14,z,w:6.1,d:8.12,h:6.4+stories*10.3});
    X(14,4.82,0,12.4,.29,16.4,steel);
    X(19.96,2.35,0,.21,4.7,16,brass,1);
    for(const k of [-1,1]){
      X(14,2.35,k*7.98,12,4.7,.19,0x9a8c7c);
      X(19.8,2.34,k*7.77,.35,4.68,.36);
      X(8,1.78,k*4.85,.13,3.57,5.96,0x6bcddf,4);
      X(8,.23,k*4.85,.19,.46,5.96);
      for(const u of [1.91,3.9,5.9,7.82])X(8,1.79,k*u,.2,3.58,.12,steel);
      for(const y of [.49,3.19])X(7.89,y,k*4.88,.07,.065,5.86,brass);
      X(7.88,3.29,k*4.88,.06,.036,5.86,neon,-2.4);
      for(let j=0;j<5;j++)X(8.02+(j%2)*.024,1.82,k*(7.15+.142*j),.31,3.64,.085,brass,1);
      X(7.84,1.8,k*7.92,.13,3.61,.083,neon,-3);
      X(7.84,1.8,k*1.96,.067,3.61,.05,neon,-1.5);
      X(8.01,3.69,k*5.87,.8,.15,4.2);
      X(7.54,3.74,k*5.87,.11,.17,4.2,neon,-1.5);
      X(10,2.107,k*7.842,1.504,2.25,.09);
      put(plane,s*10,2.107,z+k*7.78,1.44,2.18,1,0xffffff,5,k<0?0:pi,[i%4*512,Math.floor(i/4)*1024,512,1024]);
    }
    X(8,4.02,0,.33,1.43,15.96,steel);
    X(7.4,4.82,0,2.06,.176,16.28);
    X(6.35,4.83,0,.08,.055,16.1,neon,-1.16);
    X(7.68,3.95,0,.48,1.48,5.56);
    label(s*7.42,3.95,z,5.45,1.414,-s*pi/2,[i%2*1024,Math.floor(i/2)*336,1024,336]);
    for(const y of [4.53,9.11])X(6.6,y,6.77,2.98,.123,.22,steel);
    X(5.84,6.76,6.77,1.56,5.34,.38);
    for(const k of [-1,1])label(s*5.84,6.76,z+6.77+k*.21,1.54,5.3,k<0?pi:0,[i*340,1024,340,1024]);
    X(8.08,3.064,0,.133,.462,3.82);
    X(7.979,2.86,0,.114,.046,3.85,0xffe1a5,-2.91);
    for(let level=0;level<stories;level++){
      const h=5.01+10.3*level;
      X(14,h+5.13,0,11.98,10.29,15.97,0xffffff,2);
      X(14,h+10.28,0,12.43,.32,16.32);
      for(const k of [-1,1]){
        X(7.89,h+5.03,k*7.64,.19,10.46,.17,steel);
        for(let row=0;row<3;row++){
          const base=h+row*3.44;
          X(7.51,base,k*4.14,1.16,.23,6.98,steel);
          for(let j=0;j<19;j++)X(6.96,base+.58,k*(.78+j*.37),.038,1.05,.043);
          X(6.94,base+1.11,k*4.14,.074,.071,6.97,steel);
          if((row+i+level)%3===1)X(7.94,base+.87,k*2.2,.585,1.388,1.56,0x956851,1);
        }
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setIndex(idx);
  for(const [key,a,size] of [['position',p,3],['normal',n,3],['uv',st,2],['finish',paint,4]])g.setAttribute(key,new T.Float32BufferAttribute(a,size));
  const mat=new T.ShaderMaterial({uniforms:{signs:{value:lettering()},building:{value:facade},clock,atlas:{value:atlas},poster:{value:poster}},
    vertexShader:`
      attribute vec4 finish;varying vec4 c;varying vec3 n,p;varying vec2 st;
      void main(){
        p=position;n=normal;c=finish;st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:texture+`
      varying vec4 c;varying vec3 n,p;varying vec2 st;
      uniform sampler2D building,signs,poster;
      uniform float clock;
      void main(){
        vec3 view=cameraPosition-vec3(-160.,1.2,0.)-p;
        float d=length(view);view/=d;
        float k=c.w<0.?c.w:floor(c.w+.5);
        vec3 a=abs(n);
        vec2 q=a.y>.5?p.xz:(a.x>.5?p.zy:p.xy);
        vec3 col=c.rgb;
        vec3 key=light(p.xz);
        float x=abs(p.x),y=p.y;
        float z=abs(p.z-22.*clamp(round(p.z/22.),-1.,1.));
        if(k<0.)col*=-k;
        else if(k==3.)col=texture2D(signs,st).rgb*2.12;
        else if(k==5.)col=texture2D(poster,st).rgb*.87;
        else if(k==4.){
          vec2 cell=st*vec2(160.,9.);
          float r=hash(floor(cell));
          float rain=fract(cell.y+clock*.55+r);
          float glint=pow(1.-abs(dot(n,view)),3.)*.36;
          if(r<.96 || rain>.35)discard;
          col*=glint+.043;
        }else if(k==2.&&a.y<.1){
          vec2 uv=st;
          if(p.x<0.)uv.x=1.-uv.x;
          col=texture2D(building,uv).rgb;
          col*=mix(vec3(.63,1.13,1.32),vec3(2.23,1.53,1.21),smoothstep(.071,.38,col.r));
          col+=key*.089*exp(-.34*abs(y-5.))*(.18+abs(sin(q.x)));
        }else{
          vec3 detail=grain(q*vec2(.35,.227),k==1.?vec2(1.,1.):vec2(1.,0.));
          vec3 surf=col*(.49+detail*1.68);
          float edge=pow(1.-max(0.,dot(view,n)),4.);
          if(x>8.12&&x<20.1&&z<8.1&&y<4.74){
            float spot=pow(max(0.,cos(p.z*1.71)*cos(p.x*2.094)),4.);
            vec3 lamp=vec3(1.,.646,.36)*(.39+.68*spot)+key*.37;
            col=surf*lamp*(.55+.45*a.y+.14*n.x)+detail*lamp*.083;
          }else{
            vec3 amb=vec3(.15,.241,.31)+key*exp(-.32*abs(y-4.8))*.86;
            col=surf*amb*(.78+.41*n.y)+(.012+.086*edge)*amb;
          }
          col*=.44+.56*smoothstep(.0,.36,y);
        }
        gl_FragColor=vec4(fogged(col,d),1.);
      }`
  });
  root.add(new T.Mesh(g,mat));return colliders;
}

export function makeMarket(scene,atlas,water,facade,poster){
  const root=new T.Group(),eye=new T.Vector3(),clock={value:0};
  root.position.set(-160,1.2,0);scene.add(root);
  const deck=pavement(root,atlas,water,clock);
  const colliders=architecture(root,atlas,facade,poster,clock);
  const quay=makeQuay(root,deck,texture,atlas,water,clock);
  colliders.push(...quay.colliders);
  const street=streetscape(root),walls=street.obstacles,interiors=[],loading=[];
  const crew=stores.map(([shop,,style,,name],i)=>{
    const s=i%2?-1:1,z=22-Math.floor(i/2)*22;
    const room=new T.Group();
    root.add(room);room.position.set(s*14,0,z);room.rotation.y=i%2?pi:0;
    const details=furnishShop(room,i);
    loading.push(details.ready);interiors.push(room);
    walls.push({x:s*19.92,z,w:.13,d:8});
    for(const k of [-1,1]){
      walls.push({x:s*14,z:z+7.96*k,w:6,d:.13},{x:s*8,z:z+4.9*k,w:.17,d:3.04});
    }
    for(const o of details.obstacles)walls.push({...o,x:s*(14+o.x),z:z+s*o.z});
    return {x:s*16.65,z,yaw:-s*pi/2,style,shop,name};
  });
  crew.push({x:1.35,z:29,yaw:-.25,style:'courier',shop:'夜班快递员',name:'乔雨'});
  const people=makePeople(root,crew);loading.push(people.ready);
  function free(x,z){
    if(z< -53.21)return quay.free(x,z);
    if(Math.abs(x)>22||Math.abs(z)>53.21||Math.abs(x)<2.09&&Math.abs(z-41)<3.45)return false;
    return !walls.some(o=>Math.abs(x-o.x)<o.w+.274&&Math.abs(z-o.z)<o.d+.274)&&
      !crew.some(a=>(a.x-x)**2+(a.z-z)**2<.51);
  }
  function inside(x,z){
    if(Math.abs(x)<8||Math.abs(x)>20)return -1;
    return crew.findIndex((p,i)=>i<6&&p.x*x>0&&Math.abs(p.z-z)<8);
  }
  function update(time,dt,cam,talking=null){
    eye.copy(cam.position).sub(root.position);
    clock.value=time;
    deck.reflect.value=0;
    root.visible=eye.lengthSq()<225*225;
    if(!root.visible)return null;
    quay.update(time,eye);
    street.update(time,dt,eye);people.update(time,dt,eye,talking);
    for(const room of interiors)room.visible=eye.distanceToSquared(room.position)<44*44;
    return eye.y>0&&eye.y<35&&Math.abs(eye.x)<55&&eye.z<83&&eye.z> -113?deck:null;
  }
  return {colliders,crew,free,inside,deck,quay,update,ready:Promise.all(loading)};
}
