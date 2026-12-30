import * as T from 'three';

const {cos,sin,PI,max,min}=Math,TAU=2*PI,V=(...a)=>new T.Vector3(...a);
function joint(parent,name,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);g.name=name;parent?.add(g);return g
}

// Build the garments as shaped rings in each joint's local frame. Braid,
// stitches and forged wire share an indexed buffer with their parent part.
function part(parent,name,tile='',metal=0,rough=.74){
 const pos=[],rgb=[],uv=[],indices=[];
 function sheet(cols,rows,at,color,us=1,vs=1){
   const first=pos.length/3;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
     const u=i/cols,v=j/rows,id=pos.length/3;
     const p=at(u,v),tint=typeof color==='function'?color(u,v):color;
     const c=new T.Color(tint);c.multiplyScalar(.967+.033*cos(83*i+52*j));
     pos.push(...p);rgb.push(c.r,c.g,c.b);uv.push(u*us,v*vs);
     if(i&&j){const q=id-cols-2;indices.push(q,q+1,id,q,id,id-1)}
   }
 }
 function robe(rows,color,pleat=0,n=24){
   sheet(n,rows.length-1,(u,v)=>{
     const [y,w,d,z=0,x=0]=rows[Math.round(v*(rows.length-1))],a=u*TAU;
     const f=1+pleat*(.57*sin(a*8+.73*v)+.27*cos(15*a+v)+.16*sin(a*4-v));
     return [x+w*f*sin(a),y,z+d*f*cos(a)]
   },color,2,1)
 }
 function oval(x,y,z,w,h,d,color,n=14){
   sheet(n,9,(u,v)=>{
     const a=TAU*u,b=(v-.5)*3.119;
     return [x+w*cos(b)*sin(a),y+h*sin(b),z+d*cos(b)*cos(a)]
   },color)
 }
 function wire(fn,r,c,steps=18,sides=5){
   const spine=Array.from({length:steps+1},(_,i)=>V(...fn(i/steps)));
   let lateral=V(0,1,0);
   const frames=spine.map((p,i)=>{
     const tan=spine[min(steps,i+1)].clone().sub(spine[max(0,i-1)]).normalize();
     if(Math.abs(tan.dot(lateral))>.975)lateral=V(1,0,0);
     const across=new T.Vector3().crossVectors(tan,lateral).normalize();
     lateral=new T.Vector3().crossVectors(across,tan).normalize();
     return [lateral,across]
   });
   sheet(sides,steps,(u,t)=>{
     const j=Math.round(t*steps),[a,b]=frames[j];
     return spine[j].clone().addScaledVector(a,r*cos(TAU*u)).addScaledVector(b,r*sin(TAU*u)).toArray()
   },c)
 }
 function ring(x,y,z,w,d,r,c){wire(u=>[x+w*sin(TAU*u),y,z+d*cos(TAU*u)],r,c,32,6)}
 function finish(){
   const g=new T.BufferGeometry();
   for(const [key,buffer,size] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])
     g.setAttribute(key,new T.Float32BufferAttribute(buffer,size));
   g.setIndex(indices);g.computeVertexNormals();
   const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:metal,roughness:rough,side:T.DoubleSide});
   mat.userData.tile=tile;mat.name='Cloth_'+name;
   const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
   return mesh
 }
 return {robe,oval,wire,ring,sheet,finish}
}
const linen=0xbf7944,rust=0x8f341b,trim=0xffc978,ink=0x282022,leather=0x533121,blue=0x255359;
function greaves(pelvis,sign,id){
 const upper=joint(pelvis,'Hip'+id,sign*.085,0,0),lower=joint(upper,'Knee'+id,0,-.285);
 const foot=joint(lower,'Ankle'+id,0,-.27);
 let a=part(upper,'Breeches'+id,'linen');
 a.robe([[-.312,.03,.043,.008],[-.287,.066,.069,.009],[-.24,.077,.093],[-.215,.069,.087],[-.188,.078,.087],[-.115,.086,.11],[-.06,.092,.106],[.026,.08,.092]],0x3a3434,.07);
 a.finish();
 a=part(lower,'Gaiter'+id);
 a.robe([[-.285,.048,.056],[-.252,.057,.067],[-.197,.053,.054],[-.12,.064,.072,-.008],[-.06,.066,.07],[-.042,.062,.062],[0,.062,.064],[.026,.044,.048]],leather,.05);
 for(let i=0;i<7;i++){
   const w=.058+.0018*i;
   a.wire(t=>[w*sin(TAU*t),-.238+.029*i+.021*t,(w+.006)*cos(TAU*t)-.005],.0085,i===6?0x9f6135:0x805334,16)
 }
 a.finish();
 a=part(foot,'Sandal'+id);
 a.robe([[-.084,.006,.01,.04],[-.084,.061,.124,.048],[-.062,.065,.127,.049],[-.038,.066,.119,.046],[-.011,.062,.104,.029],[.017,.058,.072],[.043,.054,.058]],(u,v)=>v<.41?ink:leather,0);
 for(let r=0;r<3;r++)a.wire(u=>[.056*cos(PI*u),-.025+(.027+.008*r)*sin(PI*u),.122-.028*r],.0055,0xa9774f,11);
 a.finish()
}
function arms(chest,sign,id){
 const upper=joint(chest,'Shoulder'+id,sign*.18,.313,0),lower=joint(upper,'Elbow'+id,0,-.2,0);
 let a=part(upper,'Sleeve'+id,'linen');
 a.robe([[-.23,.04,.044],[-.204,.069,.068],[-.17,.073,.083],[-.133,.069,.077],[-.082,.081,.085],[-.024,.082,.092],[.039,.053,.061],[.055,.018,.026]],0x865538,.073);
 a.finish();
 a=part(lower,'Glove'+id);
 a.robe([[-.21,.036,.035],[-.17,.043,.049],[-.148,.044,.053],[-.115,.052,.049],[-.051,.063,.058],[-.018,.059,.061],[.016,.049,.049]],leather,.045);
 for(const y of [-.162,-.14,-.05])a.ring(0,y,0,y<-.1?.044:.062,y<-.1?.051:.062,.006,0xca9453);
 a.oval(0,-.22,.011,.04,.052,.047,0x71452e);
 for(let i=0;i<4;i++)a.oval(.01*sign,-.208-i*.013,.036,.03,.013,.023,0x946342,10);
 a.oval(-sign*.03,-.206,.038,.019,.03,.02,0xae8252,9);
 a.finish();
 if(sign===-1){
   const grip=joint(lower,'Grip',0,-.238,.029);
   makeLamp(joint(grip,'Pendulum'))
 }
}
function makeLamp(shaft){
 const a=part(shaft,'LampCage','bronze',.78,.27);
 const brass=0xda9a46;
 a.wire(u=>[.079*cos(PI*u),-.113+.114*sin(PI*u),0],.007,brass,24,7);
 a.robe([[-.139,.095,.095],[-.131,.094,.094],[-.12,.067,.067],[-.103,.059,.059],[-.092,.031,.031],[-.078,.026,.026],[-.069,.009,.009]],brass,.096,32);
 a.robe([[-.31,.009,.009],[-.303,.037,.037],[-.292,.044,.044],[-.284,.08,.08],[-.268,.087,.087],[-.257,.079,.079]],0xbd763b,.048);
 for(let i=0;i<8;i++){
  const u=TAU*i/8;
  a.wire(t=>[(.078+.005*sin(t*PI))*sin(u),-.268+.137*t,(.078+.005*sin(t*PI))*cos(u)],.0054,brass,8);
  a.wire(t=>[.078*sin(u+PI*t/4),-.257+.042*sin(t*PI),.078*cos(u+PI*t/4)],.0027,brass,8)
 }
 for(const y of [-.262,-.242,-.16,-.137])a.ring(0,y,0,.082,.082,.0048,brass);
 a.finish();
 const g=part(shaft,'LampWick','',.13,.29);
 g.robe([[-.269,.041,.041],[-.245,.057,.057],[-.197,.066,.066],[-.144,.059,.059],[-.132,.042,.042]],0xffc066);
 const wick=g.finish();wick.material.emissive.setHex(0xff9c30);wick.material.emissiveIntensity=5
}
function body(chest){
 let a=part(chest,'Tunic','linen');
 a.robe([[-.128,.168,.169],[-.084,.172,.156],[.025,.153,.127],[.103,.133,.103],[.21,.16,.129],[.289,.182,.135],[.32,.171,.116],[.363,.106,.08],[.365,.047,.053]],0x744733,.073);
 a.robe([[.044,.149,.121],[.051,.151,.126],[.098,.153,.119],[.108,.15,.116]],leather);
 a.wire(t=>[.15-.334*t,.325-.258*t,.069+.069*sin(PI*t)],.018,0x553326,22);
 a.oval(.04,.073,.122,.037,.034,.014,0xd89845);a.finish();
 const hem=joint(chest,'Mantle',0,.36,0);a=part(hem,'Cloak','linen');
 const cloth=(u,v)=>{
   const q=1-v,gap=.12+q*.78,t=gap+(TAU-2*gap)*u;
   const fold=(.018+.032*q)*(.65*sin(12*t+.6*q)+.21*cos(19*t+2*q));
   const width=.117+.126*Math.sin(min(1,q*2.58)*PI*.5)+q*.033;
   return [(width+fold)*sin(t),-.525*q+.058*q*cos(t)+.025*q*q*sin(5*t)-.022*q*sin(t),(.129+q*.146+fold)*cos(t)-q*q*.123]
 };
 a.sheet(72,18,cloth,(u,v)=>v<.054?0x834220:v<.065?trim:u<.012||u>.988?0xc99547:linen,3,2);
 for(const q of [.024,.055])a.wire(u=>cloth(u,q),.0039,q<.04?trim:rust,72);
 for(const q of [0,1])a.wire(u=>cloth(q,u),.0048,trim,24);
 a.finish();
 const cowl=joint(chest,'Cowl',0,.363,.018);a=part(cowl,'Hood','linen');
 a.robe([[-.026,.101,.106],[-.01,.144,.153],[.019,.156,.157],[.089,.141,.144],[.168,.139,.134,-.015],[.222,.113,.128,-.021],[.261,.078,.092,-.037],[.275,.049,.059,-.041],[.28,.01,.01,-.045]],(u,v)=>v<.24?blue:0xd0955b,.046,44);
 a.oval(0,.122,.103,.105,.115,.067,0x281e1c,26);
 a.wire(t=>[.108*cos(t*TAU),.126+.119*sin(t*TAU),.136+.016*cos(2*t*TAU)],.016,0xca7c42,48,8);
 a.wire(t=>[.103*cos(t*TAU),.125+.113*sin(t*TAU),.145+.016*cos(2*t*TAU)],.0045,trim,48,6);
 for(let j=0;j<4;j++)a.wire(u=>[.142*sin(TAU*u),-.005+.016*j+.014*cos(u*TAU+j*.74),.162*cos(TAU*u)+.009],.018,j%2?0x245d60:blue,32,7);
 a.finish();
 a=part(cowl,'SunClasp','bronze',.6,.3);
 for(const k of [-1,1])a.oval(.038*k,.127,.167,.019,.008,.006,0xffbc55);
 a.oval(.084,.013,.153,.03,.03,.008,0xf9c167);
 a.ring(0,.009,0,.159,.181,.004,0xe2a45c);
 a.finish()
}
export function walker(){
 const model=joint(null,'Pilgrim'),pelvis=joint(model,'Pelvis',0,.639,0);
 const chest=joint(pelvis,'Torso');
 for(const [sign,id] of [[-1,'Right'],[1,'Left']]){
   greaves(pelvis,sign,id);arms(chest,sign,id)
 }
 body(chest);model.userData.label='行者 · 提灯关节';
 return model
}
