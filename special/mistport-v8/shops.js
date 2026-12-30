import * as T from './three.js';

// All houses share the same decal sheet and the same one-pass material pipeline.
let art;
const VS=`
attribute vec4 paint;
varying vec4 surface; varying vec3 P,N,V; varying vec2 st;
void main(){
 P=position;N=normal;st=uv;surface=paint;
 V=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz)-P;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
}`;
const FS=`
varying vec4 surface;varying vec3 P,N,V;varying vec2 st;
uniform vec3 keyLight,accent;
uniform sampler2D artwork;
vec3 n,v,c;
float gloss;
vec3 bulb(vec3 pos,vec3 col){
 vec3 d=pos-P;
 float a=1./(.74+dot(d,d));d=normalize(d);
 float diff=max(dot(n,d),0.);
 float spec=pow(max(dot(n,normalize(v+d)),0.),gloss);
 return col*(c*diff+vec3(spec*(.005*gloss)))*a;
}
void main(){
 n=normalize(N);v=normalize(V);if(dot(n,v)<0.)n=-n;
 float kind=surface.w;
 c=surface.rgb;
 if(kind>8.){
   gl_FragColor=vec4(texture2D(artwork,st).rgb*(kind-8.),1.);return;
 }
 if(kind<0.){gl_FragColor=vec4(c*(-kind)*(.72+.28*abs(dot(n,v))),1.);return;}
 gloss=21.;
 float y=P.y;
 if(abs(kind-1.)<.1){
   float u=P.x*.4+P.z*.35+y*2.;
   float line=u*116.+sin(u*19.+P.z)*1.74+sin(P.x*11.+u*38.)*.8;
   c*=.92+.12*sin(line)+.11*cos(line*.114);
   gloss=42.;
 }
 if(abs(kind-2.)<.1){gloss=108.;c*=.65;}
 if(abs(kind-3.)<.1){gloss=9.;}
 if(abs(kind-4.)<.1){
   gloss=12.;
   float spine=2.-smoothstep(.0,.013,abs(st.y-.81))-smoothstep(.0,.014,abs(st.y-.16));
   float marking=step(.32,st.y)*step(st.y,.72)*step(.29,st.x)*step(st.x,.71)*step(.48,fract(st.y*19.));
   c=mix(c,vec3(.79,.49,.187),.57*min(1.,spine+marking));
 }
 float x=clamp(floor(P.x*.337+.5),-1.,1.)*2.97;
 float z=clamp(floor(P.z*.276+.5),-1.5,1.5)*3.62;
 vec3 col=c*(vec3(.166,.114,.1)+(.55+.42*n.y)*vec3(.041,.105,.157));
 col+=bulb(vec3(1.1,2.77,clamp(P.z,-1.52,1.52)),keyLight*3.63);
 col+=bulb(vec3(-2.24,3.68,.05),vec3(1.92,1.35,1.18));
 col+=bulb(vec3(4.13,3.13,z),keyLight*2.68+accent*.85);
 col+=bulb(vec3(x,3.16,sign(P.z)*5.22),keyLight*4.51);
 col+=bulb(vec3(-3.66,2.42,sign(P.z)*7.35),accent*2.39);
 float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
 vec3 R=reflect(-v,n);
 vec3 env=vec3(.023,.048,.098)*pow(abs(R.x),6.)+accent*.44*pow(abs(sin(R.z*6.1+R.x)),19.);
 col+=env*(.005*gloss+.6*rim);
 col*=.32+.68*smoothstep(.02,.51,y);
 col+=accent*.026*rim;
 gl_FragColor=vec4(col,1.);
}`;
const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),round=new T.SphereGeometry(1,11,7);
const shapes=new Map();
function cylinder(sides,taper){
 const k=sides+'_'+taper;
 if(!shapes.has(k))shapes.set(k,new T.CylinderGeometry(taper,1,1,sides));
 return shapes.get(k);
}
const wood=0x7b442d,oak=0xb77b48,brass=0xd09355,ink=0x14151b,steel=0x71818a,
 porcelain=0xfbe3bc,leaf=0x35654a,scarlet=0xaf2631,teal=0x13564f;
