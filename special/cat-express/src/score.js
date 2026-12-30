export const acts=[[0,12,'拧发条入框'],[12,32,'专列夜巡'],[32,48,'齿轮排障'],[48,60,'晨光归位']]
export const shots=[[0,9,3.25,'书桌醒来','咔哒三声，车灯一明一灭。'],[9,12,11.4,'钻入耳机','沿亮弧推进，记住最高点。'],[12,17,13.35,'键帽开门','沿拱门退开，车轮接上弯轨。'],[17,32,21,'茶杯夜巡','低头看帆船，软糖从身边掠过。'],[32,39,36.5,'断桥急停','停住，看齿间那颗弹珠。'],[39,48,39.25,'拨开弹珠','爪尖往下，灯牌从暗到亮。'],[48,55,52,'归巢','电车缩进键帽，晨光翻过桌沿。'],[55,60,58.5,'余韵','收成一只摆件，铃与呼噜多留一拍。']]
export const Z=[0,-430,-860,-1290],STOP=58.5,END=60,TICK=120,HALF=900*9/16/2,KEY=[1520,447]
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},smooth=(a,b,x)=>ease((x-a)/(b-a)),blend=(a,b,x)=>a+(b-a)*x
export const quant=(t,hz=12)=>Math.floor((Math.round(t*120)+1e-6)/(120/hz))/hz
export const gate=a=>a==='A'?STOP-1.0:END
export const along=(s,flip=false)=>{let u=clamp(s);return [flip?1-u:u,Math.sin(u*Math.PI)*-.28]}
export const axis=(v,w)=>v[0]*w[0]+v[1]*w[1]>=0
export const clipX=x=>clamp(x,HALF,1600-HALF)
export function frame(time,o={}){
 let t=clamp(Math.round(time*TICK)/TICK,0,STOP),a=acts.findIndex(r=>t<r[1]),p=quant(t,o.hz||12),sin=Math.sin
 const S=(x,y)=>smooth(x,y,t),P=(x,y)=>smooth(x,y,p)
 const night=t>=12&&t<51,turn=S(9,12)*(1-S(12,15.6)),match=o.match!==false
 const travel=quant(t,60),tilt=sin(travel*.75)
 let cam=1+.026*tilt,pan=0,cy=0,x,w,y,ang=0,m=0
 if(a===0){
 x=419+301*P(.45,9.99);w=228+65*P(0,6)-216*P(7.32,11.54);y=701-P(7.2,11.66)*93-49*P(9.47,11.99)
 cam=1+.18*S(.24,8)+(match?1.57*turn:0);pan=(match?1:0)*36*turn;cy=match?-68*turn:0
 }else if(a===1){
 x=668+307*(p-12)/20-61*P(16.5,21)+61*P(22,31)+87*P(15,21)+287*P(27,32)
 w=163+465*P(12,17)+99*P(17,21)-94*P(25,31);y=648+24*sin((x-614)*.0054)+15*P(15,19)
 ang=.051*Math.cos((x-614)*.0054)
 cam=1+.06*tilt+(match?1.72*turn:0)+.154*S(23.2,26.2)*(1-S(27,31));pan=match?26*turn:0;cy=match?24*turn:0
 }else if(a===2){
 x=293+260*P(32,35.7)+13*sin(20*p)*P(34.75,35.4)*(1-P(35.44,36.12))+820*P(42.29,48)
 w=534+77*P(32,36)-159*P(42.6,48);y=672+15*sin(.005*(x-340))
 cam=1+.325*S(35.4,38.7)*(1-S(39.65,42.5));cy=31*(cam-1);pan=-76*(cam-1)
 }else{
 const re=P(48,51);x=441+390*re+130*P(51,54)
 w=362-305*re+237*P(51.2,54.45);y=688-89*re+76*P(51,54.6)
 cam=1+.25*S(52,58.1);pan=107*S(52,58.15);cy=56*S(52,58.18)
 }
 const active=night?1:.54
 let f=(.5+.5*sin(p*24))*(1-P(34.7,35.8)+P(42,43))*(1-P(50,51))
 const tap=P(38.72,39.25)*(1-P(39.37,40.13))
 let pose=o.plastic?'pvc':p>=38.67&&p<40.05?'reach':(p>=36&&p<38.67||p>=23.6&&p<25.33||p>=3.1&&p<4.23)?'look':(p>40.33&&p<42||p>=56.1||p%4.25<.159)?'happy':'cat'
 if(o.reverse){x=1600-x;ang=-ang}
 let catX=x+(o.reverse?1:-1)*w*(.029-.26*tap),catY=y-w*.426+tap*102
 const margin=clamp(w*.146,24,123)
 const focus=clipX(catX)
 return {t,p,a,travel,x,y,w,night,active,ang,catX,catY,tap,cam,pan,cy,pose,focus,margin,turn,match,bob:f*3.2,wire:sin(p*2.55)*.018,spin:quant(t,60)*.7,roll:Math.PI*4*P(0,6)+Math.PI*7*P(6,35)+Math.PI*3*P(39.25,58.5)}
}
export const names='cat train happy look reach pvc key night table frame watch clip phones esc sign blocks tree cup cloud gear ball'.split(' ')
export const swatches=['#f4b938','#1f4eb8','#e46b2d','#b5893a','#281a24']
export const edit=[[0,2],[10,14],[19,22],[38,42.5],[50,52],[57.5,60]]
export const duration=edit.reduce((s,[a,b])=>s+b-a,0)
export function source(n){for(let [a,b] of edit){if(n<b-a)return a+n;n-=b-a}return END}
