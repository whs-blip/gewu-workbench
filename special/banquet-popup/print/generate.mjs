import {paper as D,fold,sweep,pages,lift,size,service,cast,rad} from '../runtime/model.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('.',import.meta.url))
const boards=[],w=420,h=297,round=x=>+x.toFixed(4)
let b
const sheet=(title,g)=>{b={cut:[],fold:[],glue:[],title,g,notes:[]};boards.push(b)}
const poly=(id,pts,layer='cut')=>b[layer].push({id,d:'M '+pts.map(q=>q.map(round).join(' ')).join(' L ')+(layer==='fold'?'':' Z')})
const rect=(id,x,y,w,h,l)=>poly(id,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],l)
const score=(id,x,y,X,Y)=>poly(id,[[x,y],[X,Y]],'fold')
const arc=(x,y,r,a,b,n=96)=>Array.from({length:n+1},(_,i)=>{let t=(a+(b-a)*i/n)*rad;return [x+r*Math.cos(t),y+r*Math.sin(t)]})
const disc=(id,x,y,r)=>poly(id,arc(x,y,r,0,360-360/128,127))
const note=(x,y,s,k=3.4)=>b.notes.push('<text x="'+round(x)+'" y="'+round(y)+'" font-size="'+k+'">'+s+'</text>')
const glue=(id,x,y,w,h)=>rect(id,x,y,w,h,'glue')
function leg(x,y,k){
 rect('leg'+k,x,y,28,lift+14)
 for(let a of [0,1]){score('hinge'+k+a,x,y+7+a*lift,x+28,y+7+a*lift);glue('ledge'+k+a,x+.5,y+.6+a*(lift+7),27,5.8)}
}
function V(x,y){
 const {k}=fold(0),dz=k/D.ridge,dx=Math.sqrt(D.a**2+D.b**2-dz**2),l=Math.hypot(dx,dz)
 const tip=[x,y+D.ridge],O=[x,y]
 const flap=s=>[ [x+s*6*dz/l,y-6*dx/l],[x+s*(dx+6*dz/l),y+dz-6*dx/l],[x+s*dx,y+dz] ]
 let L=flap(-1),R=flap(1)
 // Clip the two glue ears away from the apex so they can fold independently.
 poly('V',[O,...R,tip,...L.slice().reverse()])
 score('V-ridge',...O,...tip)
 for(let [i,t] of [L,R].entries()){score('V-foot'+i,...O,...t[2]);poly('V-tab'+i,[O,...t],'glue')}
}
for(let n=0;n<3;n++){
 sheet('0'+(n+1)+'　跨页基底　/　'+pages[n],250)
 let x=20,y=39,X=170,Z=144
 if(n<2){
 poly('base',[[x,y],[x+300,y],...arc(x+300,Z+68,13,-90,-270,48),[x+300,y+210],[x,y+210]])
 for(let j of [85,116])rect('guide'+j,X+j,Z+58,.68,20)
 rect('slider',20,261,114,17)
 note(143,271,'上菜条 114 × 17　·　行程 36　·　右端画箭头，背贴止挡')
 rect('stop',332,216,9,24);note(347,230,'行程止挡')
 }else{rect('base',x,y,300,210);disc('pin',X+127,Z+68,D.pin/2);disc('fingerwheel',365,72,18);disc('pin-wheel',365,72,D.pin/2)
 for(let j=0;j<2;j++){disc('washer'+j,345+24*j,109,8);disc('pinW'+j,345+24*j,109,D.pin/2)}
 note(330,131,'页角指轮 Ø36　·　两垫片');note(330,138,'纸轴 Ø3　·　预留孔 Ø3.2')}
 score('spine',X,y,X,y+210)
 for(let s of [-1,1]){
 let u=X+s*D.a,v=Z+1+D.b
 poly('seatV'+s,[[X,Z+1],[u,v],[u+s*3.9,v-4.25],[X+s*3.9,Z-3.25]],'glue')
 glue('foot'+s,X+s*36-14,Z+46,28,7)
 glue('home'+s,X+s*54-46,Z-92,92,7)
 }
 note(330,166,'展开 300 × 210 mm');note(330,174,'合页 150 × 210 mm')
 note(330,188,'先压中折，再装内件');note(330,196,'整套干合，最后粘背')
 note(23,32,'书头 ↑　左页');note(268,32,'右页　·　书口 →')
}
for(let n=0;n<3;n++){
 sheet('0'+(4+n)+'　'+pages[n]+'　/　桌面、V 折与桥脚',250)
 let x=95,y=110,r=D.r,angle=sweep[n],a=90-angle/2
 if(n===2)disc('disk',x,y,r)
 else poly('disk',[[x,y],...arc(x,y,r,a,90+angle/2,144)])
 if(n<2)score('diameter',x,y,x,y+r)
 else{disc('rotor-pin',x,y,1.6);score('north',x,y-r,x,y-1.6);score('south',x,y+1.6,x,y+r)}
 if(n<2)for(let s of [-1,1])glue('deck-foot'+s,x+s*36-14,y+25,28,7)

 V(224,55);leg(271,44,'A');leg(308,44,'B')
 note(194,99,'V 折　·　蓝线起脊');note(271,89,'桥脚 × 2　高 '+lift.toFixed(2))
 note(20,194,'桌面 R72　·　'+angle+'°　·　中折与书脊对正')
 if(n===2){for(let i=0;i<2;i++){disc('rotor-washer'+i,364+24*i,72,8);disc('rotor-hole'+i,364+24*i,72,1.6)};rect('bridge',188,108,104,61);disc('bridge-pin',240,135,1.6);score('bridge-a',240,108,240,133.4);score('bridge-b',240,136.6,240,169)
 for(let s of [-1,1])glue('bridge-foot'+s,240+s*36-14,160,28,7)
 note(187,177,'转盘托桥　·　先让两条中折重合再收书')}
 if(n===1){
 rect('pocket',185,114,121,25);for(let i of [0,1]){let u=185+i*113;glue('pocket-flap'+i,u+.3,115,7.4,23);score('pocket-hinge'+i,193+105*i,114,193+105*i,139)}
 note(185,148,'桌沿遮片　·　只粘两端，留中间通道')}
 let half=Math.PI*r*angle/360
 for(let i=0;i<2;i++){let Y=214+26*i
 rect('skirt'+i,21,Y,half,15);score('rim'+i,21,Y+6,21+half,Y+6)
 for(let j=0;j<12;j++){let dx=half/12;glue('rim'+i+'-'+j,21+j*dx+.6,Y+.4,dx-1.2,5.2)
 if(j)poly('tooth'+i+'-'+j,[[21+j*dx-.25,Y+.05],[21+j*dx+.25,Y+.05],[21+j*dx,Y+5.95]])}}
 note(21,266,'分段桌裙 × 2　·　沿折线预弯，齿片粘桌底')
 for(let j=0;j<3;j++){let u=330+j*24
 rect('pull'+j,u,113,17,90);score('flap'+j,u,120,u+17,120);glue('fix'+j,u+.5,113.5,16,6)}
 note(325,212,'活动接片 × 3　·　装配后修短')
}
for(let n=0;n<3;n++){
 sheet('0'+(7+n)+'　纸偶与景片　/　'+pages[n],180)
 rect('wall',20,38,222,101);score('wall-centre',131,38,131,139);score('wall-flap',20,132,242,132)
 for(let i=0;i<2;i++)glue('wall-foot'+i,31+108*i,132.4,92,6.2)
 note(24,149,'窗景白样　·　上缘可按自绘外轮廓二次手裁')
 let x=20
 for(let [i,[u,z,w,h]] of cast.entries()){
 let y=165+64-h
 rect('puppet'+i,x,y,w,h+7);score('ankle'+i,x,229,x+w,229);glue('shoe'+i,x+.45,229.5,w-.9,6)
 note(x,243,['祖母','祖父','母亲','男孩','父亲','女孩'][i]+'　'+w+' × '+h);x+=w+6}
 for(let i=0;i<8;i++)disc('dish'+i,270+(i%3)*49,61+48*Math.floor(i/3),size[service[i]]/2)
 for(let i=0;i<6;i++)disc('bowl'+i,31+i*31,265,9)
 note(208,265,'人物顺序按基底坐标定位，试装表见工艺卷。')
}
function output(indices,cols){
 let W=w*cols,H=h*Math.ceil(indices.length/cols)
 let xml='<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'">\n<title>一拉就开席 · 1:1 结构白样 · A3 / R2</title><defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="2" height="2"><path d="M 0 2 L 2 0" stroke="#638c6d" stroke-width="0.22"/></pattern></defs>\n'
 for(let [k,name,col,style] of [['glue','Glue','#638c6d','fill="url(#hatch)"'],['fold','Fold','#2e5c8a','fill="none" stroke-dasharray="2,1"'],['cut','Cut','#181818','fill="none"']]){
 xml+='<g id="'+name+'" inkscape:groupmode="layer" inkscape:label="'+name+'" stroke="'+col+'" stroke-width="0.15" '+style+'>\n'
 indices.forEach((i,j)=>{let a=boards[i];xml+='<g transform="translate('+w*(j%cols)+' '+h*Math.floor(j/cols)+')">\n'
 for(let {id,d} of a[k])xml+='<path id="s'+(i+1)+'-'+k+'-'+id+'" d="'+d+'"/>\n'
 xml+='</g>\n'});xml+='</g>\n'}
 xml+='<g id="Annotations" font-family="Noto Sans CJK SC, sans-serif" fill="#181818">\n'
 indices.forEach((i,j)=>{let a=boards[i];xml+='<g transform="translate('+w*(j%cols)+' '+h*Math.floor(j/cols)+')"><text x="20" y="20" font-size="6">一拉就开席　/　'+a.title+'</text><text x="250" y="19" font-size="4">A3　420 × 297 mm　·　'+a.g+' g/m²　·　100%</text><text x="20" y="287" font-size="3.4">装订 01 → 02 → 03　/　黑实线切　蓝虚线压　绿斜线粘　/　隐藏 Annotations 后逐层输出　·　AI 辅助结构设计</text><text x="337" y="277" font-size="3.5">校准 50 mm</text><line x1="337" y1="282" x2="387" y2="282" stroke="#181818" stroke-width=".2"/>'+a.notes.join('')+'</g>\n'})
 return xml+'</g></svg>'
}
fs.writeFileSync(root+'banquet_popup_1to1.svg',output(boards.map((b,i)=>i),3))
boards.forEach((b,i)=>fs.writeFileSync(root+'A3-0'+(i+1)+'.svg',output([i],1)))
