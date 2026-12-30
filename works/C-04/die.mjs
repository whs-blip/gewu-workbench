import {widths,clamp,policy,gates} from './physics.mjs'
const n=v=>String(+v.toFixed(5)),pt=(x,y)=>n(x)+' '+n(y),M=(x,y)=>'M'+pt(x,y),L=(x,y)=>' L'+pt(x,y),A=(r,x,y,s=1)=>' A'+pt(r,r)+' 0 0 '+s+' '+pt(x,y)
function rr(x,y,w,h,r){
 return M(x+r,y)+L(x+w-r,y)+A(r,x+w,y+r)+L(x+w,y+h-r)+A(r,x+w-r,y+h)+L(x+r,y+h)+A(r,x,y+h-r)+L(x,y+r)+A(r,x+r,y)+' Z'}
function circle(x,y,r){return M(x-r,y)+A(r,x+r,y)+A(r,x-r,y)+' Z'}
// Parallel contours at all stations. Convex arcs grow, concave arcs shrink.
function profile(raw,x,y,r,offset){
 const u=(p,q)=>{let a=q[0]-p[0],b=q[1]-p[1],d=Math.hypot(a,b);return [a/d,b/d]}
 let count=raw.length
 let arcs=raw.map(([X,Y,R=r],i)=>{
 let a=u(raw[(i+count-1)%count],raw[i]),b=u(raw[i],raw[(i+1)%count])
 let s=a[0]*b[1]-a[1]*b[0],c=a[0]*b[0]+a[1]*b[1],l=R*Math.abs(s)/(1+c)
 let P=(t,v)=>[x+X+t*v[0]+v[1]*offset,y+Y+t*v[1]-v[0]*offset]
 return [P(-l,a),P(l,b),R+Math.sign(s)*offset,s>0?1:0,l]
 })
 return arcs.map(([a,b,h,s,l],i)=>{
 let j=(i+1)%count
 if(l+arcs[j][4]>Math.hypot(raw[i][0]-raw[j][0],raw[i][1]-raw[j][1])+1e-5)throw Error('端部过窄 '+i+' '+raw[i])
 return (i?L:M)(...a)+A(h,...b,s)
 }).join('')+' Z'
}
const side=[[0,20],[18,28],[23,24],[33,25],[39,29],[48,31],[52,27],[52,10,7],[59,0,8],[88,0,8],[95,9,7],[95,28],[90,32],[89,41],[99,50],[107,53],[123,40],[132,39],[132,48],[115,66],[110,79],[98,89,8],[83,94,10],[53,94,10],[40,89,9],[32,77,9],[32,64],[37,55],[41,47],[40,40],[32,39],[21,41],[13,37],[0,27]]
const wing=[[0,15,6],[4,6,4],[15,1,7],[42,1,7],[60,6,4],[57,15,5],[42,25,8],[15,26,6],[4,22,6]]
function comb(x,y,o){
 const r=3+o,w=100,h=28
 let d=M(x-o,y+3)+A(r,x+3,y-o)+L(x+w-3,y-o)+A(r,x+w+o,y+3)+L(x+w+o,y+h-3)+A(r,x+w-3,y+h+o)
 // Clockwise outer perimeter with six U-shaped bays. Test widths are
 // cutter centre distances, intentionally independent of the stock setting.
 for(let i=5;i>=0;i--){
 let cx=x+12.5+i*15,a=widths[i]/2,b=2.2+o,base=y+h+o
 d+=L(cx+a+b,base)+A(b,cx+a,base-b)+L(cx+a,y+15)+A(a,cx-a,y+15,0)+L(cx-a,base-b)+A(b,cx-a-b,base)
 }
 return d+L(x+3,y+h+o)+A(r,x-o,y+h-3)+' Z'
}
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
function mark(s,x,y,h){
 let d='',w=h*.52,c=h*.5
 for(let k of s){
 if(k==='.'){d+=M(x,y+h-.23)+L(x,y+h);x+=h*.25;continue}
 const segs=[[0,0,w,0],[w,0,w,c],[w,c,w,h],[0,h,w,h],[0,c,0,h],[0,0,0,c],[0,c,w,c]]
 for(let l of digits[Number(k)]){
 let [a,b,q,j]=segs[l.charCodeAt(0)-97]
 d+=M(x+a,y+b)+L(x+q,y+j)}
 x+=w+h*.21
 }
 return d
}
export function die(k=.15,t=3,mini=false){
 if(!Number.isFinite(k)||k<0||k>.24||!Number.isFinite(t)||t<2.85||t>3.15||!gates().every(Boolean))throw Error('请核对板厚、切缝和工坊条件')
 const o=k/2,slot=t-k,blue=[],inner=[],outer=[],safe=policy.outer
 function add(list,id,d){if(/NaN|Infinity/.test(d))throw Error(id)
 list.push('<path id="'+id+'" d="'+d+'"/>')}
 const innerBox=(id,x,y,w,h,r)=>add(inner,id,rr(x+o,y+o,w-k,h-k,r-o))
 const blank=(id,x,y,w,h,r=safe)=>add(outer,id,rr(x-o,y-o,w+k,h+k,r+o))
 const drill=(id,x,y,d)=>add(inner,id,circle(x,y,d/2-o))
 const X=mini?7:104,Y=mini?7:112
 add(outer,'comb',comb(X,Y,o))
 for(let [i,v] of widths.entries()){
 let x=X+12.5+15*i
 add(blue,'gauge-'+i,mark(v.toFixed(2),x-4.26,Y+6,3.49))
 let ticks='';for(let l=-4;l<=4;l++)ticks+=M(x+l*1.55,Y+1.5)+L(x+l*1.55,Y+(l===0?4.4:2.98))
 add(blue,'tick-'+i,ticks)}
 const cx=mini?116:103,cy=mini?7:145
 blank('coupon',cx,cy,36,24)
 innerBox('mortise-test',cx+5,cy+5,t,14,.75)
 add(blue,'slot-value',mark(slot.toFixed(2),cx+13,cy+10,4))
 let lx=mini?7:9,ly=mini?44:202
 add(blue,'rule-100',M(lx,ly)+L(lx+100,ly)+Array.from({length:101},(_,i)=>M(lx+i,ly)+L(lx+i,ly-(i%10?i%5?1:2:3.8))).join(''))
 if(!mini){
 for(let j=0;j<2;j++){
 let x=9+j*146,y=7
 add(outer,'flank-'+j,profile(side,x,y,2.36,o))
 innerBox('handle-'+j,x+57,y+5,33,19,6)
 innerBox('hollow-'+j,x+54,y+32,30,16,5)
 for(let [i,u] of [47,89].entries())innerBox('mortise-'+j+'-'+i,x+u,y+64,t,12,.61)
 for(let [i,[u,v,d]] of [[54,56,3.2],[80,56,3.2],[25,32,3.2],[67,83,3.2]].entries())drill('pivot-'+j+'-'+i,x+u,y+v,d)
 add(blue,'eye-'+j,circle(x+25,y+32,3.35))
 add(blue,'breast-'+j,M(x+42,y+61)+' C'+pt(x+55,y+59)+' '+pt(x+67,y+63)+' '+pt(x+93,y+60))
 for(let i=0;i<3;i++)add(blue,'crest-'+j+'-'+i,M(x+112+i*3,y+60-i*3)+L(x+122+i*3,y+49-i*3))
 add(blue,'id-'+j,mark('0'+(j+1),x+60,y+68,4))
 }
 blank('hinge-panel',9,112,84,42,2.4)
 for(let i=0;i<27;i++){
 let x=51+(i-13)*2.8
 innerBox('flex-'+String(i+1).padStart(2,'0'),x-.28,133-(i%2?14.35:19.65),.56,34,.265)}
 for(let [j,y] of [110,144].entries()){
 let x=221
 add(outer,'wing-'+j,profile(wing,x,y,3.25,o))
 drill('wing-axis-'+j,x+12,y+14,3.2)
 add(blue,'feather-'+j,M(x+13,y+7)+' C'+pt(x+29,y+2)+' '+pt(x+28,y+23)+' '+pt(x+14,y+20))
 for(let i=0;i<3;i++)add(blue,'cloud-'+j+'-'+i,M(x+25+i*8,y+6)+L(x+34+i*8,y+11)+L(x+26+i*8,y+19))
 }
 for(let [i,y]of [161,178].entries())blank('tie-'+i,9,y,58,11.7,2.4)
 for(let [i,l]of [7.5,23,16].entries()){
 let x=[75,99,138][i],y=182
 blank('rod-'+i,x,y-3.5,l+7,7,3.499)
 drill('rod-a-'+i,x+3.5,y,3.2);drill('rod-b-'+i,x+3.5+l,y,3.2)}
 for(let j=0;j<2;j++){
 let x=148+j*34,y=146
 blank('frame-'+j,x,y,29,24)
 innerBox('rim-'+j,x+5,y+5,19,14,2.45)}
 for(let i=0;i<8;i++){
 let x=180+i*14,y=185
 add(outer,'spacer-'+i,circle(x,y,5+o));drill('bore-'+i,x,y,3.2)}
 {
 let x=81,y=162
 add(outer,'reference-10',circle(x,y,5+o));add(blue,'cross',M(x-3,y)+L(x+3,y)+M(x,y-3)+L(x,y+3))}
 }
 const W=mini?160:300,H=mini?50:210
 const layer=(name,c,rows)=>'<g id="'+name+'" fill="none" stroke="'+c+'" stroke-width="0.01" stroke-linejoin="round">\n'+rows.join('\n')+'\n</g>'
 return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'mm" height="'+H+'mm" viewBox="0 0 '+W+' '+H+'">\n<title>C-04 · '+(mini?'试梳与校尺':'椴木平件')+' · 1∶1 mm</title>\n<desc>t='+n(t)+' k='+n(k)+' outside=+'+n(o)+' inside=-'+n(o)+' slot='+n(slot)+' · 蓝雕，红内切，红外切。已补偿。校尺 100 mm。</desc>\n'+layer('engrave','#0000ff',blue)+'\n'+layer('cut-inside','#ff0000',inner)+'\n'+layer('cut-outside','#ff0000',outer)+'\n</svg>\n'
}
