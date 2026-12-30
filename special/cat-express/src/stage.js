import * as T from '../runtime/three.module.js'
import {names,frame,clamp,smooth,blend,clipX,KEY,Z,HALF} from './score.js'
const {sin,cos,PI}=Math,D=1600*85/36,base=new URL('../assets/',import.meta.url)
const textures=async()=>{
 let ts={}
 await Promise.all(names.map(async k=>{const a=await new T.TextureLoader().loadAsync(new URL(k+'.webp',base).href);ts[k]=a;a.premultiplyAlpha=true}))
 function draw(k,w,h,fn){const e=document.createElement('canvas');e.width=w;e.height=h;fn(e.getContext('2d'),w,h);let tx=new T.CanvasTexture(e);tx.premultiplyAlpha=true;ts[k]=tx}
 for(let [name,col] of [['sun','255,187,47'],['shade','10,3,14'],['gold','255,224,132']])draw(name,128,128,(c,w)=>{let g=c.createRadialGradient(64,64,0,64,64,64);for(let [p,v] of [[0,1],[.26,.65],[.65,.193],[1,0]])g.addColorStop(p,'rgba('+col+','+v+')');c.fillStyle=g;c.fillRect(0,0,128,128)})
 draw('beam',512,180,(c,w,h)=>{const a=c.createLinearGradient(0,0,w,0);a.addColorStop(0,'#ffe998e0');a.addColorStop(1,'#f7bc5100');c.fillStyle=a;c.filter='blur(6px)';c.beginPath();c.moveTo(0,76);c.lineTo(500,0);c.lineTo(500,178);c.lineTo(0,104);c.fill()})
 draw('spoke',188,188,(c)=>{c.translate(94,94);c.beginPath();c.arc(0,0,89,0,2*PI);c.fillStyle='#281515';c.fill();for(let i=0;i<8;i++){c.rotate(PI/4);c.fillStyle='#8e4920';c.fillRect(0,-7,81,16);c.fillStyle='#e3a352';c.fillRect(0,-6,79,7);c.fillStyle='#fff1b6';c.fillRect(0,-5,79,2)}
 for(let [r,b,h] of [[80,14,'#78441e'],[83,6,'#df9b4a'],[84,1.8,'#ffedc0'],[22,17,'#d79b4d'],[27,2,'#fff3c0'],[9,13,'#4b2512']]){c.beginPath();c.arc(0,0,r,0,7);c.strokeStyle=h;c.lineWidth=b;c.stroke()}})
 draw('rail',1024,116,(c,w,h)=>{
 function bar(y,j,cols){let g=c.createLinearGradient(0,y,0,y+j);cols.forEach((s,i)=>g.addColorStop(i/(cols.length-1),s));c.fillStyle=g;c.fillRect(0,y,w,j)}
 const steel=['#17152c','#ecb66e','#fff8e1','#ced9e2','#928483','#293149','#694333','#c58452','#23121e']
 bar(9,13,steel)
 for(let i=0;i<16;i++){let x=64*i+2;c.save();c.translate(x,16);c.transform(1,0,.41,1,0,0);c.fillStyle='#36181b';c.fillRect(1,8,37,59);c.fillStyle='#bf7035';c.fillRect(1,4,37,56);c.fillStyle='#f1ae6e';c.fillRect(1,4,5,56);c.fillStyle='#543531';c.fillRect(26,4,12,56);c.restore()}
 bar(44,28,steel);bar(71,14,['#301421','#98531f','#3d211c'])
 for(let x=43;x<w;x+=64){c.fillStyle='#fff6ac';c.beginPath();c.arc(x,76,3.2,0,7);c.fill()}
 })
 ts.rail.wrapS=T.RepeatWrapping
 draw('thread',256,4,c=>{c.fillStyle='#ffc377';c.fillRect(0,0,256,4)})
 return ts
}
const vs=`varying vec2 p; varying vec3 view;
uniform float warp,now;uniform vec3 bend;
void main(){p=uv;vec3 v=position;
 v.x+=warp*.023*sin(uv.y*28.+now*6.);
 v.y+=warp*.033*sin(uv.x*22.+now*3.);
 if(bend.x>0.){
 float x=(uv.x-.5)*bend.x+bend.y;
 v.y-=.0086*bend.z*sin(.00485*x-3.)*24.;
 }
 vec4 s=modelViewMatrix*vec4(v,1.);view=s.xyz; gl_Position=projectionMatrix*s;
}`
const fs=`varying vec2 p;varying vec3 view;
uniform sampler2D pic;
uniform vec3 tone;
uniform float alpha,defocus,focus,scroll,repeatU,exposure,micro,flip;
void main(){
 vec2 uv=p;uv.x=mix(uv.x,1.-uv.x,flip)*repeatU+scroll;
 float h=abs(view.y+.095*view.x)/(-view.z);
 float coc=abs(-view.z-focus)*.001+smoothstep(.049,.149,h)*.84;
 float lev=defocus*micro*coc;
 vec4 c=texture2D(pic,uv,lev);
 if(c.a<.003)discard;
 vec3 rgb=(c.rgb/max(.005,c.a))*tone;
 rgb=rgb*(1.+exposure*vec3(.24,.15,.012))+exposure*vec3(.105,.063,.037);
 gl_FragColor=vec4(rgb,alpha*c.a);
}`
export async function createStage(canvas,W=1280,H=W*9/16){
 const tex=await textures()
 const ren=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,alpha:false,powerPreference:'high-performance'})
 ren.setSize(W,H,false);ren.setClearColor(0x1b0e19);ren.sortObjects=true
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(2*Math.atan(450/D)*180/PI,16/9,10,18000)
 let layers=Z.map(z=>{let a=new T.Group();scene.add(a);return a})
 const plane=new T.PlaneGeometry(),cloth=new T.PlaneGeometry(1,1,94,54),strip=new T.PlaneGeometry(1,1,146,1)
 const cache=[],hits={},css=new T.Vector3(),V=T.Vector3
 let ptr=0,shot,o,ex,mag,floorY,visualT=0
 const gl=ren.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
 function sprite(k,layer,x,y,w,h=0,r=0,a=1,z=0,blur=0,tag=null,flip=0,light=false){
 if(a<=.00001||w<=0)return
 let g=cache[ptr]
 if(!g){
 let U=Object.fromEntries(Object.entries({tone:new V(1,1,1),pic:null,alpha:1,defocus:0,now:0,warp:0,bend:new V(),focus:D+860,scroll:0,repeatU:1,exposure:0,micro:0,flip:0}).map(([s,v])=>[s,{value:v}]))
 let m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:false})
 m.forceSinglePass=true;g=new T.Mesh(plane,m);g.frustumCulled=false;cache.push(g)
 }
 if(g.parent!==layers[layer])layers[layer].add(g)
 g.renderOrder=(4-layer)*500+ptr++;g.visible=true
 let i=tex[k].image,h0=h||w*i.height/i.width
 g.geometry=k==='frame'?cloth:k==='rail'?strip:plane
 g.position.set(x-800,450-y,z)
 g.rotation.set(0,0,-r)
 g.scale.set(w,h0,1)
 const u=g.material.uniforms
 g.material.blending=light?T.AdditiveBlending:T.NormalBlending
 u.flip.value=flip?1:0;u.exposure.value=layer>0?smooth(50.95,57.8,shot.t)*.91:0
 u.tone.value.set(1,1,1);u.pic.value=tex[k];u.alpha.value=a;u.now.value=shot.t
 u.defocus.value=blur*(o.lab?3.7:1);u.micro.value=o.dof===false||ex>.35?0:1;u.focus.value=D+860
 u.warp.value=(k==='frame'&&o.crawl)?1:0
 u.scroll.value=0;u.repeatU.value=1;u.bend.value.set(0,0,0)
 if(tag)hits[tag]=g
 return u
 }
 const glow=(x,y,w,a=1,s='sun',l=2,h=w)=>sprite(s,l,x,y,w,h,0,a,26,0,null,0,true)
 function rail(x,y,w,phase,bend=1,l=2,angle=0){
 let u=sprite('rail',l,x,y,w,64,angle,1,-15)
 u.repeatU.value=w/528;u.scroll.value=phase;u.bend.value.set(w,x,bend)
 }
 function pos(g,xx=0,yy=0){let a=g.localToWorld(new V(xx,yy,0)).project(cam);return [800+800*a.x,450-450*a.y]}
 function draw(time,opts={}){
 o=opts;shot=frame(time,o)
 let {t,p,travel,a,x,y,w,ang,night,bob,pose,tap,turn,cam:zoom,pan,cy,match,roll}=shot
 let mt=travel,focus=shot.focus,px=o.px||0,py=o.py||0
 ptr=0;for(let k of Object.keys(hits))delete hits[k]
 ex=o.ex||0;mag=o.macro?1.36:1
 let hero=o.hero||false
 const S=(b,c)=>smooth(b,c,t),P=(b,c)=>smooth(b,c,p)
 let scale=blend(zoom*mag,1,ex),portrait=o.portrait||false,crop=portrait?clipX(o.crop??focus):800
 const dx=blend(pan+(mag-1)*(x-800)/mag,0,ex),dy=blend(cy+(mag-1)*(y-.38*w-450)/mag,0,ex)
 let rad=ex*32*PI/180
 cam.zoom=1-.54*ex;cam.aspect=16/9
 cam.position.set(sin(rad)*(D+670),ex*225,cos(rad)*(D+670)-670)
 cam.lookAt(0,0,-670);cam.updateProjectionMatrix()
 layers.forEach((l,i)=>{
 let sc=(D-Z[i])/D,depth=Z[i]-(i-1.5)*ex*432
 let m=i===0?1:scale
 l.position.set(sc*((i?(-dx*m):0)+(1-ex)*px*i*9.2),sc*((i?dy*m:0)+(1-ex)*py*i*5.3),depth)
 l.scale.set(sc*m,sc*m,1)
 })
 const backdrop=sprite(night?'night':'table',3,800+sin(mt*.32)*23,447,1810,1018,0,1,-8,.85)
 backdrop.tone.value.set(1,.987,1)
 if(a===1||a===2||t>=48&&t<51){
 let pass=a===1?mt-21:0
 if(a===1){
 sprite('tree',3,1250-39*pass,485,439,0,.008*sin(p),1,33,.85)
 sprite('tree',3,-66-41*pass,540,360,0,-.04,1-ex,34,.7)
 sprite('blocks',3,1882-71*pass,558,203,0,.07,1-ex,36,.6)
 sprite('cloud',3,1118-20*pass,170,306,0,.032*sin(mt*.8),.95,49,.48)
 if(!o.noRef){
 sprite('clip',3,225-35*pass,537,636,0,-.56,1,52,.43)
 sprite('esc',3,o.lab?435:822-83*(t-12),447,518,466,0,o.lab?1:1-S(15.19,17.8),59,.3)
 }
 }else if(a===2){
 let s=S(39.25,41.5)
 sprite('watch',3,1115,470,657,0,-.21,1,18,.53)
 sprite('cloud',3,1101+672*s,258,502,0,-.11,1,45,.64)
 sprite('cloud',3,687-724*s,201,454,0,.07,1,45,.61)
 let sign=sprite('sign',3,1136,271,298,0,.043*sin(3*t),.41+.59*S(40.35,40.48),77,.21)
 if(sign)sign.tone.value.setScalar(.54+.46*S(40.32,40.48))
 glow(1136,278,444,.22*S(40.32,40.55),'sun',3,190)
 sprite('blocks',3,1336,553,230,0,.08,1,83,.41)
 }else{
 sprite('tree',3,140,512,367,0,-.04,1,21,.6)
 sprite('esc',3,828,439,533,504,0,1,34,.22)
 }
 }else{
 let nx=a===0?blend(979,836,S(7.48,11.16)):621
 sprite('blocks',3,a===0?337:1245,529,233,0,-.074,1,45,.53)
 if(a===0){
 sprite('esc',3,1360-61*mt,478,312,304,0,1-S(6.5,9),48,.24)
 sprite('phones',3,nx,blend(414,513,S(8,11.52)),460,435,0,1,72,.23)
 }else{
 sprite('phones',3,456,461,393,374,0,1-S(51.15,53.8),38,.53)
 sprite('esc',3,917+234*S(51,55),480,354,342,0,1,53,.41)
 }
 if(!o.noRef)sprite('clip',3,697,651,730,114,.045,1,75,.4)
 glow(857,363,1340,S(51,57)*.48,'sun',3,786)
 }
 const phase=mt*.57
 const br=P(39.61,42.13)
 if(a===2){
 for(let [xx,yy,ww,rr] of [[1091,638,281,-1],[922,729,188,1],[761,796,191,-1]]){
 sprite('gear',2,xx,yy,ww,ww,rr*(.3+br*3.36+P(33,34)*.39),1,-47,.6,'gear')}
 rail(170,692,1290,0,1)
 rail(1556,684,1116,0,1)
 rail(921,688+(1-br)*66,242,0,0,2,(1-br)*-.59)
 }else{let yy=a===1?686:a===0?709-93*P(7.2,11.66)-49*P(9.47,11.99):694-93*P(48,51)+76*P(51,54.6)
 if(t<51)rail(800,yy,2270,phase,a===1?1:.28)}
 const drift=a===1?P(15,19):0
 if(a===1){
 y=673+24*sin(.00485*x-3)
 ang=.107*cos(.00485*x-3)
 }else if(a===2){y=676+19*sin(.00485*x-3);ang=.075*cos(.00485*x-3)}
 y+=bob
 const dir=o.reverse?-1:1
 const u=(x0,y0)=>[x+dir*w*(x0*cos(ang)-dir*y0*sin(ang)),y+w*(dir*x0*sin(ang)+y0*cos(ang))]
 sprite('shade',2,x,y-1,w*1.24,.116*w,ang,.98,-1)
 sprite('train',2,...u(0,-.326),w,0,ang,1,0,.11,'train',o.reverse)
 for(let [wx,wy] of [[-.24,-.073],[.09,-.076]]){
 let h=u(wx,wy);sprite('spoke',2,...h,.135*w,.135*w,dir*(p*3.36*(1-P(34,35))+P(42.1,48)*18+P(48,51)*4),1,1,.01)}
 let cw=.343*w*(pose==='cat'?1.12:pose==='reach'?1.21:1)
 let [cx,ct]=u(-.027+tap*.259,-.275)
 let ch=cw*tex[pose].image.height/tex[pose].image.width
 let lean=.064*sin(p*3.1)+.028*sin(p*7)+.368*tap
 if(a===2)ct+=80*tap
 sprite('shade',2,cx,ct-.412*ch,cw*1.42,ch*1.25,0,.69,1)
 sprite(pose,2,cx,ct-ch*.484+sin(p*4.6)*2.6,cw,ch,ang+dir*lean,1,3,0,'cat',o.reverse)
 if(pose==='cat'||pose==='look')glow(cx+cw*.339*dir,ct-ch*.593,39,.4+.37*sin(p*6),'gold')
 for(let j of [.348,.455]){
 let [hx,hy]=u(j,-.206)
 sprite('beam',2,hx+dir*w*.249,hy+18,w*.499,w*.15,dir*.162,.256+.128*sin(p*11.3),5,0,null,o.reverse,true)
 glow(hx,hy,.196*w,.6+.17*sin(p*7.7),'sun')}
 if(a===2){
 let b=P(39.25,40.25),fall=clamp((p-39.25)*.81)
 const bx=857+193*b,by=539-96*sin(PI*b)+594*fall*fall
 sprite('ball',2,bx,by,134,134,5*b+.035*sin(p*11),1,19,0,'ball')
 glow(bx-19,by-35,73,.48,'gold')
 }
 if(a===1){
 let pass=mt-21
 sprite('cup',1,212-82*pass,712+8*sin(mt)+137*(1-S(14,20)),527,0,.008*sin(mt),1,0,1.39,'cup')
 sprite('tree',1,1550-126*pass,779,396,0,-.14,1-ex,24,2.01)
 sprite('ball',1,1383-149*pass,807,121,0,-2*p,1,19,1.33)
 }else if(a===2){
 sprite('gear',1,220-(t-32)*17,853,601,601,-br*1.98-.4,1,0,1.31)
 sprite('ball',1,1443,798,184,0,p*.3,1,8,1.13)
 }else{
 sprite('cup',1,a===0?-.5*w-25:1386,741,521,0,.044,1,3,1.43,'cup')
 sprite('gear',1,241,852,332,0,-.18,1,17,1.53)
 }
 for(let i=0;i<23;i++){
 let u=(i*.6180339%1),xx=97+u*1400+19*sin(mt*.83+i),yy=101+(i*134.68%678)+23*sin(mt*.73+i*4.1)
 glow(xx,yy,5+10*(i%3),.42+.28*sin(i+mt*1.43),'gold',1)}
 if(!o.bare){
 sprite('frame',0,800,450,1600,900,0,1,0,0)
 for(let [i,xx] of [206,313,430,557,665,750,953,1065,1171,1300,1404].entries()){
 for(let yy of [125,795])glow(xx,yy,41,.39+.22*sin(mt*5+i+yy),'sun',0)}
 let keyrot=o.keyrot??roll
 sprite('shade',0,1511,452,224,205,0,.91,20)
 sprite('gear',0,...KEY,103,103,-keyrot*.22,1,25)
 sprite('key',0,KEY[0]-sin(keyrot)*27,KEY[1]+cos(keyrot)*27,151,131,keyrot,1,32,0,'key')
 }
 if(ex>.001)for(let j of [1,2,3]){
 for(let h of [0,900])sprite('thread',j,800,h,1600,4,0,.8*ex,98)
 for(let v of [0,1600])sprite('thread',j,v,450,900,4,PI/2,.8*ex,98)}
 for(let i=ptr;i<cache.length;i++)cache[i].visible=false
 ren.render(scene,cam)
 const [fx,fy]=pos(hits.cat,0,.111),ctr=clipX(fx)
 let regions={}
 for(let [k,v] of Object.entries(hits)){let pt=pos(v);regions[k]=[...pt,Math.abs(pos(v,.5,0)[0]-pt[0]),Math.abs(pos(v,0,.5)[1]-pt[1])]}
 return {...shot,focus:ctr,eye:[fx,fy],regions,calls:ren.info.render.calls,triangles:ren.info.render.triangles,angle:ex*32}
 }
 function dispose(){for(let a of [plane,cloth,strip,...Object.values(tex),...cache.map(g=>g.material)])a.dispose();scene.clear();ren.dispose();ren.forceContextLoss()}
 return {draw,dispose,resize:(w,h)=>ren.setSize(w,h,false),gpu,canvas}
}
