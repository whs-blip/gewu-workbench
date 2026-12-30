import {model,fold,rad,beam,stock,ease} from './model.mjs'
const dark='#4f4739',light='#fffcf5',shaded='#e6dece',blue='#285c92',red='#c64225',green='#41765a'
const line=(pts,col=dark,w=1,d='')=>'<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-dasharray="'+d+'"/>'
const poly=(pts,col=light,edge=dark,w=1.1)=>'<polygon points="'+pts.join(' ')+'" fill="'+col+'" stroke="'+edge+'" stroke-width="'+w+'"/>'
const text=(x,y,s,c=dark,k=12)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+k+'">'+s+'</text>'
const svg=(w,h,p)=>'<svg viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:100%;overflow:visible" font-family="Noto Sans CJK SC,sans-serif" stroke-linejoin="round">'+p+'</svg>'
const range=(k,f)=>Array.from({length:k+1},(_,i)=>f(i/k))
export function mechanism(n,deg=180,p=.68,fault=false){
 let m=model(deg,n,p,fault),t=deg*rad/2,s=Math.sin(t),c=Math.cos(t)
 let proj=([x,y,z])=>[153+.82*(x*s-y*c+75*c*c)-z*.175,85+.085*(x*s-y*c+75*c*c)+z*.345-(y*s+x*c)*.58+Math.sin(deg*rad)*25]
 let a=(x,z,h=0)=>proj(m.map(x,h,z)),art=''
 let base=(sign,H)=>[a(0,-97,H),a(sign*150,-97,H),a(sign*150,97,H),a(0,97,H)]
 art+=poly(base(-1,-6),'#c2b59f')+poly(base(-1,0))+poly(base(1,-6),'#c2b59f')+poly(base(1,0),'#f6f1e7')
 art+=line([a(0,-97),a(0,97)],blue,1.6,'6 3')
 if(n===0){
 let {L,R,Q,O}=fold(deg),point=q=>proj([q[0]*1.65,q[1]*1.65,q[2]*1.65-32])
 for(let [i,q] of [L,R].entries()){
 art+=poly([point(q),point(O),point(Q)],i?light:shaded)+line([point(O),point(q)],blue,2,'5 3')
 for(let k=1;k<9;k++)art+=line([point(q.map(u=>k*u/10)),point(q.map((u,j)=>k*u/10+(j===2?5:0)))],green)}
 art+=line([point(O),point(Q)],blue,1.5,'4 3')
 let rim=range(48,k=>a(82*Math.cos(k*Math.PI),11+65*Math.sin(k*Math.PI),33))
 art+='<g opacity=".58">'
 art+=poly([...rim,...rim.slice().reverse().map(([x,y])=>[x,y+7*s])],shaded)+poly([a(0,11,33),...rim])
 art+=line([a(0,11,33),a(0,76,33)],blue,1.3,'5 3')+'</g>'
 if(deg>105){
 art+=line([point(Q),[166,26],[211,26]],blue,1.2)+text(240,30,'中脊',blue,13)
 art+=line([point(L),[76,122],[52,122]],green,1)+text(35,126,'粘脚',green,13)
 }
 }else if(n===1){
 const strip=(u,j)=>proj(m.strip(u,j))
 art+=poly([a(24,4),a(117,4),a(117,85),a(24,85)],shaded)
 art+=poly([strip(0,-.5),strip(1,-.5),strip(1,.5),strip(0,.5)],'#fffefa')
 for(let x of [50,91]){
 art+=poly([a(x,41),a(x+11,41),a(x+11,89),a(x,89)])
 for(let k=0;k<3;k++)for(let j of [48,86])art+=line([a(x,j-k*3),a(x+11,j-6-k*3)],green,1)
 }
 art+=line([a(12,-51),a(110,-51),a(100,-62)],blue,1.6)
 }else{
 const circle=(r,h)=>range(72,i=>proj(m.dial(r*Math.cos(2*i*Math.PI),r*Math.sin(2*i*Math.PI),h)))
 art+=poly(circle(72,0),shaded)+poly(circle(72,6),light)+poly(circle(7,7),shaded)
 for(let i=0;i<8;i++){let r=i*Math.PI/4;art+=line([proj(m.dial(49*Math.sin(r),49*Math.cos(r),6)),proj(m.dial(69*Math.sin(r),69*Math.cos(r),6))],blue,1.5,'4 2')}
 }
 if(deg<10){art+=poly(base(-1,2),light);art+=line([a(0,-97),a(0,97)],blue,2,'4 3')}
 if(fault){
 let b=base(-1,2),u=b[0],v=b[1]
 art+=poly([u,[u[0]-26,u[1]-23],[v[0]-9,v[1]-6],v],'#f8c2ae',red,1.8)
 art+=line([[v[0]-9,v[1]-6],[54,30],[101,30]],red,1.4)+text(80,22,'越界 8 mm',red,13)
 art+=line([[u[0]-26,u[1]-23],[217,35],[245,35]],red,1.4)+text(230,26,'错折起拱',red,13)
 }else if(!deg)art+=text(153,33,'书边重合　✓',green,14)
 return svg(308,160,art)
}
export function pressure(angle,load){
 let {h,drop}=beam(angle,load),w=27*Math.cos(angle*rad*.5)
 let P=(r,t)=>[39+t*208-r*w*1.03,76-t*15+drop*t*t*1.5+r*w*.67-(1-Math.abs(r))*h*1.57]
 let a=''
 for(let r of [-1,1])a+=poly([...range(20,t=>P(r,t)),...range(20,t=>P(0,1-t))],r===1?light:shaded)
 a+=line(range(20,t=>P(0,t)),blue,1.8,'6 3')
 a+=line([[198-w,131],[198,131-h],[198+w,131]],blue,2.8)+text(268,130,'端面',blue,12)
 let [x,y]=P(0,.94)
 a+=line([[x,y-19],[x,y-3],[x-5,y-10],[x,y-3],[x+5,y-10]],red,2)+text(x+37,y-8,load+' N',red)
 a+=line([[33,107],[150,98]],'#947659',1,'4 4')+text(76,131,'夹持端',dark)
 return svg(310,142,a)
}
export function gauge(g,l,c){
 let {cal,gap,total,risk}=stock(g,l,c),a='',col=gap<.04?red:green
 for(let i=0;i<7;i++)a+=poly([[20,96-i*cal*18],[127,96-i*cal*18],[143,84-i*cal*18],[41,84-i*cal*18]],i%2?light:shaded)
 for(let y of [17,78])a+=poly([[180,y],[284,y],[284,y+13],[180,y+13]],shaded)
 for(let i=1;i<=l;i++)a+=poly([[166,78-70.6*cal*i],[275,78-70.6*cal*i],[275,78-70.6*cal*(i-1)],[166,78-70.6*cal*(i-1)]],gap<.04?'#fbd0b4':light,col,1.2)
 a+=text(79,119,'成书 ≈ '+total.toFixed(2)+' mm')+text(232,119,risk+'　'+gap.toFixed(2)+' mm',col)
 return svg(310,131,a)
}
