// 2D Painting / Photo -> 3D Isometric Diorama Block & Neo-Impressionist Optical Pointillism Engine
// Pure offline ES module (zero network requests, deterministic mulberry32 PRNG).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function fbm2(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export function extractImageDataFromSource(imgSource, targetSize = 320) {
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // Center-crop square with soft gallery framing if non-square
  const sw = imgSource.naturalWidth || imgSource.videoWidth || imgSource.width || targetSize;
  const sh = imgSource.naturalHeight || imgSource.videoHeight || imgSource.height || targetSize;
  const side = Math.min(sw, sh);
  const sx = Math.max(0, (sw - side) * 0.5);
  const sy = Math.max(0, (sh - side) * 0.5);

  ctx.fillStyle='#f5f2e9';
  ctx.fillRect(0,0,targetSize,targetSize);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(imgSource, sx, sy, side, side, 0, 0, targetSize, targetSize);
  return {
    imageData: ctx.getImageData(0, 0, targetSize, targetSize),
    presetId: 'custom'
  };
}

function readPhoto(imageData,N,invertDepth) {
  const {data:src, width:srcW,height:srcH}=imageData;
  const horizonWeight=.34;
  const rawDepth=new Float32Array(N*N), colors=new Float32Array(N*N*3);
  const heights=new Float32Array(N*N);
  // Step 1: Downsample color + compute perceptual luminance, warm-cool chromatic depth & local contrast
  for (let j = 0; j < N; j++) {
    const v = j / (N - 1);
    const py = clamp(Math.round(v * (srcH - 1)), 0, srcH - 1);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const px = clamp(Math.round(u * (srcW - 1)), 0, srcW - 1);
      const idx = (py * srcW + px) * 4;
      const r = src[idx] / 255;
      const g = src[idx + 1] / 255;
      const b = src[idx + 2] / 255;

      const k = j * N + i;
      colors[k * 3] = r;
      colors[k * 3 + 1] = g;
      colors[k * 3 + 2] = b;

      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 1e-4 ? (maxC - minC) / maxC : 0;
      const warmCool = clamp((r - b) * 0.5 + 0.5, 0, 1);

      // Multi-cue depth estimate for uploaded 2D paintings/photos:
      // 1) Luma relief (inverted or normal)
      const lumaTerm = invertDepth ? 1.0 - luma : luma;
      // 2) Atmospheric warm/saturation advance vs cool sky recession
      const chromaTerm = warmCool * 0.58 + sat * 0.42;
      // 3) Ground/horizon prior (allow upper-half tall peaks/structures with high contrast to rise)
      const horizonTerm = lerp(0.32, 0.78, 1.0 - Math.abs(v - 0.42));

      let h = lumaTerm * (0.54 - horizonWeight * 0.35) + chromaTerm * 0.32 + horizonTerm * horizonWeight;

      rawDepth[k] = h;

    }
  }

  // Step 2: Edge-preserving 5x5 bilateral smoothing + vertical structure extrusion for uploaded paintings
  for (let j = 0; j < N; j++) {
    const v = j / (N - 1);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const k = j * N + i;
      const cR = colors[k * 3];
      const cG = colors[k * 3 + 1];
      const cB = colors[k * 3 + 2];

      let sumH = 0;
      let sumW = 0;
      let edgeEnergy = 0;
      for (let dj = -2; dj <= 2; dj++) {
        const nj = clamp(j + dj, 0, N - 1);
        for (let di = -2; di <= 2; di++) {
          const ni = clamp(i + di, 0, N - 1);
          const nk = nj * N + ni;
          const dr = colors[nk * 3] - cR;
          const dg = colors[nk * 3 + 1] - cG;
          const db = colors[nk * 3 + 2] - cB;
          const colorDist2 = dr * dr + dg * dg + db * db;
          const spatial2 = (di * di + dj * dj) * 0.25;
          const w = Math.exp(-spatial2 - colorDist2 * 14.0);
          sumH += rawDepth[nk] * w;
          sumW += w;
          edgeEnergy += Math.sqrt(colorDist2);
        }
      }

      let h = sumH / Math.max(1e-5, sumW);
      {
        // Give uploaded paintings crisp sculptural volume along salient brushwork & subjects
        const detailBoost = clamp(edgeEnergy / 25, 0, 0.35) * 0.26;
        h = clamp(h * 0.72 + detailBoost, 0.03, 0.92);
      }

      heights[k]=h;
    }
  }
  return {colors,heights};
}
/**
 * Bilinear ground height lookup for First-Person Micro-World Roaming (`x, z` in `[-0.96, 0.96]`).
 */
