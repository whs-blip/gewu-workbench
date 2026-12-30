import assert from 'node:assert/strict';
import {tokens,poor,repair,contrast,hueDistance,srgbToOKLCH,oklchToSrgb,poisson,solar,controls,cubic,svg} from './src/design.js';

export function designTests(){
 const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e, a+' ≠ '+b);
 near(contrast('#000000','#ffffff'),21);
 near(contrast('#777777','#ffffff'),4.47808945);
 const primary=srgbToOKLCH([1,0,0]);
 [0.62795536,.25768331,29.233886].forEach((n,i)=>near(primary[i],n,.00002));
 oklchToSrgb(...primary).forEach((n,i)=>near(n,i?0:1,.00001));
 const P1=[0,1,2].map(themePreset=>{
  const k={themePreset,accentLightness:.64},a=poor(k),b=repair(a);
  const before=tokens(a),after=tokens(b);
  const sample=str=>str.match(/[\d.]+(?=%)/g).map(v=>Number(v)/100);
  const measured=contrast(sample(after.accent),after.bg);near(measured,after.ratio,1e-10);near(contrast(after.accent,after.bg),measured,1e-10);
  const deltaH=hueDistance(srgbToOKLCH(sample(before.accent))[2],srgbToOKLCH(sample(after.accent))[2]);
  assert(before.ratio<4.5&&measured>=4.5&&after.fallbackRatio>=4.5&&deltaH<.01);
  assert.deepEqual(repair(b),b);
  return {themePreset,low:before.ratio,fixed:measured,deltaH,lightness:b.accentLightness}
 });
 const P2=[];
 for(const [w,h] of [[1600,900],[1080,1350],[1080,1920]])for(const r of [24,48,96]){
  const pts=poisson(w,h,r);
  assert(pts.length>=2);assert.deepEqual(poisson(w,h,r),pts);
  let sq=Infinity;
  pts.forEach(([x,y],i)=>{
   assert(0<=x&&x<w&&0<=y&&y<h);
   for(let j=0;j<i;j++)sq=Math.min(sq,(x-pts[j][0])**2+(y-pts[j][1])**2)
  });
  assert(sq>=r*r);
  P2.push({w,h,r,count:pts.length,min:Math.sqrt(sq)})
 }
 const P3=[23.44,0,-23.44].map(d=>solar(d));
 P3.forEach(({angle,projection,shadow},i)=>{
  assert(Math.abs(angle-[78.64,55.2,31.76][i])<.05);
  near(Math.atan2(projection,shadow)*180/Math.PI,angle)
 });
 assert(P3[0].shadow<P3[1].shadow&&P3[1].shadow<P3[2].shadow);
 const k={strokeRatio:.75,curveTension:.65},q=tokens(k);
 near(q.horizontal,81);near(q.vertical,108);near(q.horizontal/q.vertical,.75);
 const paths=[],errors=[];
 for(const curveTension of [.25,.65,.95]){
  const v={...k,curveTension},cp=controls(v);
  for(const j of [0,1]){
   const p=cubic(v,j);near(p.x,cp[j*3][0]);near(p.y,cp[j*3][1])
  }
  for(let i=1;i<20;i++){
   const t=i/20,d=.0001,a=cubic(v,t-d),b=cubic(v,t),c=cubic(v,t+d);
   const dx=(c.x-a.x)/(2*d),dy=(c.y-a.y)/(2*d),ddx=(a.x-2*b.x+c.x)/d**2,ddy=(a.y-2*b.y+c.y)/d**2;
   const approx=(dx*ddy-dy*ddx)/Math.hypot(dx,dy)**3;
   near(approx,b.curvature,1e-5);errors.push(Math.abs(approx-b.curvature))
  }
  const doc=svg(v);
  assert(doc.includes('width="400mm" height="256mm" viewBox="0 0 1600 1024"')&&!/NaN|Infinity/.test(doc));
  const ds=[...doc.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map(m=>m[1]);
  assert(ds.length>=3&&ds.every(p=>/^M.*Z$/i.test(p)));
  const H=doc.match(/id="horizontal"[^>]*d="M118 ([\d.]+).*? ([\d.]+) H118 Z"/)[0];
  const lengths=H.match(/M118 ([\d.]+).*? ([\d.]+) H118 Z/);
  near(+lengths[2]- +lengths[1],q.horizontal);
  const V=doc.match(/id="vertical"[^>]*V789.*?L([\d.]+) 789/);
  const rise=doc.match(/id="vertical"[^>]*L([\d.]+) 661 V789/);
  near(+rise[1]- +V[1],q.vertical);
  paths.push(ds.length)
 }
 assert.notEqual(svg({curveTension:.25}),svg({curveTension:.95}));
 const P4={horizontal:q.horizontal,vertical:q.vertical,ratio:q.horizontal/q.vertical,curvature:cubic(k,.5).curvature,maxError:Math.max(...errors),closed:paths};
 return {P1,P2,P3,P4}
}