const keys=[0xffbd88,0xffbe87,0xffeed9,0xffc18b,0x9f9dff,0xffd59b];
const neon=[0xff5626,0x41d5ee,0xff81a2,0xffb255,0xf446ab,0xffb052];
const titles=[0xbb2823,0x07535c,0x386759,0x582828,0x39204d,0x114843];

export function furnishShop(parent,index){
 let seed=12313+index*313;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const pick=a=>a[Math.floor(rand()*a.length)];
 const warm=keys[index],glow=neon[index],theme=titles[index],tau=2*Math.PI;
 const pos=[],norm=[],paints=[],uv=[],indices=[],obstacles=[],shadow=[],offsets=[],tri=[];
 const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1);
 const spin=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a),toFront=spin(axisZ,Math.PI/2);
 const colors=new Map(),S=new T.Vector3(),A=new T.Vector3(),W=new T.Matrix4(),M=new T.Matrix4(),N=new T.Matrix3();
 const upright=new T.Quaternion(),face=spin(Y,-Math.PI/2);
 function at(x,z,angle,fn){
   const old=W.clone();W.multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,0,z));
   fn();W.copy(old);
 }
 function add(g,x,z,y,w,d,h,color,type=0,q=upright,tile){
   if(!colors.has(color))colors.set(color,new T.Color(color));
   const c=colors.get(color),m=M.compose(A.set(x,y,z),q,S.set(w,h,d)).premultiply(W).elements,l=N.getNormalMatrix(M).elements;
   const p=g.attributes.position.array,n=g.attributes.normal.array,t=g.attributes.uv.array,base=pos.length/3;
   for(let i=0,j=0;i<p.length;i+=3,j+=2){
     const a=p[i],b=p[i+1],f=p[i+2],r=n[i],s=n[i+1],k=n[i+2];
     pos.push(a*m[0]+b*m[4]+f*m[8]+m[12],a*m[1]+b*m[5]+f*m[9]+m[13],a*m[2]+b*m[6]+f*m[10]+m[14]);
     norm.push(r*l[0]+s*l[3]+k*l[6],r*l[1]+s*l[4]+k*l[7],r*l[2]+s*l[5]+k*l[8]);
     paints.push(c.r,c.g,c.b,type);
     if(tile)uv.push((tile[0]+.013+t[j]*(tile[2]-.026))/8,1-(tile[1]+.987-t[j+1]*.974)/8);
     else uv.push(t[j],t[j+1]);
   }
   const idx=g.index.array;
   for(let i=0;i<idx.length;i++)indices.push(base+idx[i]);
 }
 function box(x,z,y,w,d,h,c,k=0,q){add(cube,x,z,y,w,d,h,c,k,q)}
 function disc(x,z,y,r,h,c,k=0,n=13,t=1,q){add(cylinder(n,t),x,z,y,r,r,h,c,k,q)}
 function ball(x,z,y,r,c,k=0,height=r,depth=r,q){add(round,x,z,y,r,depth,height,c,k,q)}
 function rod(a,b,r,c,k=0){
   const v=new T.Vector3(b[0]-a[0],b[2]-a[2],b[1]-a[1]),h=v.length();
   disc((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,h,c,k,6,1,new T.Quaternion().setFromUnitVectors(Y,v.normalize()));
 }
 function sign(x,z,y,w,h,tile,strength=1.35){
   const t=tile===-1?[0,index,4]:tile===-2?[4,index,2]:tile<12?[6+tile%2,Math.floor(tile/2),1]:[(tile-12)%8,6+Math.floor((tile-12)/8),1];
   add(quad,x,z,y,w,1,h,porcelain,8+strength,face,t);
 }
 function block(x,z,w,d){
   const p=new T.Vector3(x,0,z).applyMatrix4(W);
   if(Math.abs(W.elements[0])<.5)[w,d]=[d,w];
   x=p.x;z=p.z;w*=.5;d*=.5;
   obstacles.push({x,z,w,d});
   const j=shadow.length/3;
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     shadow.push(x+a*(w+.26),.014,z+b*(d+.26));offsets.push(a*(w+.26),b*(d+.26),w,d);
   }
   tri.push(j,j+1,j+2,j,j+2,j+3);
 }
 function pendant(x,z,y,red=false){
   disc(x,z,(4.66+y)/2,.014,4.66-y,ink,0,7);
   disc(x,z,4.631,.153,.099,brass,2);
   if(red){
     ball(x,z,y,.237,0xff4021,-1.94,.409);
     for(let i=-5;i<=5;i++)disc(x,z,y+i*.066,.243*Math.sqrt(1-i*i*.026),.013,0x72111b,0,16);
     for(let s of [-1,1])disc(x,z,y+s*.385,.123,.084,ink);
   }else{
     disc(x,z,y+.19,.07,.166,brass,2);
     disc(x,z,y+.032,.296,.269,index===3?leaf:theme,2,18,.3);
     disc(x,z,y-.103,.302,.023,brass,2,18);
     ball(x,z,y-.121,.129,warm,-2.6,.113);
   }
 }
 function wine(x,z,y){
   const col=pick([0x2c4b41,0x5f2916,0x215961,0x642c28]),h=.17+rand()*.131;
   disc(x,z,y+h*.5,.054,h,col,2,9);disc(x,z,y+h+.024,.054,.049,col,2,9,.42);
   disc(x,z,y+h+.093,.022,.113,col,2,8);disc(x,z,y+h+.15,.025,.031,brass,2,8);
   disc(x,z,y+h*.436,.055,.092,pick([porcelain,scarlet,oak,0xd69742]),0,9);
 }
 function bowl(x,z,y){
   disc(x,z,y+.067,.096,.129,porcelain,0,18,1.81);disc(x,z,y+.131,.171,.008,0xa35518,0,18);
   for(let i=0;i<3;i++)disc(x+.059,z-.068+i*.064,y+.138,.04,.013,leaf,0,7);
   ball(x-.043,z+.015,y+.145,.058,porcelain,0,.013,.044);disc(x-.04,z+.018,y+.159,.024,.009,0xff9d25);
   for(const s of [-1,1])rod([x-.115,z-.097,y+.174],[x+.198,z-.069+s*.013,y+.206],.007,oak);
 }
 function cup(x,z,y){
   disc(x,z,y+.008,.121,.017,porcelain);disc(x,z,y+.065,.061,.107,porcelain,0,12,1.34);
   disc(x,z,y+.119,.077,.003,0x58311e);
   for(let k=0;k<3;k++)disc(x-.016+k*.016,z,y+.122,.028-k*.004,.003,0xeab882,0,11);
   for(let k=0;k<3;k++)rod([x,z+.063+Math.sin(k*1.05)*.049,y+.1-k*.023],[x,z+.063+Math.sin((k+1)*1.05)*.049,y+.077-k*.023],.009,porcelain);
 }
 function stool(x,z,h,c){
   block(x,z,.55,.55);disc(x,z,.033,.247,.063,ink);disc(x,z,h*.46,.047,h*.89,brass,2);
   disc(x,z,h-.109,.28,.061,brass,2);disc(x,z,h-.052,.283,.106,c,3,17);
 }
 function book(x,z,y,i){
   const t=.061+rand()*.033,h=.259+.175*rand();
   box(x+(rand()-.5)*.039,z,y+.5*h,.235,t,h,pick([0x77323a,0x3d5358,0xab562a,0x917142,0x263548,0xa68464,0xb2b39b,0x215142]),4,i%13===0?spin(X,.121):upright);
 }
 // Rich flower heads and arching, two-sided leaves share the static batch.
 function petal(x,z,y,a,r,h,w,c){
   const j=pos.length/3,C=new T.Color(c),u=Math.cos(a),v=Math.sin(a);
   for(const [t,s,l] of [[0,0,0],[.56,1,.07],[.56,0,-.06],[.56,-1,.07],[1,0,.21]]){
     const X=x+u*r*t-v*w*s,Z=z+v*r*t+u*w*s;
     pos.push(X,y+t*h+l*r,Z);norm.push(-u*h/r-v*s*.62,1,-v*h/r+u*s*.62);
     const m=.55+t*.68;paints.push(C.r*m,C.g*m,C.b*m,3);uv.push(t,s);
   }
   for(const i of [0,1,2,0,2,3,2,1,4,2,4,3])indices.push(j+i);
 }
 function flowers(x,z,y,r,hue,large=false){
   const h=r*1.61;
   disc(x,z,y+h*.5,r*.724,h,pick([0x945543,0x206055,0xe7c5a2,0x384148]),0,12,1.33);
   disc(x,z,y+h,r,.055,brass,2,12);disc(x,z,y+h+.032,r*.928,.016,0x392217);
   for(let i=0;i<(large?22:12);i++){
     let a=i*2.4;
     petal(x,z,y+h,a,r*(.62+rand()*1.29),r*(large?3.63:1.91)*rand(),r*.39,pick([leaf,0x4e8f59,0x7fa651,0x21553d]));
   }
   if(!hue)return;
   for(let i=0;i<(large?11:7);i++){
     const a=i*2.4,U=x+Math.cos(a)*r*1.18,V=z+Math.sin(a)*r*1.18,Y=y+h+r*(.95+rand()*(large?3:1.24));
     rod([x,z,y+h],[U,V,Y],.008,leaf);
     const color=rand()>.71?0xffebaf:hue;
     for(let k=0;k<7;k++)petal(U,V,Y,k*.899+a,r*.43,r*(.13+.27*rand()),r*.165,color);
     disc(U,V,Y+r*.099,r*.106,r*.083,0xffbe56,0,7);
   }
 }
 // Counter, till, backlit fascia, and backbar signage.
 block(1.65,0,1.03,4);
 box(1.65,0,.483,.919,3.971,.966,index===4?ink:theme,1);
 box(1.65,0,.989,1.043,4.048,.092,index===4?ink:index===2?oak:wood,1);
 for(let s of [.084,.908])box(1.157,0,s,.072,4,.039,index===4?glow:brass,index===4?-2:2);
 for(let i=-17;i<=17;i++)box(1.171,.11*i,.499,.059,.029,.78,index===4?0x383956:index===0?oak:wood,1);
 box(1.083,0,.506,.131,1.382,.68,ink);sign(1.011,0,.506,1.346,.643,-2,1.13);
 box(1.757,1.476,1.076,.375,.47,.078,ink);
 box(1.765,1.476,1.246,.058,.456,.303,ink,0,spin(axisZ,.205));
 box(1.725,1.476,1.239,.015,.42,.223,0x257579,-.74,spin(axisZ,.205));
 for(let j=0;j<4;j++)box(1.704,1.398,1.277-.03*j,.024,.189,.009,0x99ffee,-1.28);
 box(5.501,0,3.454,.275,5.52,1.536,ink,1);sign(5.356,0,3.454,5.432,1.371,-1,1.91);
 for(let s of [-1,1])box(5.336,0,3.454+s*.729,.046,5.56,.036,glow,-1.5);
 if(index!==4)for(const z of [-2.262,2.262])pendant(1.646,z,2.812,index===0);
 for(const s of [-1,1]){
   box(0,s*7.674,4.358,11.71,.143,.172,index===4?ink:wood,1);
   box(0,s*7.568,4.314,11.7,.032,.046,glow,-1.29);
   if(index!==4)for(const x of [-3.47,-.25,3.94])pendant(x,s*5.307,3.024,index===0);
 }
 function casework(x,z,length,levels,content){
   const pitch=content==='books'?.518:.644;
   const h=.24+levels*pitch;block(x,z,.654,length);
   box(x+.285,z,h/2,.091,length,h,ink);
   for(let s of [-1,1])box(x,z+s*length*.49,h*.5,.634,.083,h,wood,1);
   for(let j=0;j<=levels;j++){
     let y=.203+j*pitch;
     box(x,z,y,.644,length,.08,wood,1);
     box(x-.332,z,y,.026,length,.021,brass,2);
     if(j===levels)break;
     if(j%2===1||content!=='books')box(x-.246,z,y+pitch-.054,.041,length-.137,.035,warm,-.72);
     const count=Math.floor((length-.177)/(content==='books'?.101:content==='wine'?.219:.522));
     for(let i=0;i<count;i++){
       const Z=z+((i+.5)/count-.5)*(length-.168);
       if(content==='books')book(x-.111,Z,y+.04,i);
       else if(content==='wine')wine(x-.081,Z,y+.04);
       else if(content==='vinyl'){
         box(x-.121,Z,y+.283,.043,.482,.482,ink);
         sign(x-.151,Z,y+.283,.474,.474,pick([0,1,2,3,4,5,6,7,10,11,12,13,14,15,16,17,18,19,20,21,22,23]),.84);
       }else flowers(x-.044,Z,y+.042,.144,pick([0xffce4f,0xf74e77,0xefa3bf,0xb59de3]));
     }
   }
 }
 if(index===0||index===5){
   const cafe=index===5;
   for(const s of [-1,1]){
     casework(5.36,s*4.071,2.45,5,'wine');
     block(5.217,s*1.396,1.11,2.786);
     box(5.217,s*1.396,.52,1.11,2.786,1.04,teal,1);
     box(5.217,s*1.396,1.072,1.206,2.79,.09,steel,2);
     box(5.27,s*1.398,2.413,1.234,2.77,.147,wood,1);
     box(4.671,s*1.398,2.32,.046,2.7,.041,warm,-1.6);
     for(let j=0;j<9;j++){
       let z=s*(.19+j*.297);
       disc(5.05,z,2.568,.081,.146,pick([porcelain,teal,scarlet]));
       disc(5.05,z,2.646,.084,.018,brass,2);
     }
     if(cafe){
       // Espresso group, pressure dials, steam wands and hopper.
       box(5.25,s*1.382,1.523,.492,1.675,.733,teal,2);
       box(4.943,s*1.382,1.749,.405,1.71,.281,steel,2);
       box(4.972,s*1.382,1.197,.544,1.716,.09,ink);
       for(let j=-1;j<=1;j++){
         const Z=s*1.382+j*.47;
         disc(4.72,Z,1.741,.091,.056,porcelain,0,14,1,toFront);
         rod([4.684,Z,1.741],[4.684,Z+.031,1.8],.009,ink);
         disc(4.878,Z,1.58,.088,.149,brass,2);
         cup(4.885,Z,1.239);
         rod([4.874,Z,1.55],[4.642,Z+.14,1.493],.018,ink);
       }
       if(s===1){
       box(1.601,-1.01,1.07,.846,1.554,.074,porcelain);
       for(let n=0;n<2;n++){
         let y=1.109+n*.267;
         box(1.601,-1.01,y,.854,1.533,.025,steel,2);
         for(let i=0;i<5;i++)for(let j=0;j<2;j++){
           let x=1.389+j*.391,z=-1.58+i*.284;
           if(n===0){
             disc(x,z,y+.073,.113,.121,0xb77533);
             disc(x,z,y+.139,.115,.015,porcelain);ball(x,z,y+.175,.041,scarlet);
           }else{
             for(let a=-2;a<=2;a++)ball(x+a*.052,z+.013*a*a,y+.067,.044,0xd18c38,3,.063-.007*Math.abs(a),.088-.009*Math.abs(a));
           }
         }
       }
       for(let u of [-1,1])for(let v of [-1,1])box(1.601+u*.406,-1.01+v*.744,1.383,.025,.025,.56,brass,2);
       box(1.601,-1.01,1.672,.888,1.569,.047,wood,1);box(1.211,-1.01,1.631,.032,1.51,.027,warm,-1.98);}
     }else{
       for(let k=0;k<3;k++){
         let Z=s*(.445+.886*k);
         disc(5.148,Z,1.341,.297,.446,steel,2,17);disc(5.148,Z,1.565,.315,.035,ink);
         disc(5.148,Z,1.597,.071,.057,brass,2);disc(5.148,Z,1.133,.342,.047,0xff4923,-1.37);
         rod([5.122,Z,1.831],[5.122,Z,2.332],.018,brass);
         disc(5.122,Z,1.928,.166,.057,steel,2,15,1,toFront);
       }
       bowl(1.451,s*.889,1.035);wine(1.851,s*.819,1.035);
     }
     for(const x of [-3.466,-.244,3.407]){
       const z=s*5.36;
       if(cafe){
         block(x,z,1.31,1.31);disc(x,z,.416,.06,.801,brass,2);disc(x,z,.041,.349,.078,ink);
         disc(x,z,.828,.693,.089,oak,1,25);disc(x,z,.802,.7,.031,brass,2,25);
         cup(x-.351,z,.877);cup(x+.355,z,.877);flowers(x,z,.877,.103,0xeb4b7f);
         for(let u of [-1,1]){stool(x,z+u*1.056,.479,teal);box(x,z+u*1.276,.697,.511,.089,.554,teal,3)}
       }else{
         block(x,z,1.497,2.974);box(x,z,.734,1.535,1.174,.109,wood,1);
         for(const u of [-1,1]){
           let Z=z+u*1.096;
           box(x,Z,.26,1.561,.606,.521,scarlet,3);box(x,Z+u*.266,.823,1.571,.143,.71,scarlet,3);
           box(x,Z+u*.346,.823,1.567,.033,.634,wood,1);
           for(let i=-6;i<=6;i++)box(x+i*.115,Z+u*.376,.823,.03,.028,.628,oak,1);
           for(let i=-4;i<=4;i++)box(x+i*.169,Z+u*.185,.838,.158,.076,.607,scarlet,3);
           box(x,Z+u*.266,1.18,1.564,.181,.042,oak,1);
           box(x+u*.569,z,.349,.131,.947,.708,ink);
           bowl(x+u*.267,z+u*.281,.79);
         }
         wine(x-.536,z,.792);
       }
     }
   }
   if(!cafe)for(let s of [-1,1])stool(1.587,s*2.37,.696,scarlet);
   else for(const s of [-1,1]){
     at(-.16,s*7.46,-s*Math.PI/2,()=>{
       box(.09,0,2.15,.25,9.871,1.493,teal,1);
       for(let i=-2;i<=2;i++){
         const z=i*1.918;
         box(-.068,z,2.142,.081,1.845,1.154,brass,2);
         sign(-.114,z,2.142,1.766,1.068,i===0?-2:[3,5,1,6,7][i+2],.688);
       }
       box(-.038,0,2.84,.165,9.89,.071,warm,-.54);
     });
   }
 }
 if(index===1){
   const record=(x,z,y,r,c)=>{
     disc(x,z,y,r,.056,ink,2,39,1,toFront);
     for(let i=0;i<5;i++)disc(x-.032-i*.012,z,y,r*(.908-.1*i),.011,i%2?ink:0x31303e,2,39,1,toFront);
     disc(x-.092,z,y,r*.371,.034,c,0,32,1,toFront);
     disc(x-.124,z,y,r*.045,.043,ink,0,9,1,toFront);
   };
   record(5.261,0,1.476,.979,glow);
   for(const s of [-1,1]){
     const z=s*1.92;
     block(5.26,z,.901,1.121);box(5.26,z,1.284,.901,1.121,2.566,wood,1);
     box(4.786,z,1.284,.087,1.02,2.491,ink);
     for(const [y,a] of [[.615,.416],[1.598,.417],[2.225,.146]])record(4.704,z,y,a,oak);
     casework(5.336,s*4.387,3.12,5,'vinyl');
     at(0,s*7.41,-s*Math.PI/2,()=>casework(0,0,8.66,5,'vinyl'));
     for(let j=0;j<3;j++){
       const x=-3.91+2.57*j,Z=s*4.01;
       block(x,Z,1.36,2.31);box(x,Z,.476,1.36,2.31,.944,wood,1);
       for(let k=-1;k<=1;k++){
         const q=Z+k*.741;
         for(let l=0;l<13;l++)box(x-.347+l*.065,q,1.092+.047*rand(),.035,.603,.547,pick([teal,scarlet,ink,oak,porcelain]),0,spin(axisZ,-.144));
         sign(x-.444,q,1.181,.631,.554,pick([0,1,2,3,5,7,15,14,10,13]),1.219);
       }
       box(x-.618,Z,.953,.126,2.31,.189,oak,1);
       box(x-.692,Z,.901,.026,2.31,.02,glow,-1.3);
       for(let side of [-1,1]){
         at(x,Z+side*1.169,-side*Math.PI/2,()=>{
           box(0,0,.47,.044,1.358,.94,teal,1);
           sign(-.031,0,.471,.857,.802,pick([1,2,3,5,7,10,17,23]),.878);
         });
       }
     }
     box(1.582,s*.713,1.091,.791,.913,.112,ink);
     disc(1.578,s*.716,1.154,.337,.027,steel,2,27);disc(1.578,s*.716,1.178,.313,.018,ink,2,27);
     disc(1.578,s*.716,1.196,.091,.015,s>0?glow:scarlet);disc(1.578,s*.716,1.23,.013,.071,brass);
     rod([1.81,s*.716+.34,1.228],[1.496,s*.716+.16,1.233],.021,brass,2);
   }
 }
 if(index===2){
   const blooms=[0xff5b74,0xfabd32,0xfa749a,0xbaa2ff,0xff7733,0x98cdef];
   for(const s of [-1,1]){
     block(5.23,s*3.41,1.04,6.72);box(5.23,s*3.41,.476,1.04,6.72,.95,theme,1);
     for(let j=0;j<8;j++)flowers(5.144,s*(.431+j*.842),.955,.284,pick(blooms),true);
     for(let i=0;i<3;i++){
       const x=-3.89+i*2.977,z=s*5.42;
       block(x,z,2.028,3.842);
       for(let k=0;k<3;k++){
         const h=.252+k*.383,Z=z+s*(k-1)*1.191;
         box(x,Z,h*.5,1.973,1.207,h,k%2?wood:teal,1);
         box(x,Z,h,1.995,1.214,.035,brass,2);
         for(let j=-1;j<=1;j++)flowers(x+j*.631,Z,h+.021,.226,pick(blooms),true);
       }
     }
     for(let i=0;i<6;i++){
       const x=-4.23+i*1.709,z=s*3.178,y=2.716+rand()*.641;
       for(let k of [-1,1])rod([x,z+k*.178,y+.187],[x,z,4.65],.009,brass);
       flowers(x,z,y,.194,pick(blooms));
     }
     flowers(1.644,s*.876,1.035,.183,pick(blooms));
     flowers(-4.714,s*2.589,0,.396,0,true);block(-4.714,s*2.589,.881,.881);
   }
 }
 if(index===3){
   for(let s of [-1,1]){
     for(let j=-1;j<=1;j++)at(j*3.42,s*7.38,-s*Math.PI/2,()=>casework(0,0,3.394,7,'books'));
     casework(5.379,s*4.584,3.412,7,'books');casework(5.379,s*1.394,2.767,4,'books');
     for(let x of [-2.57,1.915]){
       const z=s*4.692;
       block(x,z,2.973,1.537);box(x,z,.832,2.973,1.537,.147,wood,1);
       for(let k of [-1,1]){
         box(x+k*1.201,z,.415,.214,1.268,.813,wood,1);
         stool(x+k*.74,z-s*1.146,.506,0x69372b);
         for(let j=0;j<5;j++){
           box(x+k*.914+.069*rand(),z,.938+j*.071,.439,.582,.067,pick([scarlet,oak,ink,teal]),0,spin(Y,.204*rand()));
           box(x+k*.932,z,.949+j*.071,.427,.586,.041,porcelain);
         }
       }
       disc(x,z,.936,.165,.058,brass,2);disc(x,z,1.182,.022,.47,brass,2);
       disc(x,z,1.409,.128,.479,leaf,2,15,1,toFront);box(x,z,1.307,.393,.166,.07,warm,-1.724);
     }
     for(let i=0;i<6;i++)box(1.594,s*.985,1.058+i*.052,.375,.457,.046,pick([oak,scarlet,teal]),0,spin(Y,.163*rand()));
   }
 }
 if(index===4){
   const colors=[0x49edff,0xff368e,0xe775ff,0xfea464];
   function machine(z,i){
     let col=colors[i%4];
     box(0,z,.514,1.017,1.131,1.018,ink);
     box(.12,z,1.541,.755,1.078,1.132,0x1c1a32);
     box(0,z,2.137,1.049,1.123,.308,ink);
     sign(-.531,z,2.14,1.042,.248,-2,1.79);
     sign(-.269,z,1.535,.924,.829,pick([8,9,24,25,26,27]),2.);
     for(let k of [-1,1]){
       box(.064,z+k*.531,1.114,.972,.069,2.221,0x372e59);
       box(-.449,z+k*.531,1.116,.037,.031,2.244,col,-2.);
       box(-.564,z+k*.166,.657,.048,.143,.216,steel,2);
       box(-.597,z+k*.166,.667,.034,.086,.024,col,-1.7);
     }
     box(-.535,z,.984,.423,1.173,.138,0x343549);
     box(-.759,z,1.027,.026,1.167,.026,col,-2.1);
     for(let j=-1;j<=1;j++)disc(-.571,z+.214+j*.104,1.067,.044,.032,colors[j+1],-1.85);
     disc(-.54,z-.313,1.124,.016,.163,steel);ball(-.54,z-.313,1.218,.069,scarlet,-1.);
     stool(-1.29,z,.664,i%2?theme:teal);
   }
   for(const s of [-1,1]){
     at(0,s*6.946,-s*Math.PI/2,()=>{
       block(0,0,1.48,10.45);
       for(let j=0;j<8;j++)machine((j-3.5)*1.304,j);
     });
     at(1.56,s*3.1,0,()=>{block(0,0,1.48,1.25);machine(0,s+2)});
     for(let j=0;j<4;j++){
       const z=s*(1.05+j*1.877);
       box(0,z,4.478,11.453,.082,.084,colors[j],-2.231);
       box(5.677,z,2.34,.111,.083,4.359,colors[j],-2.08);
     }
     box(1.61,s*.804,1.08,.729,.947,.089,ink);
     for(let i=0;i<7;i++)disc(1.624,s*.801+(i-3)*.126,1.136,.051,.04,colors[i%4],-2.2);
   }
   for(let i=0;i<5;i++)for(let j=0;j<7;j++)if(['0011100','0111110','1101011','1111111','0101010'][i][j]==='1')
     box(5.277,(j-3)*.319,2.2-i*.335,.222,.307,.316,glow,-1.66);
 }
 const geom=new T.BufferGeometry();
 for(const [name,a,n] of [['position',pos,3],['normal',norm,3],['paint',paints,4],['uv',uv,2]])geom.setAttribute(name,new T.Float32BufferAttribute(a,n));
 geom.setIndex(indices);
 const uniforms={artwork:{value:null},keyLight:{value:new T.Color(warm)},accent:{value:new T.Color(glow)}};
 const mat=new T.ShaderMaterial({uniforms,vertexShader:VS,fragmentShader:FS,side:T.DoubleSide});
 parent.add(new T.Mesh(geom,mat));
 if(!art)art=new T.TextureLoader().loadAsync(new URL('./shops.jpg',import.meta.url).href).then(tex=>{
   tex.label='shops';tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
 });
 const ready=art.then(tex=>{uniforms.artwork.value=tex});
 const ground=new T.BufferGeometry();
 ground.setAttribute('position',new T.Float32BufferAttribute(shadow,3));
 ground.setAttribute('bounds',new T.Float32BufferAttribute(offsets,4));ground.setIndex(tri);
 parent.add(new T.Mesh(ground,new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`attribute vec4 bounds;varying vec4 b;void main(){b=bounds;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec4 b;void main(){vec2 q=abs(b.xy)-b.zw;gl_FragColor=vec4(.002,.001,.001,.87*(1.-smoothstep(-.15,.257,max(q.x,q.y))));}`
 })));
 return {obstacles,ready};
}
