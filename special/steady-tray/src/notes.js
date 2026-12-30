export function button(c,hot,x,y,w,h,str,id,style='plain',size=21){
const hi=hot.box(x,y,w,h,id,str)
if(style==='wood'||style==='woodred'){timber(c,x,y,w,h,style==='woodred'||hi?1:0);brush(c,str,x+w/2,y+h*.48,size,style==='woodred'||hi?paper:ink)}
else {let bg=hi?'#be4524':style==='dark'?'#431907e0':style==='jade'?jade:style==='red'?red:'#fff0c9bd'
rect(c,x,y,w,h,5,bg,style==='plain'?'#936337':'#e8bc72',1.3);text(c,str,x+w/2,y+h/2,size,style==='plain'&&!hi?ink:paper,'center')}}
export function maps(c,h,u){
sheet(c,32,32,1536,836)
brush(c,'三关平面',106,114,58,ink,'left');text(c,'一样宽的托盘，三条不同的路。选一张开跑。',417,122,24)
button(c,h,1328,81,166,55,'回去　Esc','back','dark')
for(let i=0;i<3;i++){
let x=325+i*475;let current=h.box(x-208,179,416,601,'level'+(i+1),names[i])
rect(c,x-208,179,416,601,3,current?'#ffecc7':'#f6dbab',current?red:'#aa7841',current?3:1.3)
brush(c,digits[i]+' · '+names[i],x,236,42,red)
plan(c,i+1,x,289,34,{large:true,auto:false})
text(c,['松手滑到桌前','沿桌缝稳稳走','等移凳，向右转'][i],x,709,23,ink,'center')
}
text(c,'青绿带为托盘身位，金圈为上菜处。',800,818,20,jade,'center')}
function adjust(c,h,u,x,y,str,id,val){
text(c,str,x,y,24);for(let i=0;i<10;i++){let a=x+234+32*i
let hi=h.box(a-2,y-19,31,38,id+':'+(i+1),str+'第'+(i+1)+'格')
rect(c,a,y-12,26,24,2,hi?'#b4601e':i<val?red:'#cfb07a','#a37540',1)}
button(c,h,x+573,y-18,56,36,val?'归零':'关',id+':0','plain',16)}
export function book(c,h,u){
sheet(c,19,16,790,868);sheet(c,791,16,790,868)
rect(c,761,33,78,834,0,ramp(c,761,0,839,0,'#33170000','#471b0354','#49190200'))
brush(c,'试玩与修订手记',73,99,49,ink,'left');chop(c,'小满试菜',724,98,30)
button(c,h,1334,64,181,55,'合卷　Tab','back','dark')
brush(c,'手边的调节',871,97,44,red,'left')
for(let i of [0,1]){
const on=i?u.showHuman:u.showAuto,key=i?'human':'auto'
button(c,h,76+i*243,165,220,53,(on?'◉ ':'○ ')+(i?'本机手动输入':'自动寻路仿真'),key,on?(i?'jade':'red'):'plain',20)}
text(c,'首次碰壁 ●　洒汤 ○',739,193,19,ink,'right')
for(let j=0;j<3;j++){
let x=180+j*225
plan(c,j+1,x,252,20.8,{auto:u.showAuto,human:u.showHuman?u.hits[j]:null})
text(c,names[j]+' · '+u.hits[j].length+' 点',x,506,18,ink,'center')}
text(c,'朱红为脚本，紫色为本机手动记录。数字只计本机。',76,557,20,ink)
line(c,[[77,587],[738,587]],'#a57843')
brush(c,'落指试验',77,635,36,red,'left')
button(c,h,470,608,269,55,'左右对照　查看','compare','jade')
button(c,h,77,695,312,55,(u.circle?'● ':'○ ')+'触屏手指遮挡模拟圈','circle',u.circle?'jade':'plain',20)
button(c,h,404,695,335,55,u.direct?'改前 · 直接追指':'改后 · 偏置跟随','direct',u.direct?'red':'jade',20)
text(c,'开启模拟圈后按住地板跟随。抬手还会滑一段。',77,802,20)
adjust(c,h,u,875,200,'饭庄音量','volume',u.volume)
adjust(c,h,u,875,279,'触屏偏移','offset',u.offset)
adjust(c,h,u,875,358,'震动轻重','vibe',u.vibe)
for(let [i,k,s] of [[0,'captions','声音字幕　C'],[1,'still','防晕静帧　Still'],[2,'blind','无数字计分盲测']]){
let y=452+i*68;text(c,s,875,y,24)
button(c,h,1320,y-24,181,48,u[k]?'开':'关',k,u[k]?'jade':'plain')}
line(c,[[871,641],[1513,641]],'#926640')
text(c,'方向键或 WASD 移动，R 重新端碗。',875,686,22)
text(c,'X 看碰撞和汤面。快溢时，顺着汤头接一步。',875,730,22)
button(c,h,874,771,283,56,'考据与玩法  ↗','info','dark')
button(c,h,1179,771,326,56,'回小满饭庄','home','red')}
