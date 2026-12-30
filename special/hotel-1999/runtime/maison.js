import * as T from './three.js'
import {kit,rand,gold as G,wood as W,ebony as E,iron as I,linen as L} from './atelier.js'
import {Y,slab,shot,clamp,ease} from './plan.mjs'
const pi=Math.PI,H=pi/2,green=0x133f34,red=0x7a1930,brass=0x83542e
export function maison(p){
 const K=kit(p),{scene,group,box:B,rod:R,ring:O,sphere:S,tube:F,light,glow,shadow,map,panel,text,target,lamp,plant,flush,hidden,outs,pick,put}=K
 scene.background=new T.Color(0x172132)
 const stages=Y.map(y=>group(scene,0,y,0)),doors=[],rain=[],fire=[],lips=[],screen=[],portals=[]
 const wall=(g,x,y,z,w,h,d,c)=>B(g,x,y,z,w,h,d,c)
 function frame(g,x,y,z,w,h,c=G,t=.037){
   for(let u of [-1,1]){B(g,x+u*w/2,y,z,t,h+t,t,c);B(g,x,y+u*h/2,z,w,t,t,c)}
 }
 function arch(g,x,z,y,r,w,c){
   O(g,x,y,z,r,w,c,0,0,pi);for(let k of [-1,1]){R(g,[x+k*r,0,z],[x+k*r,y,z],w,c);for(let h of [.12,.21,y-.09,y])R(g,[x+k*r,h,z],[x+k*r,h+.048,z],w*1.5,c)}
 }
 function curl(g,x,y,z,s,c=G){
   for(let j of [-1,1])F(g,[[x,y-s*.37,z],[x+j*s*.35,y+s*.12,z],[x+j*s*.22,y+s*.34,z],[x+j*s*.08,y+s*.23,z],[x+j*s*.17,y+s*.15,z]],.014,c,12)
   S(g,x,y+.18*s,z,.042,.093,.035,c,8)
 }
 function board(g,x,y,z,w,h,c){
    B(g,x,y,z,w,h,.066,c);frame(g,x,y,z+.04,w-.075,h-.075,brass,.025);frame(g,x,y,z+.043,w-.16,h-.16,E,.027)
 }
 function sconce(g,x,y,z,ry=0){
   let a=group(g,x,y,z,ry)
   S(a,0,0,0,.115,.22,.065,G);F(a,[[0,0,0],[0,-.035,.18],[0,.12,.23]],.023,G)
   S(a,0,.215,.23,.12,.17,.12,[0xffda88,1.25]);O(a,0,.116,.23,.104,.018,G,H);S(a,0,.4,.23,.05,.039,.05,G)
   light(a,0,.22,.34,0xffb343,.92,2.3);glow(a,0,.18,.31,1.59,0xffa737,.55)
 }
 function book(g,x,y,z,i=0){
    let a=group(g,x,y,z,rand()*.48-.24)
    B(a,0,.025,0,.31,.04,.211,L);for(let k of [.004,.049])B(a,0,k,0,.324,.009,.22,[red,E,green][i%3])
    B(a,-.16,.027,0,.014,.054,.222,W)
    B(a,0,.056,0,.16,.004,.041,G)
 }
 function table(g,x,z,r=.53,h=.8){
    shadow(g,x,0,z,1.9,1.32)
    for(let [u,v,w,c] of [[.01,.08,.31,E],[.06,.13,.19,G],[.13,h,.061,W],[h-.12,h,.19,G],[h-.063,h,r,W]])R(g,[x,u,z],[x,v,z],w,c,w,32)
    O(g,x,h-.03,z,r,.016,G,H)
 }
 function pane(g,x,y,z,w,h,img,ry=pi){
    let a=group(g,x,y,z,ry);panel(a,0,0,0,w,h,img)
    return a
 }
 function drizzle(g,x,y,z,w,h,ry=0,rx=0){
   const a=group(g,x,y,z,ry);a.rotation.x=rx
   const m=map(512,512,c=>{for(let i=0;i<490;i++){let u=rand()*512,v=rand()*512;c.strokeStyle='rgba(184,224,255,'+(.13+rand()*.53)+')';c.lineWidth=rand()*1.4+.25;c.beginPath();c.moveTo(u,v);c.lineTo(u+1,v+rand()*19);c.stroke()}})
   m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(w/2,h/2);rain.push(m)
   panel(a,0,0,0,w,h,m,0,0,.67,true)
 }
 // Each landing has a hole in the floor and an independent architectural shell.
 for(let i=0;i<4;i++){
   const g=stages[i],c=[green,0x47717a,red,0x4d777a][i],w=[green,0xbb7765,0xad6231,0xe5bf8b][i]
   const cover=group(g);hidden.push(cover)
   for(let [x,z,a,b] of slab)B(g,x,-.105,z,a,.21,b,0x49302a)
   B(g,-.75,-.107,i?8.7:6.3,8.5,.21,i?6.38:1.6,W)
   B(cover,-.75,4.22,i?6.53:4.1,8.5,.18,i?10.8:5.9,w)
   B(g,-.75,2,-1.19,8.5,4.3,.12,c)
   for(let s of [-1,1]){
     let a=group(s>0?cover:g,s*1.17,0,0,-s*H)
     B(a,0,2,0,2.31,4.25,.115,0x263938)
     for(let x of [-.94,0,.94])B(a,x,2,.08,.07,4.28,.09,I)
     for(let y of [.19,1.04,2.44,3.64])B(a,0,y,.092,2.2,.056,.05,brass)
     curl(a,0,1.74,.11,1.21)
     B(g,s*1.09,2.1,1.165,.144,4.22,.2,I)
     for(let k of [-1,1])R(g,[s*1.09+k*.047,.01,1.295],[s*1.09+k*.047,3.19,1.295],.024,G)
     B(g,s*1.08,.21,1.22,.29,.42,.34,E)
   }
   B(g,0,3.58,1.12,2.16,1.35,.16,E)
   if(i)for(let y of [2.91,3.05,3.66,3.79,4.04])B(g,0,y,1.253,2.39,.054,.122,G)
   if(i)arch(g,0,1.268,2.36,1.02,.047,G)
   if(i)for(let s of [-1,1])curl(g,s*.76,3.35,1.27,.52)
   if(i)text(g,0,3.29,1.318,1.09,.31,'A S C E N S E U R')
   text(g,0,3.31,-1.104,1.23,.5,['RÉCEPTION','204','308','501'][i])
   light(g,0,2.19,1.55,i?0x54e8e5:0xfeb059,1.55,3.5)
   if(!i)continue
   for(let j of [-1,1]){
    let a=group(j>0?cover:g,j*1.5,0,3.32,-j*H)
    B(a,0,2,0,4.55,4.42,.14,i===2?0xc88636:c)
    for(let x of [-1.72,-.86,0,.86,1.72]){
      board(a,x,.58,.109,.86,1.16,i===2?red:W);frame(a,x,2.41,.102,.77,2.02,brass,.023)
      if(i===2)curl(a,x,2.22,.122,.61,E)
    }
    for(let h of [.1,1.14,1.225,3.54,3.67,3.94])B(a,0,h,.144,4.5,.065,.1,h===1.14?G:E)
    for(let u of [-1.72,0,1.72])sconce(a,u,1.94,.146)
    B(j>0?cover:g,j*1.73,2.04,1.071,1.11,4.14,.15,c)
    B(j>0?cover:g,j*2.54,2.05,5.55,3.25,4.21,.16,w)
    B(j>0?cover:g,j>0?3.49:-3.94,2.05,8.72,.15,4.2,6.48,w)
    for(let h of [.13,.95,3.65,3.82])B(j>0?cover:g,j>0?3.36:-3.83,h,8.74,.135,.074,6.31,G)
   }
   B(cover,0,3.52,5.55,1.91,1.28,.155,c)
   B(g,0,.012,3.32,1.86,.018,4.27,i===2?red:0x2d5052)
   for(let x of [-.855,-.79,.79,.855])B(g,x,.026,3.32,.025,.009,4.27,G)
   for(let z=1.56;z<5.2;z+=.36)B(g,0,.031,z,.22,.008,.22,brass,0,0,.785)
   frame(g,0,1.43,5.415,1.88,2.94,E,.136);frame(g,0,1.47,5.33,1.95,3,G,.047)
   frame(g,0,1.47,5.65,1.96,3.03,W,.095);text(g,0,3.24,5.393,1.66,.29,['','L’ATELIER','LA NUIT','LA MER'][i],'#2c2020','#f5bc67',pi)
   let d=group(g,-.897,0,5.51);doors.push(d)
   B(d,.9,1.41,0,1.796,2.82,.115,i===2?red:W,.034)
   for(let k of [-1,1]){
     let a=group(d,.9,0,k*.067,k<0?pi:0)
     for(let [y,h] of [[.52,.77],[1.83,1.53]]){board(a,0,y,0,1.48,h,i===2?0x632031:0x613021);frame(a,0,y,.051,1.27,h-.22,G,.019)}
     text(a,0,1.89,.066,.61,.346,['','204','308','501'][i])
     curl(a,0,2.33,.064,.48)
     S(a,k*.689,1.075,.103,.074,.158,.044,G);S(a,k*.689,1.129,.18,.075,.075,.079,G)
     S(a,k*.689,1.015,.149,.019,.028,.009,I)
   }
   target(d,'door',.9,1.4,0,1.8,2.81,.36)
   light(g,0,2.16,4.39,i===1?0x42faff:0xffb755,1.05,3.3)
   light(g,0,1.59,6.92,0xff9b48,.97,3.21)
   if(i<3){
    B(g,-.21,2.05,11.99,7.53,4.21,.16,w)
    for(let k of [-1,1])for(let y of [.08,1.13,3.68])B(g,2.9*k,y,11.84,1.65,.072,.11,G)
   }
 }
 // moving wrought-iron car, cross-braces slide across the view
 const car=group(),gate=group(car,0,0,1.015)
 B(car,0,-.062,0,2.2,.124,2.2,E);B(car,0,2.84,0,2.2,.12,2.2,E)
 for(let x of [-1,1])for(let z of [-1,1]){R(car,[x,0,z],[x,2.83,z],.047,I);for(let y of [.2,1,2.32])O(car,x,y,z,.058,.013,G,H)}
 for(let j of [-1,0,1]){
    let a=group(car,j*1.014,0,j?0:-1.018,-j*H)
    B(a,0,.4,0,2,.8,.058,W)
    for(let x of [-.66,0,.66])board(a,x,.4,.06,.63,.7,E)
    for(let i=-6;i<=6;i++){let x=i*.157;R(a,[x,.8,0],[x,2.81,0],.015,I);S(a,x,2.31,0,.028,.044,.028,G)}
    for(let y of [.8,1.01,2.34,2.72])B(a,0,y,.068,2,.036,.049,G)
    for(let x of [-.68,0,.68])curl(a,x,1.58,.034,.82,I)
 }
 for(let k=-5;k<=5;k++){
   for(let s of [-1,1])for(let j=0;j<4;j++)R(gate,[k*.19-s*.094,j*.679,0],[k*.19+s*.094,(j+1)*.679,.016],.016,I)
   for(let j=0;j<4;j++)S(gate,k*.19,.34+j*.679,.023,.027,.029,.023,G,8)
 }
 B(gate,1.008,1.38,.007,.04,2.76,.05,G);target(gate,'gate',0,1.39,0,2.08,2.78,.11)
 S(car,0,2.709,0,.46,.14,.46,[0xffca71,1.24]);O(car,0,2.728,0,.43,.038,G,H);light(car,0,2.45,0,0xffaf4c,2.06,3.54)
 for(let u of [-1,1])sconce(car,u*.72,1.9,-.92)
 // Hand-painted enamel in the cab, raised iron framing and a narrow strip of light
 function piece(sx,sy,w,h){return map(w,h,c=>c.drawImage(p.nuit.image,sx,sy,w,h,0,0,w,h))}
 const cab=panel(car,0,1.45,-.978,1.97,2.88,piece(1305,547,92,364))
 cab.material.color.setHex(0xffe9d6)
 glow(car,0,1.72,-.74,3.22,0xff9036,.48)
 for(let x of [-.34,.34])for(let y of [.41,1.37,2.162])curl(car,x,y,-.878,.69,0x310f0d)
 
 const pad=group(car,.957,1.47,.55,-H)
 B(pad,0,0,0,.24,.93,.07,brass,.024)
 for(let i=0;i<4;i++){S(pad,0,.3-i*.2,.07,.076,.076,.034,G);text(pad,0,.3-i*.2,.106,.077,.086,'5320'[i],'#4d3220','#ffdb93',0,'Georgia',false);target(pad,'lift'+(3-i),0,.3-i*.2,.081,.15,.15,.1)}

 // Street window and the register
 const a=stages[0],window0=group(a,-4.82,0,3.02,H)
 pane(window0,0,1.55,-2.1,14.1,7.4,p.paris,0).children[0].material.color.setHex(0x829799)
 for(let j of [-2.64,0,2.64]){
    arch(window0,j,0,2.43,1.26,.081,W);arch(window0,j,.02,2.43,1.17,.026,G)
    for(let x of [-.55,0,.55])B(window0,j+x,1.39,.03,.042,2.3,.075,E)
    for(let y of [.27,1.07,2.43])B(window0,j,y,.02,2.61,.065,.12,W)
    for(let k=1;k<6;k++)R(window0,[j,2.43,.02],[j+1.17*Math.cos(pi*k/6),2.43+1.17*Math.sin(pi*k/6),.02],.018,G)
    O(window0,j,2.43,.023,.36,.027,G,0,0,pi)
    drizzle(window0,j,1.86,-.08,2.63,3.72)
 }
 light(a,-4.26,2.16,3.22,0x70cddd,1.17,5.53)
 const porch=group(a,0,0,1.39)
 const liftRim=map(704,922,ctx=>{
    ctx.drawImage(p.nuit.image,988,12,704,922,0,0,704,922)
    ctx.globalCompositeOperation='destination-out'
    ctx.beginPath();ctx.moveTo(169,930);ctx.lineTo(169,462);ctx.bezierCurveTo(169,222,535,222,535,462);ctx.lineTo(535,930);ctx.closePath();ctx.fill()
 })
 const iron=panel(porch,0,2.074,0,3.21,4.15,liftRim);iron.material.alphaTest=.44
 const backArch=group(a,-2.871,0,.32)
 const border=map(521,794,ctx=>{
    ctx.drawImage(p.nuit.image,493,1,521,794,0,0,521,794)
    ctx.globalCompositeOperation='destination-out'
    ctx.beginPath();ctx.moveTo(51,808);ctx.lineTo(51,497);ctx.bezierCurveTo(51,275,458,275,458,497);ctx.lineTo(458,808);ctx.closePath();ctx.fill()
 })
 const cut=panel(backArch,0,2.064,0,3.134,4.113,border);cut.material.alphaTest=.34
 for(let side of [-1,1]){
   const iris=group(porch,side*.837,0,.034)
   for(let k=0;k<3;k++)R(iris,[side*k*.038,0,0],[side*k*.038,2.01,0],.021,k===1?0x73422a:0x161418)
   for(let y of [.41,1.34,2.022]){curl(iris,.169*side,y,0,.589,0x131316);S(iris,0,y,0,.053,.074,.053,0x3a211c)}
   for(let k=0;k<9;k++){
    let rot=k*pi/18,o=group(porch,side*.877*Math.cos(rot),2.017+.871*Math.sin(rot),.019)
    o.rotation.z=side*rot;curl(o,side*.053,.09,.04,.241,0x201313)
   }
 }
 arch(porch,0,.055,2.016,.865,.041,0x211718)
 arch(porch,0,.059,2.016,.816,.015,0x784724)
 const floorArt=panel(a,-.548,.031,4.163,8.4,5.5,piece(401,944,1470,188),0,-H)
 floorArt.material.color.setHex(0xad9471)
 const lightFall=glow(porch,0,1.21,.078,4.5,0xff8c3c,.112)
 const rug=group(a,-.19,0,3.98)
 for(let x of [-1.73,1.73])for(let i=0;i<2;i++)B(rug,x+i*.08,.035,0,.019,.005,4.8,0x701e18)
 
 B(a,-3.025,2.01,-.96,3.55,4.24,.16,green)
 B(hidden[0],3.5,2.06,3,.16,4.24,8.24,green)
 for(let j=0;j<8;j++){let z=-.52+j*1.02;let u=group(hidden[0],3.34,0,z,-H);board(u,0,.6,0,1,1.2,W);frame(u,0,2.51,0,.89,2.28,G);if(j%2)sconce(u,0,2.35,.06)}
 for(let y of [3.64,3.82,3.99])B(a,-3.025,y,-.78,3.6,.072,.12,G)
 for(let x of [-4.64,-1.39,1.38,3.22]){
   R(a,[x,0,1.27],[x,4.12,1.27],.11,green,.101,16)
   for(let y of [.1,.38,1.11,2.89,3.61,3.78,3.88])R(a,[x,y,1.27],[x,y+.061,1.27],.177,G,.157,16)
 }
 for(let i=0;i<6;i++)B(hidden[0],-.76,4.014,-.33+i*1.32,8.35,.2,.16,E)
 for(let i=0;i<14;i++)for(let j=0;j<10;j++){
   let x=-4.65+i*.59,z=1.45+j*.59
   B(a,x,.003,z,.581,.012,.58,(i+j)%2?0x316158:0x214038);B(a,x+.29,.019,z+.29,.094,.009,.094,G,0,0,.7854)
 }
 // cherry pigeonholes
 let rack=group(a,-2.84,1.98,-.37)
 B(rack,0,0,0,2.44,1.89,.22,E);frame(rack,0,0,.13,2.47,1.94,G,.051)
 for(let j=0;j<6;j++){
    B(rack,0,-.88+j*.309,.19,2.44,.044,.29,W)
    for(let i=0;i<8;i++){
      let x=-1.061+i*.303,y=-.735+j*.309
      if(rand()<.41){S(rack,x,y+.047,.187,.026,.029,.029,G,8);R(rack,[x,y+.04,.19],[x,y-.083,.19],.009,G);S(rack,x,y-.06,.2,.042,.062,.014,[brass,.49],8)}
      else if(rand()<.28)B(rack,x,y-.083,.225,.239,.09,.095,0xe8cc96)
      B(rack,x,y-.137,.338,.123,.037,.015,brass)
    }
 }
 for(let i=0;i<=8;i++)B(rack,-1.21+i*.303,0,.178,.028,1.86,.27,W)
 R(a,[-2.88,3.3,1.023],[-2.88,2.51,1.023],.014,brass)
 S(a,-2.88,2.42,1.023,.122,.128,.122,[0xffbe65,1.13],16)
 glow(a,-2.88,2.42,1.12,1.54,0xff9037,.54)
 light(a,-2.59,2.53,.71,0xffab5e,1.22,3.42)
 let desk=group(a,-2.91,0,2.21)
 shadow(desk,0,.018,0,4.42,2.18)
 B(desk,0,.479,0,3.05,.91,.867,green,.047)
 for(let y of [.084,.19,.828,.91])B(desk,0,y,0,3.087,.048,.927,G,.011)
 B(desk,0,.975,0,3.28,.118,1.02,0x276754,.046)
 const marble=panel(desk,0,.493,.488,3.067,.823,piece(488,772,511,168))
 marble.material.color.setHex(0xb5dac8)
 for(let x of [-1.5,1.5])R(desk,[x,.06,.499],[x,.935,.499],.035,0x79523a)
 for(let j=0;j<14;j++){let x=rand()*2.9-1.52;F(desk,[[x,1.036,.44],[x+.15,1.037,.293],[x+.135,1.036,.184],[x+.26,1.036,-.12]],.0031,0x7a9462,6)}
 const crt=group(desk,.32,1.04,.081,.25)
 B(crt,0,.05,0,.471,.092,.404,0xc6b995,.023);B(crt,0,.31,-.092,.496,.384,.397,0xe9d3a4,.073)
 B(crt,0,.304,.116,.639,.516,.214,0xefe1bc,.043);B(crt,0,.324,.223,.56,.396,.032,0x928572,.018)
 B(crt,0,.324,.234,.538,.381,.026,0x132529,.014)
 for(let k=0;k<8;k++)B(crt,.253,.316,-.105+k*.024,.012,.16,.009,E)
 for(let k=0;k<4;k++)B(crt,.05+k*.037,.093,.231,.024,.019,.015,0x9a8b66)
 S(crt,.226,.095,.23,.012,.011,.007,[0x92ffe2,1.6])
 function crtMap(time){return map(768,512,(c,w,h)=>{
   c.fillStyle='#072728';c.fillRect(0,0,w,h);c.fillStyle=c.shadowColor='#7fffe2';c.textAlign='center';c.shadowBlur=18
   c.font='bold 46px monospace';c.fillText(time?'01.01.2000':'31.12.1999',384,140)
   c.font='bold 163px monospace';c.fillText(time?'00:00':'23:58',384,322)
   c.font='28px monospace';c.fillText('•   H Ô T E L    /    P A R I S   •',384,414)
   c.fillStyle='#03111566';for(let y=0;y<h;y+=6)c.fillRect(0,y,w,2)
 })}
 let crtImg=[crtMap(0),crtMap(1)],lcd=panel(crt,0,.322,.263,.509,.352,crtImg[0])
 let grid=new T.PlaneGeometry(.51,.352,32,24),pos=grid.attributes.position
 for(let i=0;i<pos.count;i++)pos.setZ(i,.018*(1-(pos.getX(i)/.256)**2)*(1-(pos.getY(i)/.177)**2))
 lcd.geometry.dispose();lcd.geometry=grid
 light(crt,.04,.32,.497,0x50ffed,.56,1.43);glow(crt,0,.31,.322,1.16,0x3bffdf,.22);target(crt,'crt',0,.303,0,.64,.54,.59)
 sconce(a,-4.073,1.426,1.757,.582)
 for(let j=0;j<3;j++)book(desk,-.233,1.042+j*.056,.17,j)
 const bell=group(desk,1.309,1.04,.199)
 R(bell,[0,0,0],[0,.032,0],.117,E,.111,24);S(bell,0,.05,0,.103,.081,.103,G,22);S(bell,0,.14,0,.026,.016,.026,G);target(bell,'bell',0,.09,0,.237,.179,.237)
 function key(g){
   O(g,0,0,0,.052,.012,G,H);R(g,[.045,0,0],[.222,0,0],.012,G);for(let u of [.174,.19,.216])B(g,u,0,.021,.013,.02,.037,G)
   S(g,-.107,0,.004,.074,.009,.042,[G,.62,.85]);O(g,-.181,0,0,.023,.007,G,H)
   for(let u=0;u<19;u++)F(g,[[-.201,0,0],[-.249,.003,rand()*.022-.01],[-.338-rand()*.019,0,.067*rand()-.021]],.0044,u%2?0xcc1833:red,5)
   O(g,-.249,0,0,.015,.004,G,0,H)
 }
 const deskKey=group(desk,.9,1.055,.347,.22);key(deskKey);target(deskKey,'key',-.035,.04,0,.574,.115,.156)
 const hand=group();key(hand)
 S(hand,.02,-.045,.03,.076,.054,.083,0x97714c)
 for(let j=0;j<4;j++)S(hand,-.04+j*.03,-.014,.05,.024,.031,.054,0xb58961)
 R(hand,[.038,-.054,.068],[.43,-.31,-.06],.074,[0x55633a,.63],.13,16)
 R(hand,[.067,-.068,.057],[.124,-.115,.042],.083,[red,.57],.089,18)
 let entry=group(hidden[0],0,0,7.05,pi);doors.unshift(group(entry,-.9,0,0))
 for(let s of [-1,1])B(entry,s*2.97,2,0,4.14,4.2,.14,green)
 B(entry,0,3.55,0,1.81,1.29,.143,green)
 board(doors[0],.899,1.43,.03,1.79,2.86,W);S(doors[0],1.55,1,.14,.076,.076,.07,G);target(doors[0],'door',.9,1.4,0,1.8,2.8,.25)
 pane(entry,0,1.47,-2.46,9,6,p.paris,0)
 plant(a,1.994,.022,1.99,1.23);sconce(a,1.52,2.14,1.31)
 for(let k=0;k<2;k++){
   let chair=group(a,2.39,0,3.41+1.42*k,-1.21)
   shadow(chair,0,.017,0,1.92,1.79);B(chair,0,.363,0,1.17,.444,1.01,red,.17)
   B(chair,0,.689,-.43,1.24,.926,.32,red,.16,-.19)
   for(let j of [-1,1])B(chair,j*.51,.57,0,.236,.487,.981,red,.107)
 }
 table(a,2.1,5.83,.49);lamp(a,2.1,.803,5.83,1.34)
 for(let z of [6.38]){
   let a1=group(a,-.11,3.24,z)
   R(a1,[0,.72,0],[0,-.22,0],.024,G);S(a1,0,-.21,0,.108,.131,.108,G)
   for(let n=0;n<8;n++){let u=group(a1,0,0,0,n*pi/4);F(u,[[0,-.17,0],[.35,-.21,0],[.51,.039,0]],.022,G);S(u,.51,.063,0,.091,.135,.091,[0xffcc77,1.26]);glow(u,.51,.09,0,.64)}
   light(a1,0,-.19,0,0xffbd75,1.43,4.1)
 }

 // 204 • herringbone parquet and sloping attic
 const att=stages[1]
 const art=group(att,-1.06,0,9.73,pi-.34)
 for(let i=-19;i<=18;i++)for(let j=-5;j<6;j++)for(let k=0;k<2;k++){
   let l=.72,w=.144,x=i*w+j*l+(k?.72:.36),z=i*w-j*l+(k?.36:.072)
   if(x< -3.86||x>3.44||z< -2.95||z>3.02)continue
   B(att,x,.013,z+8.72,k?w-.005:l-.005,.019,k?l-.005:w-.005,[0x8b4525,0x954421,0xb76a37,0xb8824d,0x94512b][Math.floor(rand()*5)])
 }
 let dorm=group(att,0,2.99,10.81,pi);dorm.rotation.x=.628
 B(dorm,0,0,-.06,7.76,3.16,.125,0x533131)
 const sky=p.mer.clone();sky.repeat.set(.57,.489);sky.offset.set(.057,.51);sky.needsUpdate=true
 pane(dorm,0,0,.017,5.05,2.57,sky,0)
 drizzle(dorm,0,0,.026,5.06,2.58)
 for(let x=-3.36;x<=3.4;x+=.84)B(dorm,x,0,.073,.089,3.34,.133,E)
 for(let y of [-1.31,-.08,1.31])B(dorm,0,y,.081,5.33,.097,.11,W)
 for(let x of [-3.35,0,3.35])B(att,x,3.85,7.81,.168,.31,4.45,W)
 light(att,-.47,3.21,9.78,0x559cff,2.5,5.22)
 for(let k of [-1,1])R(art,[k*.591,.016,0],[k*.19,2.26,0],.038,0xbd6c2c)
 R(art,[0,0,-.59],[0,2.19,0],.042,W);B(art,0,1.33,0,.103,2.39,.09,W)
 B(art,0,.684,.11,1.69,.088,.264,0xb87938);B(art,0,1.361,.094,1.375,1.226,.094,L)
 panel(art,0,1.36,.145,1.29,1.144,p.paris)
 for(let i=0;i<23;i++)B(art,rand()*1.26-.63,1.932-rand()*.042,.148,.052+rand()*.093,rand()*.122,.004,L,0,0,0,rand()*.36)
 B(art,0,2.016,.1,.37,.1,.18,W);shadow(art,0,.022,0,2.27,1.29)
 target(art,'art',0,1.25,.086,1.41,1.55,.2)
 for(let i=0;i<9;i++)S(art,rand()*1.44-.72,.733,.212,.06,.023,.032,[red,0x456399,0x86c78c,0xffcc38][i%4])
 table(att,-2.16,8.73,.734,.763)
 lamp(att,-2.44,.77,8.75,1.48)
 S(att,-1.906,.786,8.518,.294,.026,.198,0xe6b580)
 for(let j=0;j<9;j++)S(att,-1.9+.219*Math.cos(.64*j),.817,8.5+.137*Math.sin(.64*j),.038,.019,.036,[0xe32112,0x165397,0xeb9f0f,0x28a062][j%4])
 R(att,[-1.68,.819,8.41],[-2.12,.834,8.51],.009,I)
 function jar(g,x,y,z){
    R(g,[x,y,z],[x,y+.228,z],.077,green,.068,16)
    O(g,x,y+.22,z,.075,.009,G,H);B(g,x,y+.107,z-.07,.082,.067,.005,L)
    for(let k=0;k<9;k++){let dx=x+rand()*.38-.19,dz=z+rand()*.2-.1,dy=y+.31+rand()*.26;R(g,[x,y+.142,z],[dx,dy,dz],.007,W);R(g,[dx,dy,dz],[dx,dy+.065,dz],.017,[G,red,L][k%3],.006)}
 }
 jar(att,-1.935,.763,8.96)
 for(let i=0;i<4;i++){
    let q=group(att,2.65-i*.391,.01,11.221-i*.274,pi+rand()*.25);q.rotation.x=-.26
    B(q,0,.82,0,1.45,1.624,.052,W);frame(q,0,.82,.048,1.4,1.57,G);panel(q,0,.82,.051,1.34,1.5,i%2?p.mer:p.paris)
 }
 for(let j=0;j<6;j++)book(att,1.95,.034+j*.055,8.76,j)
 table(att,2.36,9.78,.628,.706);lamp(att,2.36,.709,9.78,1.77);plant(att,2.92,.033,8.47,1.09,true)
 // 308 • venetian blinds
 const suite=stages[2],window3=group(suite,0,2.02,11.69,pi)
 pane(window3,0,0,0,5.49,3.26,p.paris,0)
 for(let j of [-1,0,1])frame(window3,j*1.78,0,.065,1.78,3.21,W,.105)
 for(let y=-1.52;y<1.58;y+=.132)B(window3,0,y,.13,5.39,.036,.127,0x231322,0,.29)
 for(let [w,h] of [[1.04,.34],[.34,1.04]])B(window3,-.34,.23,.086,w,h,.021,[0x1aff7b,1.43])
 glow(window3,-.34,.26,.264,2.85,0x13ff69,.77);light(window3,-.24,.2,.38,0x1dff86,1.95,4.23)
 for(let s of [-1,1])for(let j=0;j<9;j++)R(window3,[s*(2.384+j*.12),-1.99,.19],[s*(2.481+j*.08),1.93,.217],.112,[red,0x691934][j%2],.109,10)
 for(let x of [-3.56,-1.25]){
    R(suite,[x,.01,10.94],[x,1.56,10.94],.049,G);S(suite,x,1.58,10.94,.085,.122,.085,G)
 }
 shadow(suite,-2.4,0,9.31,4,5)
 B(suite,-2.41,.29,9.44,2.37,.46,3.09,W,.089)
 B(suite,-2.41,.568,9.42,2.41,.266,3.16,L,.133)
 B(suite,-2.41,.634,8.94,2.42,.27,2.29,0xf6b599,.13)
 B(suite,-2.41,.741,8.48,2.44,.118,.83,red,.059)
 for(let x of [-2.97,-1.86])S(suite,x,.743,10.49,.58,.166,.382,L,18)
 table(suite,-.74,10.67,.401,.667);lamp(suite,-.74,.67,10.67,1.57)
 const cd=group(suite,1.014,.792,9.255,pi+.46)
 table(suite,1.014,9.255,.568,.786)
 let disk=group(cd,0,.066,.08)
 R(cd,[0,0,.08],[0,.052,.08],.209,0x326b95,.201,48);O(cd,0,.067,.08,.191,.018,[0x67cdff,.55,.89],H)
 R(disk,[0,0,0],[0,.008,0],.17,[0xd4e6ee,.49,.51],.17,48)
 for(let j=0;j<7;j++)O(disk,0,.011,0,.064+j*.014,.0019,[0x6fafd3,.69],H)
 for(let i=0;i<3;i++){
   let f=group(disk,0,0,0,i*2.094)
   for(let j=0;j<6;j++){let u=group(f,0,0,0,j*.057);B(u,.111,.011,0,.108,.002,.007,[[0x739af8,0xa2ebff,0xe8c5ff,0xffb783,0xf4f4ab,0x92fafe][j],.94])}
 }
 S(cd,0,.088,.08,.042,.019,.042,I);O(cd,0,.09,.08,.051,.006,G,H)
 const shell=new T.Mesh(new T.CylinderGeometry(.203,.203,.034,48),new T.MeshBasicMaterial({transparent:true,color:0x65dcff,opacity:.28,depthWrite:false}))
 shell.position.set(0,.09,.08);cd.add(shell)
 B(cd,0,.066,.262,.216,.054,.051,0x519bbb,.022)
 text(cd,0,.069,.29,.104,.031,'04   1:59','#112336','#acf3db',0,'monospace',false)
 for(let j of [-1,1])S(cd,j*.078,.068,.29,.014,.013,.006,L)
 target(cd,'cd',0,.043,.087,.454,.171,.422)
 F(cd,[[.18,.026,.1],[.283,.013,.194],[.406,.011,.108],[.309,.019,-.191],[.151,.07,-.182]],.006,I)
 O(cd,0,.097,-.18,.197,.011,I,0,0,pi)
 for(let x of [-.18,.18])S(cd,x,.081,-.18,.05,.097,.092,I)
 R(cd,[-.285,0,.117],[-.285,.036,.117],.072,G,.054)
 R(cd,[-.285,.03,.117],[-.285,.195,.117],.048,[0x39ce87,.56,.79],.064,26)
 for(let u of [.03,.197,.297])O(cd,-.285,u,.117,.056+.078*u,.0045,[0xcaf6da,.72,.64],H)
 for(let x of [-.352,-.22])R(cd,[x,.19,.117],[x,.294,.117],.002,L)
 light(cd,.23,.64,.25,0x82e9ff,.60,2.06)
 table(suite,2.65,10.17,.61,.65);lamp(suite,2.56,.65,10.11,1.8);plant(suite,2.75,0,8.51,.96)
 for(let i=0;i<5;i++)sconce(suite,-3.81,2.04,6.24+i*1.18,H)

 // 501 • salt wind
 const top=stages[3],sea=group(top,0,0,0)
 B(top,-.26,-.142,12.91,7.46,.27,2.13,E)
 for(let i=0;i<12;i++)for(let j=0;j<13;j++)B(top,-3.52+i*.608,.005,5.946+j*.642,.604,.021,.64,(i+j)%2?0xf6deb3:0x1c2028)
 for(let x of [-2.33,0,2.33]){
   arch(top,x,11.89,2.618,1.103,.135,L);arch(top,x,11.723,2.618,1.069,.035,G)
   for(let k=0;k<8;k++)R(top,[x,2.618,11.822],[x+Math.cos(k*pi/8)*1.07,2.618+Math.sin(k*pi/8)*1.07,11.822],.015,W)
   O(top,x,2.618,11.823,.403,.023,W,0,0,pi)
   for(let s of [-1,1]){
      let f=group(top,x+s*1.044,0,11.79);frame(f,-s*.52,1.326,0,1.028,2.59,W,.069)
      for(let y of [.33,1.223,2.021])B(f,-s*.52,y,0,1.03,.031,.055,G)
      B(f,-s*.52,1.33,0,.035,2.55,.04,W);if(!x)portals.push([f,s])
   }
 }
 light(top,0,2.67,11.51,0x9ac5ff,2.2,5)
 for(let j of [-1,1]){
   light(top,j*2.56,1.75,9.76,0xffb554,1.71,3.7);plant(top,j*2.93,.025,10.64,1.25,false)
   table(top,j*2.6,8.57,.65);lamp(top,j*2.6,.802,8.57,1.5)
   sconce(top,j*1.167,2.38,11.565,pi)
 }
 const {N}=T
 for(let s of [-1,1]){
   let mat=new T.MeshBasicNodeMaterial({transparent:true,side:T.DoubleSide,depthWrite:false})
   let {uv,vec3,positionLocal,sin}=N,q=uv(),w=q.y.oneMinus(),t=p.clock
   let fold=q.x.mul(30).add(q.x.mul(11).add(w.mul(5.8)).sin().mul(1.26)).add(w.mul(4)).add(t.mul(1.3).add(w.mul(4)).sin().mul(1.44))
   let swell=t.mul(1.19).sub(w.mul(4.8)).add(s).add(q.x.mul(5.31).sin().mul(.5)).sin()
   mat.positionNode=positionLocal.add(vec3(swell.mul(.293).add(.08).mul(w).mul(s),swell.mul(.074).add(fold.sin().mul(.048)).mul(w),fold.sin().mul(.129).sub(w.mul(swell.mul(.31).add(.35)))))
   let lit=fold.cos().mul(.136).add(.724).add(N.texture(p.pigment,q).x.mul(.11))
   mat.colorNode=vec3(.953,.88,.762).mul(lit)
   mat.opacityNode=fold.sin().mul(.104).add(.45).add(N.texture(p.pigment,q).x.mul(.12)).add(N.step(.483,q.x.sub(.5).abs()).mul(.32))
   let cloth=new T.Mesh(new T.PlaneGeometry(1.24,3.72,64,48),mat);cloth.position.set(s*1.45,1.978,10.56);top.add(cloth)
   target(top,'veil',s*1.39,2,10.98,1.2,3.51,.32)
 }
 for(let y of [.15,.81,1.02])B(top,0,y,13.905,7.42,.045,.061,y>1?G:I)
 for(let j=-9;j<=9;j++){
   let x=j*.397;R(top,[x,0,13.91],[x,1.02,13.91],.018,I)
   curl(top,x,.497,13.921,.499,I);S(top,x,.916,13.91,.047,.067,.043,G,8)
 }
 target(top,'mer',0,.73,13.88,7,1.1,.161)
 const coast=pane(sea,0,1.34,31,48,19.95,p.mer)
 const water=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
 const st=N.uv(),dist=N.smoothstep(.45,.49,st.y).oneMinus(),phase=st.y.mul(232).add(st.x.mul(45)).add(p.clock.mul(1.56)),phase2=st.y.mul(83).sub(st.x.mul(19)).sub(p.clock.mul(1.36))
 water.colorNode=N.texture(p.mer,st.add(N.vec2(phase2.cos().mul(.003),phase.sin().mul(.0023)).mul(dist))).rgb.mul(dist.mul(.076).mul(phase2.sin()).add(1))
 coast.children[0].material.dispose();coast.children[0].material=water
 for(let j=0;j<2;j++){
   let z=8.53+j*.28
   for(let k=0;k<14;k++)S(suite,-3.5+k*.164,.789,z,.091,.038+rand()*.028,.227,0x822536,9)
 }
 const poster=group(hidden[2],3.348,1.94,8.51,-H);B(poster,0,0,0,1.76,2.19,.081,E);frame(poster,0,0,.068,1.73,2.18,G)
 panel(poster,0,.21,.078,1.53,1.54,p.mer);text(poster,0,-.79,.078,1.55,.35,'LA  DERNIÈRE  NUIT')
 for(let k=0;k<4;k++){
   let a=group(att,-1.46,.025,7.86+k*.3,pi+k*.62)
   B(a,0,0,0,.45,.009,.32,L);B(a,0,.008,0,.382,.004,.243,[W,red,green,G][k])
 }
 for(let u=0;u<2;u++){
  let c=group(att,1.416,.042+.35*u,7.94,pi+.22+u*.15)
  B(c,0,.155,0,.74,.318,.39,u?0x7d4529:0x482126,.055)
  for(let s of [-1,1]){B(c,s*.24,.16,0,.051,.326,.405,E,.023);B(c,s*.241,.16,.216,.069,.079,.017,G)}
  F(c,[[-.11,.19,.21],[-.09,.19,.277],[.09,.19,.277],[.11,.19,.21]],.016,G)
 }
 for(let j of [1,2,3]){
    const d=doors[j];const latch=group(d,1.586,1.014,-.224);lips.push(latch)
    O(latch,0,0,-.06,.064,.012,G);R(latch,[0,0,0],[0,0,-.06],.014,G)
    S(latch,0,-.099,-.07,.043,.075,.013,G)
    for(let k=0;k<8;k++)R(latch,[0,-.16,-.07],[rand()*.058-.029,-.29-rand()*.033,-.06-rand()*.033],.007,red)
 }
 for(let k=0;k<96;k++){let u=rand()*2*pi,v=rand()*1.76,a=v*Math.cos(u),b=v*Math.sin(u);S(att,a,2.1+b*.6,11.83,.011,.016,.008,[G,.69],6)}
 
 for(let s of [-1,1])pane(sea,s*20,1.34,17.8,27,21,p.mer,-s*H)
 B(sea,0,-5.9,22,43,.32,16,[0x102846,.65])
 for(let j=0;j<2;j++){
  let f=group(sea,j?5:-4.3,j?4.01:5.45,26.6)
  for(let k=0;k<97;k++){
    let a=k*2.4,b=rand()*1.36+.54,c=Math.cos(a)*b,d=Math.sin(a)*b,e=rand()*2-1
    R(f,[c,d,e],[c*1.069,d*1.084,e*1.08],rand()*.036+.023,[k%3?0xffc460:0xfff9cf,1.52],.005,4)
    S(f,c*.81,d*.81,e*.88,.011,.019,.009,[0xffd268,1.24],6)
  }
  glow(f,0,0,0,5.3,0xff9221,.21);fire.push(f)
 }
 const decor=group()
 let points=[]
 for(let j=0;j<=480;j++){const k=shot(j/8);let v=new T.Vector3(k.x,k.y+k.h,k.z);if(!points.length||v.distanceTo(points.at(-1))>.014)points.push(v)}
 F(decor,points.map(v=>v.toArray()),.043,[0xffed8a,1.42],370)
 for(let i=0;i<4;i++){
  for(let k=1;k<=3;k++)O(decor,0,Y[i]+1.36,i?5.52:7,.49*k,.013,[0x4aead5,1.16],0,H)
  text(decor,3.52,Y[i]+2.18,-2.73,2.48,.69,['0   RÉCEPTION','2   ATELIER','3   LA NUIT','5   RIVIERA'][i],'#163239','#ffd682',H)
 }
 const pin=group();S(pin,0,0,0,.137,.137,.137,[0xff6731,1.43]);glow(pin,0,0,0,1.9)
 const cam=new T.PerspectiveCamera(56,16/9,.024,90)
 flush()
 function update(s,cut=false,held=false){
   const {x,y,z,h,yaw,pitch,fov,t,d,g}=s
   for(let i=0;i<4;i++){
     stages[i].visible=cut||Math.abs(y-Y[i])<4.28
     doors[i].rotation.y=-d[i]*H;if(i)lips[i-1].rotation.z=Math.sin(Math.min(1,d[i]*2)*pi)*1.38
     hidden[i].visible=!cut
   }
   for(let m of rain)m.offset.set(-t*.043,-t*.63)
   for(let [a,b] of portals)a.rotation.y=-b*1.44*ease((t-52.3)/1.9)
   disk.rotation.y=t*3.41
   lcd.material.map=crtImg[t>=56?1:0];deskKey.visible=(s.free||t<8.34)&&!held
   for(let j=0;j<2;j++){
     const dt=t-56.09-j*.83,a=fire[j]
     a.visible=dt>0&&dt<3.1
     a.scale.setScalar(.016+Math.max(0,1-Math.exp(-dt*1.32))*(j?.91:1.23))
     a.position.y=(j?4.25:5.36)-.128*dt**2
   }
   lightFall.material.opacity=.075+g*.104+.007*Math.sin(t*3.3);car.position.y=y;gate.scale.x=1-g*.934;gate.position.x=-g*.955
   decor.visible=pin.visible=cut;sea.visible=!cut
   cam.position.set(x,y+h,z);cam.rotation.set(pitch,yaw+pi,0,'YXZ')
   cam.fov=fov;cam.updateProjectionMatrix()
   if(cut){
     pin.position.set(x,y+h,z);const blend=ease(s.section??1),loc=cam.position.clone(),q=cam.quaternion.clone()
     cam.position.set(27.8,11.33,13.91);cam.lookAt(0,8.27,5.48);cam.fov=fov+(cam.aspect<1?43-fov:44-fov)*blend
     cam.position.lerp(loc,1-blend);cam.quaternion.slerp(q,1-blend);cam.updateProjectionMatrix()
   }
   hand.visible=held&&!cut
   if(hand.visible){hand.position.set(.245,-.184,-.584).applyQuaternion(cam.quaternion).add(cam.position);hand.quaternion.copy(cam.quaternion);hand.rotateX(.18);hand.rotateY(2.63);hand.rotateZ(.58);hand.scale.setScalar(.526)}
 }
 function dispose(){
    let mats=new Set(),geos=new Set()
    scene.traverse(o=>{if(o.material&&o.material!==p.oil)mats.add(o.material);if(o.geometry)geos.add(o.geometry)})
    for(let m of mats){if(m.map&&m.map!==p.paris&&m.map!==p.mer)m.map.dispose();m.dispose()}
    for(let g of geos)g.dispose()
    crtImg.forEach(o=>o.dispose());scene.clear()
 }
 return {scene,cam,update,dispose,pick,car,gate,doors,stages,portals}
}