export function sampleIslandGroundY(field, wx, wz) {
  const N = field.gridSize;
  const u = clamp((wx / 0.96 + 1) * 0.5, 0, 1);
  const v = clamp((wz / 0.96 + 1) * 0.5, 0, 1);
  const fx = u * (N - 1);
  const fy = v * (N - 1);
  const i0 = clamp(Math.floor(fx), 0, N - 1);
  const j0 = clamp(Math.floor(fy), 0, N - 1);
  const i1 = clamp(i0 + 1, 0, N - 1);
  const j1 = clamp(j0 + 1, 0, N - 1);
  const tx = fx - i0;
  const ty = fy - j0;
  const h00 = field.heights[j0 * N + i0];
  const h10 = field.heights[j0 * N + i1];
  const h01 = field.heights[j1 * N + i0];
  const h11 = field.heights[j1 * N + i1];
  return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), ty);
}

// Each preset is laid out in the same world as the image sampler.
// The camera angles are in radians. The walk starts on the ground, facing -Z at yaw 0.
export const PRESETS=[
 {id:'jatte',name:'大碗岛的星期天下午',artist:'乔治·修拉',year:'1886',en:'A Sunday on La Grande Jatte',angle:[.42,.43],walk:[-.021,.738,-.1,.135],shape:'organic'},
 {id:'starry',name:'星夜',artist:'文森特·梵高',year:'1889',en:'The Starry Night',angle:[.27,.32],walk:[.005,.766,.015,.269],shape:'organic'},
 {id:'honfleur',name:'翁弗勒尔灯塔',artist:'乔治·修拉',year:'1886',en:'The Lighthouse at Honfleur',angle:[.55,.42],walk:[.23,.7,.37,.22],shape:'organic'},
 {id:'qianli',name:'千里江山图',artist:'王希孟',year:'1113',en:'A Thousand Li of Rivers and Mountains',angle:[.32,.46],walk:[-.32,.65,-.42,.16],shape:'organic'}
];
const tau=Math.PI*2;
const {sin,cos,pow,abs,max,min,hypot,sqrt,floor}=Math;
const C=(s)=>s.trim().split(/ +/).map(v=>parseInt(v,16));
const rgb=(r,g,b)=>(clamp(r,0,255)<<16)|(clamp(g,0,255)<<8)|clamp(b,0,255);
function tint(c,f){return rgb((c>>16)*f,((c>>8)&255)*f,(c&255)*f)}
function mixC(c,d,f){return rgb(lerp(c>>16,d>>16,f),lerp(c>>8&255,d>>8&255,f),lerp(c&255,d&255,f))}
const bank=z=>-.28+.12*sin(4.5*z-.6)+.055*sin(z*9+1.1)+.06*z;
const river=x=>.22+.1*sin(x*4+.45);
const road=z=>.12+.10*sin(z*5+1.8)-.14*z;
const pier=(x,z)=>.28+.18*cos(3*x)-.76*z-.85*abs(x-.2+z*.45);
const paint={
  waves:C('759fb2 a9d0d1 71a6c7 78b2c6 83b5bf b2d5cf 7495b6 95becd'),
  foam:C('fff1cc fff8db c8e3df fbf9dd b9d8e1 f7e2ac'),
  glade:C('d5d45c e3c953 b6c54a f2d36b f3df76 d6d468 f3e186 97b652 cad056'),
  shadow:C('3a6f55 235058 324467 585779 476955 527e54 2b5348 716477 496548'),
  sun:C('c7ce4d 95b659 b8cc4d e9ce68 d1d854 68a24b 92bb50'),
  leaf:C('477d4b 6f9a53 8cad42 3f854b 2f7450 598e3a 80af54 6b9951'),
  spruce:C('112f35 2a5543 163745 214c3d 25344a 294944 417055'),
  night:C('24448b 193d78 295992 18427b 244293 306bb0 2a498b 1a325e'),
  cyan:C('4d9ec1 5a97bf 4a7db5 5189bb 6997b8 579dbd 7eabbb'),
  glow:C('ffdc5c ffd35a ffea89 ffa83b fff2a2'),
  rock:C('ac8666 cba471 f3d391 9d7470 847076 c5a07b ddb989'),
  sea:C('337596 396088 225578 368399 24678b 3793a2 2b6481'),
  blue:C('23689a 1f5a83 207b8d 285785 337da0 224975'),
  jade:C('479982 247e71 389980 62ad81 379481 99b781 5eb682'),
  mist:C('bad2b6 99c0ae d0d2ac c5cda5 f1d59b')
};
const paletteCache=new Map();
function palette(s){
 if(typeof s!=='string')return s;
 if(!paletteCache.has(s))paletteCache.set(s,C(s));
 return paletteCache.get(s)
}
function hills(x,z){
 let h=0;
 for(const [a,b,w,d,y] of PEAKS){
   const r=hypot((x-a+.05*sin(z*8+x*3))/w,(z-b)/d);
   h=max(h,y*pow(max(0,1-r),.84));
 }
 const seam=abs(z-river(x));
 return .024+smoothstep(.103,.19,seam)*(.035+h*(.90+.16*fbm2(16*x,12*z))+.11*fbm2(x*7,z*7));
}
const PEAKS=[[-.47,-.21,.34,.44,.5],[-.66,.05,.22,.36,.3],[-.19,-.37,.26,.35,.38],[.12,-.46,.34,.43,.7],[.27,-.29,.32,.42,.45],[.51,-.37,.22,.36,.54],[.64,-.09,.37,.36,.32],[.72,.43,.27,.29,.36],[-.52,.54,.36,.28,.22]];
export function buildVolumetricIsland(source,params={}){
 const {gridSize:N=169,reliefScale=1,divisionism=.72,sculptDelta,invertDepth=false,islandShape='organic'}=params;
 const rng=mulberry32(18861989), randomColor=mulberry32(931),anim=mulberry32(1341);
 const id=source.id, P=paint,star=id==='starry',jatte=id==='jatte',light=id==='honfleur';
 const photo=id==='custom'?readPhoto(source.imageData,N,invertDepth):null;
 const pic=Array.from({length:N*N},()=>0);
 const pick=(a)=>a[floor(randomColor()*a.length)];
 const heights=new Float32Array(N*N), colors=new Float32Array(N*N*3), mask=new Float32Array(N*N);
 const spacing=1.92/(N-1),plinthThickness=star?.060:.038;
 const field={gridSize:N,heights,mask,colors,plinthThickness,islandShape,reliefScale,id,lights:[],spacing};
 // RGB fields, heights and the coastal contour are shared with all three exporters.
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){
    const x=i*spacing-.96,z=j*spacing-.96, a=Math.atan2(z,x);
    const edge=pow(pow(abs(x),3.25)+pow(abs(z*1.08),3.25),1/3.25);
    const coast=.855+.036*sin(a*3+.5)+.028*cos(a*5-1)+.022*sin(a*7+2)+.009*cos(a*13-.5);
    const m=islandShape==='square'?1:1-smoothstep(coast-.026,coast+.012,edge);
    mask[k]=m;
    const noise=fbm2(6*x+2,6*z,3);
    let h=.02,c;
    if(photo){
       h=photo.heights[k]*.57;
       c=rgb(255*photo.colors[k*3],255*photo.colors[k*3+1],255*photo.colors[k*3+2]);
    }else if(jatte){
       const d=x-bank(z),ripple=sin(z*94+x*27+noise*12)+.4*sin(z*201-x*21);
       if(d<0){
         h=.016+.003*ripple;
         c=pick(ripple+randomColor()*.75>.92?P.foam:P.waves);
         c=tint(c,.93+.17*sin(6*z+4*x));
       }else{
         h=.027+smoothstep(0,.12,d)*(.044+.081*noise-.022*z);
         let shade=smoothstep(.39,.55,z-.2*x+.13*sin(x*6.8)+.18*(noise-.48));
         shade+=.85*smoothstep(.53,.87,x-z*.15+.11*sin(z*10));
         shade+=.52*smoothstep(.39,.61,-z+.13*sin(8*x));
         c=pick(d<.025?P.foam:randomColor()<shade?P.shadow:P.glade);
         if(randomColor()<.038)c=pick(palette('f7bd53 ef9554 f6f0c1 d99073'));
       }
    }else if(star){
       const d=abs(x-road(z)),n=sin(10*x+noise*4+z*7);
       h=.04+noise*.06+smoothstep(.26,.78,-z)*(.14+.1*sin(x*7+.5)+noise*.17)+smoothstep(.45,.89,d)*(.036+.12*noise);
       c=pick(d<.076+.014*sin(12*z)?P.cyan:n>.42?P.blue:P.night);
       if(d<.14&&randomColor()<.11)c=pick(P.foam);
       if(z<-.44)c=tint(c,.78+.23*sin(85*h+6*x));
    }else if(light){
       const d=pier(x,z)+.12*noise, crest=sin(z*76+x*22+noise*8);
       h=.011+.004*crest+smoothstep(-.025,.085,d)*(.071+.085*noise);
       c=pick(d>.095?(noise>.51?P.rock:P.glade):d>.012?P.rock:d>-.03||crest+randomColor()*.45>1.21?P.foam:crest>.4?P.waves:P.sea);
    }else{
       h=hills(x,z);
       c=pick(h<.042?P.mist:h<.139?P.rock:h<.29+noise*.09?P.jade:P.blue);
       if(h<.04&&sin(84*z-17*x+noise*6)>.52)c=pick(P.foam);
       if(h>.08)c=tint(c,.92+.14*sin(49*h+9*x+2*noise));
    }
    if(!photo&&invertDepth)h=max(.008,(star||id==='qianli'?.4:.18)-h);
    heights[k]=max(.003,h+(sculptDelta?.[k]||0))*reliefScale*(.5+.5*m);
    colors[3*k]=(c>>16)/255;colors[3*k+1]=(c>>8&255)/255;colors[3*k+2]=(c&255)/255;
    pic[k]=c;
 }
 const ground=(x,z)=>sampleIslandGroundY(field,x,z);
 const pos=[],col=[],rad=[],phase=[],emit=[],seed=[];
 
 function add(x,y,z,c,r=.008,lit=0){
    const tone=randomColor(),f=divisionism*(.12+.24*randomColor()),mag=.955+.09*randomColor();
    let red=(c>>16)*mag,green=(c>>8&255)*mag,blue=(c&255)*mag;
    if(tone<.32){red+=58*f;green+=18*f;blue-=47*f}
    else if(tone<.64){red-=28*f;green-=10*f;blue+=64*f}
    else {red+=f*(red-green)*.45;blue+=f*(blue-green)*.45}
    pos.push(clamp(x,-.96,.96),max(-plinthThickness,y),clamp(z,-.96,.96));rad.push(r*(.83+rng()*.32));emit.push(lit);seed.push(anim());
    col.push(clamp(red/255,0,1),clamp(green/255,0,1),clamp(blue/255,0,1));
    // A continuous traveling front. Slow the high foliage and spires slightly.
    phase.push(clamp(.117+.71*(x+.96)/1.92+.058*z+.094*y+(anim()-.5)*.058,.089,.989));
 }
 const jitter=(d)=>(rng()-.5)*d;
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k++){
    if(mask[k]<.42)continue;
    let x=i*spacing-.96,z=j*spacing-.96,y=heights[k],c=pic[k];
    const edge=i===0||i===N-1||j===0||j===N-1||mask[k-1]<.42||mask[k+1]<.42||mask[k-N]<.42||mask[k+N]<.42;
    const gap=max(y-heights[k-1]||0,y-heights[k+1]||0,y-heights[k-N]||0,y-heights[k+N]||0);
    add(x+jitter(.0066),y+jitter(.007),z+jitter(.0066),c,spacing*.769);
    const wall=edge?y+plinthThickness:gap;
    if(wall>.012){
       const count=photo&&!edge?min(6,Math.ceil(wall/.012)):Math.ceil(wall/.012);
       for(let n=1;n<=count;n++){
          const t=n/count,sy=y-wall*t;
          const stripe=sin(sy*132+sin(x*11)*1.5+sin(z*14));
          const stone=star?0x243568:light?0x664c43:0x334556;
          const color=edge?tint(mixC(c,stone,.32+.57*t),.83+.11*stripe+randomColor()*.21):c;
          add(x+jitter(.006),sy+jitter(.004),z+jitter(.006),color,.00885);
       }
    }
 }
 field.surfaceCount=rad.length;
 // Local building blocks use a shell plus interior samples. Radius is in world space.
 function blob(x,y,z,w,h,d,s,r=.0077,glow=0,rough=.045,cut=null){
    const pal=palette(s),count=Math.ceil(2.94*(w*h+w*d+h*d)/(r*r));
    for(let i=0;i<count;i++){
      const t=(2*i+1)/count-1, a=i*2.399963, rr=sqrt(1-t*t);
      const u=rr*cos(a),v=rr*sin(a);
      const b=1+rough*(.51*sin(4*a+3*t)+.48*sin(8*t+2*a))+jitter(1.66*r/max(w,h,d));
      if(cut&&cut(u,t,v))continue;
      const color=typeof pal==='function'?pal(u,t,v):pick(pal);
      add(x+u*w*b+jitter(r*.94),y+t*h*b+jitter(r*.94),z+v*d*b+jitter(r*.94),color,r,glow);
    }
 }
 function stick(a,b,r1,r2,s,r=.0065,lit=0){
    const pal=palette(s),dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=hypot(dx,dy,dz)||1;
    const u=hypot(dx,dz)||1,ux=dz/u||(!dx?1:0),uz=-dx/u;
    const vx=dy*uz/length,vy=(dz*ux-dx*uz)/length,vz=-dy*ux/length;
    const n=Math.ceil(length/(r*1.42));
    for(let j=0;j<=n;j++){
      const t=j/n,R=lerp(r1,r2,t),ring=max(1,Math.round(tau*R/(r*1.42)));
      for(let i=0;i<ring;i++){
        const angle=tau*(i+j*.43)/ring,U=cos(angle)*R,V=sin(angle)*R;
        add(a[0]+dx*t+U*ux+V*vx+jitter(r*.55),a[1]+dy*t+V*vy+jitter(r*.54),a[2]+dz*t+U*uz+V*vz+jitter(r*.5),pick(pal),r,lit);
      }
    }
 }
 function face(a,b,c,d,paint,r=.0075){
    const pal=palette(paint),nx=Math.ceil(hypot(...a.map((x,i)=>x-b[i]))/(1.43*r)),ny=Math.ceil(hypot(...a.map((x,i)=>x-d[i]))/(1.43*r));
    for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
      const u=i/nx,v=j/ny;
      const xyz=a.map((x,k)=>lerp(lerp(x,b[k],u),lerp(d[k],c[k],u),v)+jitter(.62*r));
      const color=typeof pal==='function'?pal(u,v):pick(pal);
      add(...xyz,color,r,color===0xffdf74?.72:0);
    }
 }
 function lamp(x,y,z,diam,intensity=1){field.lights.push([x,y,z,diam,intensity,rad.length-1])}
 function house(x,z,w,h,d,style='blue'){
    const y=ground(x,z)-.018,top=y+h,roof=top+.57*h;
    const tile=style==='blue'?C('1a2753 385593 193465 363b72 47679a'):style==='red'?C('944236 bb533d e27a46 c05231'):C('30344a 1c3344 394255');
    const wall=style==='blue'?C('35417e 35468f 2950a1 315785 464d85'):C('f4dec9 efc381 fff0cb eec699');
    for(let k of [-1,1]){
      face([x-w,y,z+d*k],[x+w,y,z+d*k],[x+w,top,z+d*k],[x-w,top,z+d*k],
        (u,v)=>v>.31&&v<.71&&abs((u*3)%1-.5)<.21?0xffdf74:pick(wall),.0066);
      face([x+w*k,y,z-d],[x+w*k,y,z+d],[x+w*k,top,z+d],[x+w*k,top,z-d],wall,.0069);
      face([x-w-.008,top,z+(d+.009)*k],[x+w+.008,top,z+(d+.009)*k],[x+w+.008,roof,z],[x-w-.008,roof,z],tile,.007);
      face([x+w*k,top,z-d],[x+w*k,top,z+d],[x+w*k,roof,z+.002],[x+w*k,roof,z-.002],wall,.0068);
    }
    if(star)lamp(x,top-.4*h,z+d,.065,.32);
 }
 function boat(x,z,size,red=false){
    const Y=ground(x,z)+.009,S=size;
    blob(x,Y,z,.074*S,.011*S,.017*S,'613d39 48333a 986240',.0048);
    stick([x,Y,z],[x,Y+.164*S,z],0,0,'7f6948',.0034);
    face([x-.066*S,Y+.025*S,z],[x-.006*S,Y+.025*S,z],[x-.006*S,Y+.16*S,z],[x-.009*S,Y+.16*S,z],red?'d76336 f08251 ce452b':'fff5cb ffffee eee1b5',.0049);
    face([x+.006*S,Y+.025*S,z],[x+.048*S,Y+.025*S,z],[x+.008*S,Y+.12*S,z],[x+.006*S,Y+.12*S,z],'fcf3db fffeea fff3e0',.0046);
    for(let n=0;n<44;n++)add(x+jitter(.108*S),Y-.003,z+.022+rng()*.06,red?0xe69a70:0xffedbf,.0042);
 }
 function tree(x,z,H,W,lean){
    const y=ground(x,z)-.015,h=H*reliefScale,X=x+lean;
    const bark='865534 744832 b57948 d19857 91603f 795039';
    stick([x,y,z],[x+lean*.35,y+h*.49,z],W*.091,W*.063,bark,.0066);
    stick([x+lean*.35,y+h*.48,z],[X,y+h*.89,z],W*.064,.009,bark,.0065);
    for(let j=0;j<6;j++){
      const a=2.4*j, cx=X+cos(a)*W*.58, cz=z+sin(a)*W*.48;
      stick([x+lean*.4,y+h*(.43+.04*(j%3)),z],[cx,y+h*.93,cz],.012,.004,bark,.005);
    }
    // Distinct leaf masses share a light gradient. Smaller lobes break the silhouette.
    for(let j=0;j<10;j++){
      const a=2.4*j,b=j/10,cx=X+cos(a)*W*sqrt(b)*.77,cz=z+sin(a)*W*sqrt(b)*.6;
      const cy=y+h+W*(.34-.57*b+jitter(.24)),w=W*(.61-.21*b+jitter(.16));
      blob(cx,cy,cz,w,w*(.71+rng()*.38),w*.86,(u,t,v)=>{
        const k=.243+.214*t+.21*(cy-y-h)/W-.135*u+.072*v+.40*randomColor();
        return pick(k>.663?P.sun:k>.362?P.leaf:k>.15?P.shadow:P.spruce);
      },.0086,0,.166);
    }
 }
 function person(x,z,H,dress,umbrella=null,hat=false){
    const h=H*reliefScale,y=ground(x,z),s=H/.165,r=.005*s,pants=hat?'232333 172233 36384b':dress;
    stick([x,y,z],[x,y+.51*h,z],(hat?.013:.031)*s,.012*s,pants,r);
    stick([x,y+.49*h,z],[x,y+h*.78,z],.012*s,.017*s,dress,r);
    blob(x,y+h*.891,z,s*.014,s*.018,s*.014,'bc7651 d9935c f2b77b',r*.86);
    blob(x+.002,y+h*.958,z-.004,s*.016,s*.011,s*.016,'482b26 433039 543427',r);
    if(hat){
       blob(x,y+h*.995,z,s*.024,s*.005,s*.024,'edc479 f0d791',r);
       stick([x,y+h,z],[x,y+h+.014,z],s*.013,s*.013,'e4bf73 fde29a',r);
    }
    for(let sign of [-1,1])stick([x+sign*.017*s,y+.76*h,z],[x+sign*.019*s,y+h*(sign>0&&umbrella?.7:.49),z+.016*s],.004,.002,dress,r*.86);
    if(umbrella){
       const ux=x+.048*s,uy=y+h*1.18,uz=z+.013;
       stick([x+.016*s,y+.58*h,z+.01],[ux,uy,uz],0,0,'834b33 c28c65',.0031);
       const pal=C(umbrella);
       for(let i=0;i<295;i++){
         const a=i*2.39996,t=sqrt(i/295),cs=cos(a),sn=sin(a),R=.074*s*t;
         const b=(1-cos(a*10))*.0034*t;
         add(ux+cs*R,uy+s*(.033-.029*t*t-b)-R*(cs*.34+sn*.17)+jitter(.003),uz+sn*R,t>.944?pal[1]:cos(a*10)<-.81?pal[2]:pick(pal),.0059*s);
       }
       add(ux,uy+.04*s,uz,0xffca6e,.005);
    }
 }
 if(jatte){
    tree(-.205,-.46,.366,.204,-.047);
    tree(.177,-.53,.522,.238,.025);
    tree(.53,-.27,.48,.25,.079);
    tree(.636,.104,.404,.177,-.032);
    boat(-.625,-.143,1.14);
    boat(-.493,-.482,.64,true);
    person(-.195,.042,.154,'cc562c e47939 fd9d44',null,true);
    person(-.093,-.104,.158,'eee4ba f7e9cb f9edce','ffedb1 fffbd9 df9861 f9da88');
    person(.107,.195,.194,'b43531 e95633 b92d28 eca15b','d52c19 ff9e42 9f1c27 ff4420 e3391c');
    person(.35,.152,.201,'192238 232940 39415a',null,true);
    person(.054,.229,.105,'fff1cf fceabd f8db9c');
    person(.447,.39,.17,'343253 492d47 6d4864','2d3667 80a8b6 323554 434675');
    person(.279,-.24,.147,'cf5742 c05e45 db8e56');
    person(-.074,-.35,.114,'182636 224859 36436b',null,true);
    for(const [x,z] of [[.052,.445],[-.1,.37]]){
       const y=ground(x,z);
       blob(x-.027,y+.016,z,.066,.015,.029,'222341 27283b 39374e',.006);
       stick([x,y,z],[x+.014,y+.062,z],.023,.016,'303149 354360',.006);
       blob(x+.014,y+.08,z,.015,.017,.015,'955634 b47245',.0052);
       blob(x+.014,y+.094,z,.027,.008,.024,'ecc773 dfaa62',.005);
    }
    const y=ground(.273,.378);
    blob(.273,y+.032,.378,.046,.017,.016,'31222c 2a2632',.0048);
    blob(.23,y+.052,.378,.014,.021,.013,'231e29 2e1c29',.0045);
    for(let x of [.24,.3])stick([x,y+.004,.378],[x,y+.036,.378],.002,.003,'282133',.0042);
    stick([.311,y+.031,.378],[.334,y+.061,.378],0,0,'25202b',.004);
 }
 if(star){
   for(const [x,z,w,h] of [[-.16,.42,.087,.081],[.44,.39,.084,.092],[.538,.163,.062,.068],[.665,-.082,.077,.115],[.326,-.096,.084,.105],[.03,-.225,.06,.082],[-.255,-.31,.085,.107],[-.471,-.13,.068,.085],[-.355,.074,.064,.06],[-.565,.468,.061,.075],[.24,.622,.066,.09],[.426,-.345,.05,.076]]){
      house(x,z,w,h*reliefScale,w*.69);
   }
   const bx=-.081,bz=.055,y=ground(bx,bz),h=.266*reliefScale;
   house(bx-.084,bz-.013,.102,.127*reliefScale,.061);
   for(let j=0;j<4;j++){
     const pt=k=>[bx+.07*cos(k*Math.PI*.5+.785),y,bz+.07*sin(k*Math.PI*.5+.785)];
     const a=pt(j),b=pt(j+1);
     face(a,b,[b[0],y+h,b[2]],[a[0],y+h,a[2]],(u,v)=>v>.42&&v<.77&&abs(u-.5)<.13?0xffdf74:pick(P.cyan),.006);
   }
   stick([bx,y+h,bz],[bx,y+h*2.02,bz],.071,.002,'28326a 233267 31508b 36659f',.0065);
   stick([bx,y+h*2,bz],[bx,y+h*2+.046,bz],0,0,'e8c163',.004);
   stick([bx-.012,y+h*2+.029,bz],[bx+.012,y+h*2+.029,bz],0,0,'f5d694',.003);
   for(const [x,z,H,W] of [[-.422,.328,.892,.118],[-.58,.05,.43,.052],[.563,.305,.28,.04]]){
     const y=ground(x,z),h=H*reliefScale;
     for(let j=0;j<8;j++){
       const a=j*2.4,w=W*(j?.32:.55),off=j?.58*W:0,height=h*(j?.41+rng()*.47:1);
       for(let i=0,n=Math.ceil(w*height*19500);i<n;i++){
          const t=1-sqrt(rng()),r=w*pow(1-t,.65)*(1+.16*sin(t*24+a)),b=i*2.399963;
          add(x+cos(a)*off*(1-t*.55)+sin(t*9+a)*W*.145+cos(b)*r,y+t*height,z+sin(a)*off+sin(b)*r,tint(pick(P.spruce),.67+.26*sin(b)+.14*t),.0077);
       }
     }
   }
   const S=.38+.62*reliefScale;
   // Curved strokes are swept around tangents, varying Z and width along each strand.
   function stroke(path,width,colors,count,thickness=.047){
     for(let k=0;k<count;k++){
       const t=(k+.5)/count,p=path(t),q=path(t+.0001),dx=q[0]-p[0],dy=q[1]-p[1],len=hypot(dx,dy)||1;
       const stripe=rng()*2-1,rr=stripe*width(t),index=(stripe+1)*.5;
       const color=colors[clamp(floor((index+jitter(.125))*colors.length),0,colors.length-1)];
       add(p[0]-dy/len*rr+jitter(.008),(p[1]+dx/len*rr)*S+jitter(.008),p[2]+jitter(thickness)+.014*sin(stripe*11+t*8),tint(color,.89+.23*randomColor()),.0064+rng()*.002,.12);
     }
   }
   const wind=C('11418b 155da3 488bc6 6eabcf bfe0dc fceaaf 85c2e4 498acf 2859ae 265298 538adb');
   stroke(t=>[-.864+t*1.673,.716+.118*sin(6.5*t-1.26)+.058*cos(t*11-5.5),-.476+.111*cos(6*t)],t=>.071*(.28+sin(Math.PI*t)**.5),wind,4800);
   stroke(t=>{
     const r=.235*(1-t)**1.17,a=1.98-9.6*t;
     return [.024+r*cos(a),.655+r*.88*sin(a),-.375+.076*sin(6.3*t)];
   },t=>.058*(1.08-t*.7),wind,3050);
   stroke(t=>{
     const a=1.2+8.5*t,r=.191*(1-t);
     return [.469+r*cos(a),.525+.71*r*sin(a),-.393+.058*sin(t*7)];
   },t=>.046*(1.1-t*.77),wind.slice(0,8),1860);
   stroke(t=>[-.837+1.628*t,.379+.073*sin(t*8+5)+.017*cos(t*20),-.537-.105*sin(t*6)],t=>.032+.011*sin(t*17),wind.slice(0,6),2250);
   for(const [x,Y,z,r] of [[-.713,.85,-.515,.044],[-.522,1.011,-.56,.028],[-.352,.95,-.467,.041],[-.148,1.024,-.534,.022],[.166,.982,-.51,.042],[.37,.801,-.456,.028],[-.248,.60,-.389,.023],[-.563,.571,-.396,.026],[.656,.964,-.573,.108]]){
      const y=Y*S,moon=r>.1;
      for(let n=0;n<(moon?1520:255);n++){
        const u=rng(),a=n*2.39996,radial=r*(.98+.92*u+.105*sin(3*a+u*5));
        const c=pick(u<.26?P.glow:u<.51?palette('edbd41 ccae4c cdbf5a'):P.blue);
        add(x+cos(a)*radial,y+sin(a)*radial,z+jitter(.028),c,.0056,1-u);
      }
      blob(x,y,z+.001,r,r,r*.56,'f9c229 ffd656 ffd035 fff583',.006,.8,.026);
      blob(x+r*.08,y-r*.08,z+r*.28,r*.71,r*.71,r*.5,moon?'fff4ac ffe761 ffc323':'fffbd0 fff4b2 fffff1',.0058,1.05);
      lamp(x,y,z+r*.47,r*3.44,moon?.52:.76);
   }
 }
 if(light){
   const x=-.128,z=-.215,y=ground(x,z),h=.608*reliefScale;
   house(.312,-.067,.146,.175*reliefScale,.105,'red');
   house(.514,-.24,.09,.11*reliefScale,.07,'red');
   stick([x,y-.025,z],[x,y+h,z],.116,.069,'fff1dc ebd8b9 f8e3c7 f9f3e7',.0074);
   for(const t of [.33,.77])stick([x,y+h*t,z],[x,y+h*(t+.101),z],.122-t*.046,.118-t*.046,'b34328 d75c35 d04928',.0065);
   stick([x,y+h,z],[x,y+h+.024,z],.105,.107,'2c303b 233448 2b3646',.0068);
   stick([x,y+h+.025,z],[x,y+h+.114,z],.058,.058,'ffdf78 fff5cb',.006,.92);
   for(let i=0;i<8;i++){
      const xx=x+.066*cos(i*.7854),zz=z+.066*sin(i*.7854);
      stick([xx,y+h+.023,zz],[xx,y+h+.119,zz],0,0,'2b353c',.0051);
   }
   stick([x,y+h+.119,z],[x,y+h+.193,z],.087,.002,'993328 e45231 dc6e31',.006);
   stick([x,y+h+.19,z],[x,y+h+.234,z],0,0,'343644',.005);
   for(let t of [.24,.63,.922])blob(x,y+t*h,z+.125-t*.051,.014,.029,.009,'394759 333439',.005);
   const by=y+h+.07;
   for(let k=0;k<2100;k++){
     const t=rng(),a=k*2.39996,r=(.035+.112*t)*sqrt(rng());
     add(x+t*.916,by-.202*t+sin(a)*r,z-t*.134+cos(a)*r,pick(P.glow),.005*(1-.51*t),1.02);
   }
   lamp(x,by,z+.055,.178,1);
   boat(-.554,.34,1.47,true);boat(.09,.63,.79);
 }
 if(id==='qianli'){
    const x=-.072,z=river(x);
    for(let k=-1;k<=1;k++){
       for(let i=0;i<=60;i++){
          const t=i/60,yy=.107+.092*sin(t*Math.PI);
          const zz=z+.412*(t-.5);
          add(x+k*.022,yy,zz,0x9f5130,.009);
          if(k){
             add(x+k*.032,yy+.035,zz,0xcb6732,.0056);
             if(!(i%6))stick([x+k*.032,yy,zz],[x+k*.032,yy+.036,zz],0,0,'aa5834',.004);
          }
       }
    }
    for(const [x,z,s] of [[-.414,-.194,1],[.536,.088,.82],[.393,.44,.64]]){
       const y=ground(x,z);
       for(let l=0;l<3;l++){
          const b=y+.079*l*s;
          stick([x,b-.02,z],[x,b+.066*s,z],.038*s,.036*s,'ec993a d7642c',.0053);
          stick([x,b+.059*s,z],[x,b+.106*s,z],(.082-.011*l)*s,.012*s,'173853 144151 296671',.0055);
       }
       stick([x,y+.257*s,z],[x,y+.326*s,z],0,0,'d69241',.005);
    }
 }
 let highest=0;
 for(let i=1;i<pos.length;i+=3)highest=max(highest,pos[i]);
 Object.assign(field,{particleCount:rad.length,targetPositions:Float32Array.from(pos),particleColors:Float32Array.from(col),particleScales:Float32Array.from(rad),particlePhases:Float32Array.from(phase),glow:Float32Array.from(emit),seed:Float32Array.from(seed),highest});
 // Convert overhangs to a shallow, continuous upper envelope for the printable relief.
 const raised=new Float32Array(heights),flatColors=new Float32Array(colors);
 for(let i=field.surfaceCount;i<field.particleCount;i++){
   const x=Math.round((pos[i*3]+.96)/spacing),z=Math.round((pos[i*3+2]+.96)/spacing),k=x+z*N;
   if(x<0||z<0||x>=N||z>=N||mask[k]<.42)continue;
   const a=heights[k]+.32*(pos[i*3+1]-heights[k]);
   if(a<=raised[k])continue;
   raised[k]=a;
   for(let j=0;j<3;j++)flatColors[k*3+j]=col[i*3+j];
 }
 const tmp=raised.slice();
 if(!photo)for(let pass=0;pass<3;pass++){
    for(let k=N+1;k<N*(N-1)-1;k++)if(mask[k]>.42&&k%N!==0&&k%N!==N-1){
       tmp[k]=(4*raised[k]+2*(raised[k+1]+raised[k-1]+raised[k-N]+raised[k+N])+raised[k-N+1]+raised[k+N+1]+raised[k-N-1]+raised[k+N-1])/16;
    }
    raised.set(tmp);
 }
 field.relief={...field,heights:raised,colors:flatColors};
 return field;
}
