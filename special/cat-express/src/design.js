import {swatches,shots,HALF,clipX} from './score.js'
const base=new URL('../assets/',import.meta.url)
export const asset=k=>new URL(k+'.webp',base).href
export const materials=[['提花织锦','frame','0 0','850%'],['氧化黄铜','gear','20% 24%','200%'],['羊毛毡','cat','42% 36%','222%'],['纸雕夜幕','night','18% 12%','340%']]
export const materialStrip=()=>materials.map(([n,k,p,s])=>'<span style="background-image:url('+asset(k)+');background-position:'+p+';background-size:'+s+'"><label>'+n+'</label></span>').join('')
export const chips=()=>swatches.map(c=>'<span title="'+c+'" style="background:'+c+'"></span>').join('')
const pad=n=>('0'+n).slice(-2)
export const time=t=>pad(Math.floor(t/60))+'′ '+pad(Math.floor(t%60))+'″'
export function book(){
return '<article><small>格物工坊　/　10.1　·　材质视觉圣经</small><h2>指尖的一百倍</h2><div class="mats">'+materialStrip()+'</div><div class="palette">'+chips()+'</div><p>让车灯穿过杯沿，让纤维接住一圈逆光。车身明黄，制服深蓝，脸颊留一点橘。每秒换十二次姿态，镜头单独滑行。</p><div class="reject"><img src="'+asset('wrong')+'"></div><p>退回重做　·　塑料高光吞掉了毛边。</p><a href="./explainer.html">翻阅创作手记 ↗</a>　<a href="./plates.html">出版图版 ↗</a></article><article><small>10.2　/　00′ 00″ — 01′ 00″</small><h2>八格计时分镜</h2><div class="cards">'+shots.map(([a,b,t,n,d],i)=>'<button data-shot="'+t+'" title="'+d+'"><img src="'+asset('s'+i)+'">'+time(a)+'　'+n+'</button>').join('')+'</div></article>'}
export const picture=async k=>{const im=new Image();im.src=asset(k);await im.decode();return im}
export function vertical(dst,src,x,rim){
const g=dst.getContext('2d'),w=dst.width,h=dst.height
g.fillStyle='#251528';g.fillRect(0,0,w,h)
g.drawImage(src,(clipX(x)-HALF)*src.width/1600,0,src.width*2*HALF/1600,src.height,0,0,w,h)
if(rim){g.save();g.translate(w,0);g.rotate(Math.PI/2);g.drawImage(rim,0,0,h,w);g.restore()}}
