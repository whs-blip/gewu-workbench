export const ink='#36322d',red='#d95b38',blue='#2e5c8a',green='#638c6d',cream='#fff6df',gold='#ecad53',tan='#ac5127'
export function art(w,h,fn){
 let a=document.createElement('canvas');a.width=w;a.height=h
 let c=a.getContext('2d',{willReadFrequently:true});c.lineJoin=c.lineCap='round'
 function line(p,col=ink,width=2,fill=false){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(fill){c.fillStyle=fill;c.closePath();c.fill()}if(width){c.lineWidth=width;c.strokeStyle=col;c.stroke()}}
 function circle(x,y,r,col,b,w=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(col){c.fillStyle=col;c.fill()}if(b){c.strokeStyle=b;c.lineWidth=w;c.stroke()}}
 function label(s,x,y,k,col=ink,font='Ma'){c.fillStyle=col;c.font=k+'px '+font+',serif';c.textAlign='center';c.fillText(s,x,y)}
 function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function bloom(x,y,r,col){for(let i=0;i<5;i++)circle(x+r*.57*Math.cos(i*1.257),y+r*.57*Math.sin(i*1.257),r*.44,col);circle(x,y,r*.22,cream)}
 function wreath(x,y,s,ang){
 c.save();c.translate(x,y);c.rotate(ang);c.scale(s,s)
 line([[-86,0],[0,-21],[42,-46],[77,-49]],green,4)
 for(let i=-3;i<4;i++){c.save();c.translate(21*i,-24-i*8);c.rotate(i%2?-.95:.53);c.beginPath();c.ellipse(11,0,23,7,0,0,6.29);c.fillStyle=i%2?green:'#9ca563';c.fill();line([[-8,0],[22,0]],cream,1);c.restore()}
 bloom(-10,-22,21,red);bloom(56,-46,13,gold);bloom(-64,-8,11,red);c.restore()
 }
 fn({c,w,h,line,circle,label,box,bloom,wreath});return a
}
let seed=328
export const rand=()=>((seed=seed*16807%2147483647)/2147483647)
export function fibre(linen=false){return art(512,512,({c,line,box})=>{
 let d=c.createImageData(512,512)
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
 let k=4*(y*512+x),v=120+rand()*50+(linen?28*(Math.cos(y*Math.PI/4)+Math.cos(x*Math.PI/4))+23*Math.sin((y+x)*Math.PI/8):0)
 d.data[k]=d.data[k+1]=d.data[k+2]=v;d.data[k+3]=255}
 c.putImageData(d,0,0)
 for(let i=0;i<5200;i++){let x=rand()*512,y=rand()*512,t=rand()*3.14,r=rand()*15;line([[x,y],[x+r*Math.sin(t),y+r*Math.cos(t)]],i%2?'#fffaed55':'#6038123a',rand()*1.4)}
})}
export function page(n,back=false,blank=false){return art(2400,1680,({c,w,h,box,label,circle,line,bloom,wreath})=>{
 box(0,0,w,h,back?'#ac3825':blank?'#fffef7':'#fff7e4')
 if(!blank&&!back){
 for(let i=0;i<2;i++){
 c.save();c.translate(i*2400,0);c.scale(i?-1:1,1)
 for(let y=110;y<1570;y+=46)for(let x=105;x<1190;x+=46)if(x<410||y>1420){line([[x-3,y],[x+3,y]],'#cf874e36',1.5);line([[x,y-3],[x,y+3]],'#cf874e36',1.5)}
 for(let j=0;j<2;j++){c.strokeStyle=j?'#c88148':'#c49762';c.lineWidth=j?1.7:4;c.strokeRect(52+j*12,52+j*12,1172,1576-24*j)}
 for(let y of [54,1626]){c.save();c.translate(54,y);if(y>900)c.scale(1,-1);line([[0,108],[30,108],[30,33],[99,33],[99,82],[63,82],[63,55],[132,55],[132,0]],tan,5);c.restore()}
 wreath(192,219,1.65,-.78);wreath(225,1522,1.5,.56)
 for(let k=0;k<25;k++)bloom(95+rand()*320,264+rand()*1150,6+rand()*9,k%3?'#eab479':'#eaa890')
 c.restore()
 }
 let story=[['多添一双筷','等你来坐'],['掀开锅盖','香气先到了'],['团团坐','人齐了']][n]
 for(let j=0;j<2;j++)Array.from(story[j]).forEach((s,i)=>label(s,306-j*100,1118+i*74,64,j?blue:ink))
 box(179,1440,48,54,red);label('宴',203,1481,41,cream)
 label(['壹','贰','叁'][n],2207,1202,95,red)
 label(['弹 起','抽 拉','旋 转'][n],2207,1263,38,blue)
 }
 if(back){
 for(let x of [600,1800]){c.strokeStyle=gold;c.lineWidth=6;c.strokeRect(x-535,65,1070,1550)
 for(let i=0;i<12;i++)wreath(x+387*Math.cos(i*.524),800+387*Math.sin(i*.524),1.35,i*.524+1.57)
 circle(x,800,350,cream,gold,8);circle(x,800,329,null,red,3)
 c.save();c.translate(x,800);c.scale(-1,1);label('一拉就开席',0,33,116,red);label('格物工坊   ·   家宴立体书',0,150,38,blue);c.restore()}}
 let g=c.createLinearGradient(1090,0,1310,0);for(let [p,o] of [[0,0],[.44,.13],[.495,.32],[.505,.34],[.55,.14],[1,0]])g.addColorStop(p,'rgba(82,48,11,'+o+')');box(1090,0,220,h,g)
 for(let i=0;i<50500;i++){let x=rand()*w,y=rand()*h;line([[x,y],[x+rand()*8,y+rand()*5]],i%2?'#ffffff4e':'#80412010',1.3)}
})}
export function top(blank=false){return art(1536,1536,({c,circle,box,line,bloom,label})=>{
 box(0,0,1536,1536,blank?'#fffefa':'#e99a56');if(blank)return
 for(let i=0;i<680;i++){let x=rand()*1536,y=rand()*1536,l=rand()*435;line(Array.from({length:12},(_,j)=>[x+j*l/11,y+4*Math.sin(j*.72)]),i%2?'#ae511d27':'#fff8d437',rand()*4)}
 for(let [r,b,w] of [[747,'#8f321f',47],[730,'#ffe4a1',4],[692,red,67],[656,'#fff0bd',7],[634,'#8e4327',3],[145,'#c16132',2]])circle(768,768,r,null,b,w)
 c.save();c.translate(768,768)
 for(let i=0;i<72;i++){c.rotate(Math.PI/36);if(i%3)bloom(0,692,16,cream);else line([[-29,687],[0,711],[29,687],[0,674],[-29,687]],gold,5)}
 c.restore()
 for(let i=-1;i<=1;i+=2)line([[768+i*3,0],[768+i*3,1536]],i<0?'#904c2266':'#fff5b988',4)
})}
export function tail(n){return art(1368,204,({box,circle,line,label,bloom})=>{
 box(0,0,1368,204,red);box(6,9,1353,186,cream);box(10,15,1344,174,red)
 for(let i=0;i<9;i++)bloom(58+92*i,103,22,cream)
 label(['入座','上菜','合圆'][n],1139,138,90,cream)
 line([[1246,103],[1320,103],[1287,69]],cream,10);line([[1287,137],[1320,103]],cream,10)
})}
export function wheel(){return art(512,512,({c,circle,line,label})=>{
 circle(256,256,251,red,'#8c351e',7);circle(256,256,219,null,cream,6);circle(256,256,38,gold,cream,4);c.translate(256,256)
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);line([[-79,-137],[0,-157],[79,-137],[50,-177]],cream,12);label('转',0,-80,57,cream)}
})}
