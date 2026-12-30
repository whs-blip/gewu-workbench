import {asset,picture,materialStrip,vertical} from './design.js'
import {createStage} from './stage.js'
import {tracks,synth} from './audio.js'
import {swatches,acts} from './score.js'
const key=new URL(location).searchParams.get('plate'),m=document.querySelector('main')
const list=['entrance','style-sheet','storyboard-cut','diorama-layers','timeline-crop','lab'],labels=['夜巡茶杯湖','材料与尺度','弧线如何接住下一镜','四层景箱的秘密','停摆之后，还有一声','尺度、定格抽帧与声画发条微台']
const img=k=>'<img src="'+asset(k)+'">',fig=(k,a,b='')=>'<figure>'+img(k)+'<figcaption><b>'+a+'</b>'+b+'</figcaption></figure>'
function paper(num,title,sub,foot,body){
 m.className='paper'
 m.innerHTML='<header><div><small>格物工坊　 /　 第 10 章　 智能影像与视听创作</small><h1>'+title+'</h1></div><aside><b>图 '+num+'</b><br>'+sub+'</aside></header>'+body+'<footer><span>午夜喵专列　　✦　　CAT EXPRESS</span><span>'+foot+'</span><span>M2 — 02　/　0'+(list.indexOf(key)+1)+'</span></footer>'
}
switch(key){
case 'entrance':{let c=document.createElement('canvas');m.append(c);let st=await createStage(c,3840);window.renderInfo=st.draw(21);break}
case 'style-sheet':
paper('10-1',labels[1],'视觉设定卷　·　材质锚点与色样','100 ∶ 1　/　想象中的尺度错位',
'<div class="split"><div><h2>01　四种表面，四种光</h2><div class="samples">'+materialStrip()+'</div><div class="chips">'+swatches.map((c,i)=>'<div><span style="background:'+c+'"></span>'+['车漆黄','工装蓝','暖橘','黄铜','茜草暗底'][i]+'<br>'+c.toUpperCase()+'</div>').join('')+'</div></div><div><h2>02　让小爪刚好搭住车窗</h2><div class="scale">'+img('train')+img('cat')+'</div><div class="rule"><strong>车身宽 1.00</strong><span>同一把尺　/　夜巡主姿</span><strong>橘猫宽 0.38</strong></div><div class="line"><div class="no">'+img('wrong')+'</div><p><i>退件　/　光滑塑料</i><br>脸颊失去绒毛的轮廓。<br>保留帽沿细丝和针脚，<br>让逆光勾出橘色毛边。</p></div></div></div>');break
case 'storyboard-cut':
paper('10-2　上',labels[2],'剪接台　·　四幕计时与依形剪接','镜头以 60 格取样　 /　 偶人每秒 12 个姿态',
'<h2>01　四幕，六十秒</h2><div class="four">'+acts.map(([s,e,n],i)=>fig(['s0','s3','s5','s7'][i],n,String(s).padStart(2,0)+' — '+e+' 秒')).join('')+'</div><div class="stripe match"><div><h2>02　看弧顶</h2><p class="stamp">11.96 秒 → 12.00 秒</p><p>A 留在书桌远处。<br>B 推近耳机的亮弧，<br>让视线落在门楣上。<br>两条路共用同一入镜。</p></div>'+fig('a','A　直接硬切','小弧')+fig('b','B　依形推进','大弧')+fig('door','下一镜　键帽隧道','出洞')+'</div>');break
case 'diorama-layers':
paper('10-2　下',labels[3],'多层摄影　·　侧转 32° 与穿帮修复','独立遮罩　 /　 同机位对照　 /　 第 21 秒',
'<div class="break"><div class="diagram">'+img('break')+'<div class="keys top"><span>近景　＋ Z</span><span>32°　侧视</span><span>远景　− Z</span></div><div class="keys"><span>① 织锦铜框</span><span>② 虚焦茶杯</span><span>③ 毛毡电车</span><span>④ 纸雕夜空</span></div></div><div class="fix">'+fig('bad','×　候选穿帮','塑料脸　/　逆向 ←')+fig('s3','✓　分层修复','绒毛边　/　顺向 →')+'</div></div>');break
case 'timeline-crop':{
paper('10-3',labels[4],'交付台　·　声音余韵与竖幅重构','四轨独立合成　 /　 最后四秒　 /　 色带标出留声区',
'<div class="delivery"><section><h2>01　画面停在 58.5 秒</h2><small>声轨峰值包络　 /　 56.0 — 60.0 秒</small><div class="wave">'+tracks.map((s,i)=>'<div class="track"><span><b>0'+(i+1)+'</b>'+s+'</span><canvas width=1456 height=188></canvas></div>').join('')+'<div class="tail"></div><div class="line"><span>56 s</span><span>57 s</span><span>58 s</span><span>59 s</span><span>60 s</span></div></div><p>手停了，铃声继续。<i>　58.5 — 60 秒　/　余韵 1.5 秒</i></p></section><section><h2>02　让视线跟着列车走</h2><div class="comparison"><figure><div class="mask">'+img('s3')+'<b id="crop"></b></div><figcaption>16 ∶ 9　横幅景箱</figcaption></figure><figure><canvas class="gilt" width=675 height=1200></canvas><figcaption>9 ∶ 16　重装铜框</figcaption></figure></div><div class="guide">先取下横向画框，再用眼睛的位置确定取景中心。<br>给放大镜留出空间，最后装回竖向画框。</div></section></div>')
 const im=await picture('wide'),src=document.createElement('canvas');src.width=1920;src.height=1080;src.getContext('2d').drawImage(im,0,0);vertical(document.querySelector('.gilt'),src,832,await picture('frame'))
 for(let [i,c] of [...document.querySelectorAll('.wave canvas')].entries()){
 let arr=synth(i,0,60,32000).subarray(56*32000),ctx=c.getContext('2d')
 ctx.fillStyle=['#5c3441','#1f5759','#ad4826','#234f90'][i]
 for(let j=0;j<c.width;j++){
 let peak=0;for(let k=Math.floor(j*arr.length/c.width);k<Math.floor((j+1)*arr.length/c.width);k++)peak=Math.max(peak,Math.abs(arr[k]))
 let h=1+Math.min(90,peak*290);ctx.fillRect(j,94-h,1,2*h)}
 }break}
case 'lab':location.replace('../../labs/diorama-cinema/?plate');break
default:document.body.className='list';m.innerHTML='<header><h1>午夜喵专列　/　图版卷</h1><a href="./">回到放映室 ↗</a></header><section>'+list.map((v,i)=>'<figure><a href="?plate='+v+'"><img src="evidence/'+v+'.png"></a><figcaption><a href="?plate='+v+'">0'+(i+1)+'　'+labels[i]+'</a><a href="evidence/'+v+'.png" download>4K ↓</a></figcaption></figure>').join('')+'</section>'}
await Promise.all([...m.querySelectorAll('img')].map(i=>i.decode()))
await document.fonts.ready;await new Promise(requestAnimationFrame);window.ready=key!=='lab'
