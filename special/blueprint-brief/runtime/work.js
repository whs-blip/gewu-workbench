;(()=>{
'use strict'
const lab=document.body.dataset.mode==='lab', $=s=>document.querySelector(s), desk=$('#desk')
const {icon,beast,box,bird,book,venn,dial}=Art, {tracks,scenes}=R
const cfg=new URLSearchParams(location.search), pages=['entrance','three-tracks','bone-translation','iid-triad','xray-layout']
const btn=(op,label,cls='',active)=>`<button type="button" class="${cls}" data-op="${op}" ${active===undefined?'':'aria-pressed="'+active+'"'}>${label}</button>`
const row=(content,cls='')=>`<div class="row ${cls}">${content}</div>`
const options=(values,op,val,cls='')=>row(values.map((t,i)=>btn(op+'-'+i,t,'',Array.isArray(val)?val.includes(i):val===i)).join(''),'options '+cls)
const range=(id,min,max,value,name)=>`<input type="range" id="${id}" min="${min}" max="${max}" step="1" aria-label="${name}" value="${value}">`
const cross='<i></i><i></i><i></i><i></i>'
const ref=(a,b)=>`<div class="ref"><b>${a}</b>${b}</div>`
const pageTitle=(no,title,sub)=>row(`<div><span class="small">${no}</span><h1>${title}</h1></div><span>${sub}</span>`,'pageTitle')
function illustration(i){return [book,bird,()=>Model({plain:true})][i]()}
let s,page,prev,plain,pet,wire,yaw,pitch,part,sound,ac,abort,dragger,frame,modal,mounted=false,bindings=0,activeURL=new Set(),revokeTimer
const route=()=>R.decide(s.scene,s.memory,s.force).route
function restore(){
 let obj
 try{obj=JSON.parse(cfg.get('cfg'))}catch{}
 s=R.validState(obj)?Object.fromEntries(Object.keys(R.fresh()).map(k=>[k,obj[k]])):R.fresh()
 page=Math.max(0,pages.indexOf(cfg.get('plate')));prev=0
 if(page===2&&!obj)s.morph=65
 part=-1;plain=false;pet=false;wire=false;sound=false;modal='';resetView()
}
function resetView(){yaw=page===4?-35:-27;pitch=page===4?24:14;pet=false}
function noise(long=false){
 if(!sound||!window.AudioContext)return
 ac=ac||new AudioContext()
 if(ac.state==='suspended')ac.resume().catch(()=>{})
 const d=long ? .32 : .11,b=ac.createBuffer(1,Math.floor(d*ac.sampleRate),ac.sampleRate),v=b.getChannelData(0)
 let prev=0
 for(let j=0;j<v.length;j++){let t=j/v.length,rand=Math.random()*2-1;prev=.64*prev+.36*rand;v[j]=prev*Math.sin(t*Math.PI)*.062*(.7+.3*Math.cos(t*(long?18:31)))}
 let src=ac.createBufferSource();src.buffer=b;src.connect(ac.destination);src.onended=()=>src.disconnect();src.start()
}
const audio=()=>btn('audio',icon(sound?'sound':'mute')+(sound?'纸声已开':'纸声已关'),'audio',sound)
const link=()=>`<a class="pill jump" href="${lab?'../../special/blueprint-brief/':'../../labs/action-to-hardware/'}index.html?cfg=${encodeURIComponent(JSON.stringify(s))}">${lab?'进入檐兽蓝图立项台':'选型微台'} ${icon('arrow')}</a>`
function head(){return `<header><div class="brand">${cross}${icon('mark')}<strong>格物工坊</strong><span>·</span>${lab?'实验 13A / 13B　动作到硬件选型微台':'C2-01　檐兽蓝图立项台'}</div>${row(lab?btn('reset',icon('rotate')+'复位四实验','pill')+link():btn('blind',icon('eye')+'去皮盲测','pill')+btn('research','考据分界 <kbd>Tab</kbd>','pill')+btn('export','导出立项单 '+icon('down'),'pill')+link())}</header>`}
function footer(){return `<footer><div class="footmeta">${lab?'13A + 13B':'C2–01　/　0'+(page+1)+'　—　05'}<span>AI 辅助生成 · 教学概念</span></div>${lab?'<div>选择生活仪式 → 调节记忆需求 → 配对感官与表达 → 检查三环</div>':`<nav>${['场景立项','三轨对比 <small>无电 / 微动 / AI</small>','骨线转译','IID 三环体检','<kbd>X</kbd> 蓝图规格'].map((t,i)=>btn('page-'+i,t,'',page===i)).join('')}</nav>`}${audio()}</footer>`}
function model(){
 if(page!==4&&s.morph<100){
   let t=Math.min(1,s.morph/86),k=Math.max(0,(s.morph-86)/14)
   if(k===0)return beast(t,false,pet)
   let u=k*k*(3-2*k)
   return `<div class="blend" style="opacity:${1-u}">${beast(t,false,pet)}</div><div class="blend" style="opacity:${u}">${Model({yaw:yaw-(1-u)*45,pitch,wire,pet})}</div>`
 }
 return Model({yaw,pitch,wire,inside:page===4,part,pet})
}
const spin=()=>`<div id="spin" tabindex="0" role="button" aria-label="拖动旋转模型，轻点抚摸，方向键可旋转">${model()}</div>`
const adjust=()=>row(btn('resetView',icon('rotate')+'视角复位')+(page===4?'':btn('wire',icon(wire?'cube':'grid')+(wire?'平涂':'线框'),'wire',wire)+btn('pet',icon('hand')+(pet?'抬头':'轻抚'),'pet',pet)),'adjust')
const morph=()=>row(`<strong>脊兽</strong>${range('morph',0,100,s.morph,'骨线形态转译')}<strong>檐兽</strong><output id="mval">${s.morph}%</output>`,'morph')
function entrance(){
 const scene=scenes[s.scene],r=route()
 return `<div class="scene strip">
 ${row(`<strong><span class="small">13.1</span>　生活情境</strong>`+options(scenes.map((x,i)=>icon(['moon','home','tea','case'][i])+x[0]),'scene',s.scene),'choose')}
 ${row(`<span class="demandtag">设计需求</span><b>${scene[1]}</b>`,'demand')}
 </div>
 <div class="stage">
 <div class="markbox">${cross}</div>
 <div class="intro"><span class="small">C2–01　 /　 概念机 03</span><h1>檐兽</h1><h3>端侧 AI 桌面伴侣</h3></div>
 <div class="metaTop">${s.scene===0&&r===2?'正交投影　 /　 可换打印壳':`当前方案　 /　 ${tracks[r].tag}《${tracks[r].name}》`}<br><span>${s.scene===0&&r===2?'拖动旋转　·　点按轻抚':'图中保留檐兽作比较基准'}</span></div>
 <div class="dial">${dial()}</div>
 <svg class="leaders" viewBox="0 0 1500 565" fill="none" stroke="#1e4b8f" stroke-width="1.4"><g stroke-dasharray="5 7" opacity=".42"><path d="M750 23V522M410 285H1090"/></g>
 ${['M71 239H371L493 177','M71 401H366L501 437','M1429 239H1129L1019 175','M1429 401H1140L1021 430'].map(d=>`<path d="${d}"/>`).join('')}</svg>
 ${[['A','掌心尺度','76 × 64 × 52','mm'],['B','镇纸配重','215','g'],['C','单套课堂预算','¥168',''],['D','云端上传','0','秒']].map(([id,k,v,u],i)=>`<div class="call c${i}"><span>${id}　/　${k}</span><strong>${v} <small>${u}</small></strong></div>`).join('')}
 ${spin()}<div class="bottomTools">${morph()}${adjust()}</div>
 </div>`
}
function compare(){return pageTitle('图 13-1　 /　 13.2','三条路线，哪一步需要通电？','同一把尺子衡量动作、记忆与单套材料费。')+`<div class="trio">${tracks.map((t,i)=>`<article class="sheet track"><div class="trackhead"><span>${t.code}　/　${i===2?'2026 ':''}${t.tag}</span>${i===route()?'<span class="tag">当前方案</span>':''}</div>
 <h2>${t.name}</h2><div class="drawing">${illustration(i)}</div>
 <div class="quote"><strong>${t.verb}</strong><b>¥${t.cost}</b></div><p>${t.action}</p>
 ${ref('结构',t.tech)}${ref('记忆',t.memory)}${ref('供电',i===0?'无需充电':t.power)}${ref('取舍',['把团圆留给共读','一次回应后归于安静','本地记忆与开源换壳共创'][i])}
 ${btn('scenePick-'+[1,2,0][i],'试用'+['家宴','茶席','伴读'][i]+'情境 '+icon('arrow'),'try')}</article>`).join('')}</div>`}
function miniBlind(){
 return `<div class="pair"><div>${box(plain)}<b>公模方盒 · 循环报时</b></div><button data-op="touch" type="button">${beast(1,plain,pet,false)}<b>檐兽 · ${pet?'眯眼低首':'轻抚试试'}</b></button></div>`
}
function bone(){
 return pageTitle('图 13-2　 /　 13.3','从垂脊到书桌，留下三条骨线','A　昂首仰角　　　 B　耳脊警觉线　　　 C　伏底贴瓦线')+
 `<div class="sheet evolving"><div class="evolution">${[0,.32,s.morph/100,1].map((t,i)=>`<div><span class="small">0${i+1}　/　${['垂脊观察','提取骨线','切面推演','伏底压页'][i]}</span><div ${i===2?'id="liveBone"':''}>${beast(t,false,false,true)}</div><p>${['蹲踞昂首，沿瓦面稳坐','收去卷尾与琉璃装饰','拖动下方滑杆，观察轮廓','双圆眼屏与防滑配重底'][i]}</p></div>`).join('')}</div>${morph()}</div>
 <div class="boneLower"><article class="sheet"><h2>保留骨法，简化构造</h2>${ref('保留','抬头守望、双耳警觉、伏底稳坐的姿态。')}${ref('简化','卷鬃与鳞饰让位于平整分件，便于换壳。')}${ref('新编','抚摸后眯眼低首，是当代陪伴动作。')}<small>观察性线描 · 非文物实测复原</small></article><article class="sheet"><div><h2>去皮留动作</h2><p>擦掉纹样后，哪一件还保留着伏脊的姿态？</p>${btn('plain',plain?'显示纹样':'纯黑白动作剪影','pill',plain)}</div>${miniBlind()}</article></div>`
}
function control(){
 return `<div class="controls">
 <div class="split"><b>目标单价</b><strong id="priceval">¥${s.price}</strong></div>
 ${range('price',35,299,s.price,'目标单价')}<div class="split limits"><span>¥35</span><span>¥299</span></div>
 <b>续航 / 供电方式</b>${options(R.power,'power',s.power)}
 <b>隐私方案</b>${options(['纯端侧离线','强制云端录音'],'cloud',+s.cloud)}
 </div>`
}
function rings(){
 const r=route()
 return venn(R.assess(s),lab?null:[[ '书桌陪伴','围坐共读','静候茶水','旅途减压'][s.scene],['纸艺 ¥32','微动 ¥105','端侧 ¥168'][r],['共读套件','曲木套件','开源换壳'][r]])
}
function audit(){
 const t=tracks[route()],a=R.assess(s)
 return `<div class="verdict ${a.pass?'pass':'risk'}">${a.pass?`通过三环　·　单套材料 ¥${t.cost}，余量 ¥${a.delta}`:lab?a.risk.map(x=>x.split(' · ')[0].split('违反')[0].split('，请')[0].replace('目标单价未覆盖单套材料费。','单价低于材料费').replace('电子器件缺少供电。','供电缺失').replace('无电方案应去掉电源。','移除电源')).join(' / '):a.risk.join(' ')}</div>`
}
function iid(){
 let r=route(),t=tracks[r]
 return pageTitle('13.4　 /　 IID','需求 × 技术 × 商业','课堂三环体检　 /　 调节右侧条件，观察落点与风险。')+
 `<div class="iid sheet"><div class="vbox"><div id="venn">${rings()}</div><div class="small">三环交集为可继续打样区　 /　 课程自定阈值</div></div><div class="detail"><h2>${t.name} <small>·　¥${t.cost} / 套</small></h2>${ref('需求',scenes[s.scene][0]+'　·　'+scenes[s.scene][3])}${ref('技术',t.tech)}${ref('商业',['共读纸艺套件','曲木与自绘 PCB 套件','开源 3D 打印外壳，支持换壳共创'][r])}${control()}<div id="audit">${audit()}</div>${btn('defaults','恢复场景配组','textlink')}</div></div>`
}
function xray(){
 const labels=['主控板','双圆眼屏','微舵机','锂电仓','配重仓','可换外壳','触摸感知']
 return pageTitle('13.4　 /　 X','拆开檐兽，看见内部秩序','76 × 64 × 52 mm　 /　 215 g　 /　 端侧离线')+
 `<div class="assembly"><div class="explode"><div class="markbox">${cross}</div>
 ${spin()}<div class="xnote">正交分层示意　 /　 拖动旋转</div>
 <svg viewBox="0 0 975 620" class="leaders" stroke="#1e4b8f" stroke-width="1.3" fill="none">
 <path d="M55 179H234L343 220M55 345H218L348 311M55 475H228L350 452M903 158H725L598 235M903 384H771L666 365L626 384"/>
 <path d="M240 534V581M716 534V581M240 573H716M240 568l10 10M716 568l-10 10M798 199H830M798 484H830M818 199V484M812 193l12 12M812 478l12 12"/>
 ${[[55,165,'02　双圆眼屏'],[55,331,'01　ESP32-S3'],[55,461,'05　低位配重'],[756,144,'03　微舵机'],[841,373,'04　锂电仓'],[444,601,'76 mm'],[833,287,'52 mm'],[716,483,'深 64 mm']].map(([x,y,t])=>`<text x="${x}" y="${y}" font-size="18" font-weight="700" fill="#1e4b8f" stroke="none">${t}</text>`).join('')}</svg>
 ${adjust()}</div><article class="sheet bom"><div class="split"><h2>单套用料</h2><b>教学参考价</b></div>
 ${tracks[2].parts.map(([name,cost],i)=>btn('part-'+i,`<small>0${i+1}</small><b>${name}</b><span>¥${cost}</span>`,'part',part===i)).join('')}
 <div class="split total">合计 <b>¥${R.sum(tracks[2])}</b></div><p id="partnote">${part<0?'点击部件查看占位。配重下置，留出眼屏排线和转轴活动空间。':labels[part]+'　·　'+['中央布置，预留天线净空。','前向开窗，避开舵机摆幅。','靠后上置，点首机构待验证。','配重上方，需独立保护。','压低重心，底面配防滑垫。','外层网格表示可更换壳体。','额部预留触摸区。'][part]}</p><small>爆炸间距为阅读偏移，非加工或装配依据。</small></article></div>`
}
function labCard(n,title,code,body){
 return `<article class="sheet exp"><div class="split"><h2><em>${n}</em>${title}</h2><small>${code}</small></div>${body}</article>`
}
function trial(){
 return miniBlind()+row(btn('plain',plain?'显示纹样':'纯黑白动作剪影','pill',plain)+`<span>${plain?'纹样退场，方盒只剩报时。檐兽仍能伏底压纸。':'点击檐兽轻抚，再擦掉纹样比较。'}</span>`,'trial')
}
function trackHint(){
 const d=R.decide(s.scene,s.memory,s.force)
 return row(tracks.map((t,i)=>`<div class="route ${i===d.route?'selected':''}"><b>${t.tag}</b><span>《${t.name}》</span></div>`).join(''),'routes')+
 `<div class="verdict ${d.warning?'risk':''}">${d.warning||'建议 '+tracks[d.recommendation].tag+'　·　'+(R.route(scenes[s.scene][2])===d.route?scenes[s.scene][4]:tracks[d.route].action)}</div>`
}
function center(){return ['纸连杆','单传感控制','ESP32-S3'][route()]}
function labView(){
 return `<div class="experiments">`+
 labCard('壹','擦掉纹样，还认得出文化吗？','13A　去皮试金石',trial())+
 labCard('贰','该不该通电？','13B　三轨减法裁决器',
 options(['深夜书桌久坐提醒','一家人围坐开席','午后静读点首','旅途减压'],'scene',s.scene,'ritual')+
 `<div class="split"><b>动态记忆与情境回应程度</b><strong id="memval">${s.memory} / 100</strong></div>${range('memory',0,100,s.memory,'记忆与情境回应程度')}<div id="trackhint">${trackHint()}</div>`+
 row(btn('force',s.force?'撤掉芯片与屏幕':'强加芯片与屏幕','pill',s.force)+btn('defaults','恢复推荐','textlink'),'forcing'))+
 labCard('叁','感官 — 中枢 — 表达','13B　极简配组',
 `<div class="split"><b>感官　/　单选</b><span id="core">${center()}</span></div>${options(R.sensors,'sensor',s.sensor)}<div class="split"><b>表达　/　可多选</b><span>静默与其他输出互斥</span></div>${options(R.outputs,'out',s.out)}<div id="feedback" class="verdict ${R.overload(s.out)?'risk':''}">${R.overload(s.out)?'喧哗过载 · 已拦截四项并发，请关闭至少一项。':route()?R.sensors[s.sensor]+'　→　'+center()+'　→　'+s.out.map(i=>R.outputs[i]).join('、'):'无电路线保留手拉动作。电子配组仅用于试选，不计入用料。'}</div>`)+
 labCard('肆','清华 IID 三环快速体检','13B　课堂推演',`<div class="labAudit"><div id="venn">${rings()}</div>${control()}</div><div id="audit">${audit()}</div>`)+'</div>'
}
function dialog(){
 let b=R.brief(s)
 return `<dialog aria-label="${modal==='blind'?'去皮盲测':'产品立项与考据分界单'}" class="${modal}"><div class="split"><h2>${modal==='blind'?'去皮盲测 · 不看纹样，还看得到动作吗？':'产品立项与考据分界单'}</h2>${btn('close','关闭　'+icon('close'),'pill')}</div>${modal==='blind'?trial():`<div class="spread"><article><span class="small">01　/　考据边界</span><h3>文化原型与当代演绎</h3><div class="table"><b>观察</b><b>原型 / 史料范围</b><b>当代设计解读</b>${R.boundary.flat().map(x=>'<span>'+x+'</span>').join('')}</div><p>依据故宫博物院《走兽》。守夜叙事与骨线为教学提炼。</p></article>
 <article><span class="small">02　/　立项规格</span><h3>${b.work} · ${b.route}</h3>${ref('情境',b.scenario)}${ref('动作',b.interaction.input+' → '+b.interaction.output.join('、'))}${ref('供电',b.power+'　·　'+b.privacy)}${ref('价格',`材料 ¥${b.materialCNY}　/　目标 ¥${b.targetCNY}`)}${audit()}<p>下载一页智能文创蓝图立项单</p>${row(btn('json','JSON '+icon('down'),'pill primary')+btn('svg','SVG '+icon('down'),'pill')+'<a href="explainer.html" target="_blank" rel="noopener">阅读说明 ↗</a>')}</article></div>`}</dialog>`
}
const xml=(text)=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function asSVG(){
 const b=R.brief(s),t=tracks[route()]
 const label=(x,y,txt,sz=25,col='#151922',bold=false)=>`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${bold?700:400}" fill="${col}">${xml(txt)}</text>`
 const wrap=(txt,y,len=40,sz=25)=>Array.from(txt.match(new RegExp('.{1,'+len+'}','gu'))||[],(l,i)=>label(76,y+i*(sz+10),l,sz)).join('')
 const rule=y=>`<path d="M76 ${y}H1124" stroke="#1e4b8f"/>`
 let out=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600" font-family="Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif"><title>${b.title}</title><desc>${b.notice}</desc><rect width="1200" height="1600" fill="#edf4ff"/><rect x="35" y="35" width="1130" height="1530" fill="white" stroke="#1e4b8f"/>`+
 label(76,102,'格物工坊　/　C2–01　　一页智能文创蓝图立项单',24,'#1e4b8f',true)+rule(132)+label(76,211,b.work+'　·　'+b.route,49,'#151922',true)+wrap(b.need,276)+
 illustration(route()).replace('<svg ','<svg x="600" y="334" width="510" height="352" ')+
 [b.scenario,'记忆需求 '+b.memory+' / 100　·　建议 '+b.recommended,b.interaction.input+' → '+b.interaction.core,b.interaction.output.join('、'),b.power+'　/　'+b.privacy,route()===2?'76 × 64 × 52 mm　·　215 g　·　0 秒上传目标':t.tech,'骨线转译进度 '+s.morph+'%'].map((l,i)=>label(76,395+i*44,l,22)).join('')+rule(713)+label(76,769,'单套材料估算　¥'+b.materialCNY+'　　 目标单价　¥'+b.targetCNY,30,'#1e4b8f',true)+t.parts.map(([k,v],i)=>label(76+535*(i%2),824+Math.floor(i/2)*43,k+'　　¥'+v)).join('')+
 rule(998)+label(76,1053,b.audit.pass?'三环体检通过':'三环体检 · 待修正',29,b.audit.pass?'#167a6e':'#b83723',true)+wrap(b.audit.risk.join(' ')||'当前需求、技术与课堂预算匹配，仍需实物验证。',1099,45,22)+rule(1215)+label(76,1266,'考据边界　/　檐兽案例',28,'#1e4b8f',true)+R.boundary.map(([k,f,a],i)=>label(76,1310+i*43,k+'　'+f+a,20)).join('')+rule(1482)+label(76,1534,b.notice,22,'#1e4b8f')+'</svg>'
 return out
}
function release(){clearTimeout(revokeTimer);for(const u of activeURL)URL.revokeObjectURL(u);activeURL.clear()}
function save(kind){
 const b=R.brief(s);if(!R.valid(b))throw Error('导出校验失败')
 const blob=new Blob([kind==='json'?JSON.stringify(b,null,2):asSVG()],{type:kind==='json'?'application/json':'image/svg+xml'})
 const url=URL.createObjectURL(blob),a=document.createElement('a');activeURL.add(url)
 a.href=url;a.download='C201-'+b.work+'-立项单.'+kind;a.click();clearTimeout(revokeTimer);revokeTimer=setTimeout(release,2500)
}
function showDialog(){
 const d=$('dialog');if(d){d.close();d.remove()}
 if(modal){desk.insertAdjacentHTML('beforeend',dialog());$('dialog').showModal()}
}
function paint(){
 if(dragger)dragger=null
 desk.innerHTML=head()+'<main>'+(lab?labView():[entrance,compare,bone,iid,xray][page]())+'</main>'+footer()
 if(modal)showDialog()
}
function refresh(){
 if(page===4&&$('.explode .leaders'))$('.explode .leaders').style.visibility=(pitch===24&&yaw===-35)?'visible':'hidden'
 if($('#spin'))$('#spin').innerHTML=model()
}
function jump(){let a=$('a.jump');if(a)a.href=a.href.split('?')[0]+'?cfg='+encodeURIComponent(JSON.stringify(s))}
function input(e){
 const target=e.target,key=target.id
 if(!['memory','price','morph'].includes(key))return
 const v=+target.value,old=route();s[key]=v
 if(key==='morph'){
  $('#mval').textContent=v+'%'
  if(page===2)$('#liveBone').innerHTML=beast(v/100)
  else refresh()
 }else{
  if(key==='memory'){
   $('#memval').textContent=v+' / 100';$('#trackhint').innerHTML=trackHint()
   if(old!==route()){
    $('#core').textContent=center()
    $('#feedback').outerHTML=new DOMParser().parseFromString(labView(),'text/html').querySelector('#feedback').outerHTML
   }
  }else $('#priceval').textContent='¥'+v
  $('#venn').innerHTML=rings();$('#audit').innerHTML=audit()
 }
 jump()
}
function go(n){
 if(n===4&&page!==4)prev=page
 if(n===2&&page!==2&&s.morph===100)s.morph=65
 if(n===0&&page!==0)s.morph=100
 page=n;part=-1;resetView();paint()
}
function op(str){
 let [k,id]=str.split('-');let i=+id
 noise(['page','research','export','blind'].includes(k))
 switch(k){
  case 'audio':sound=!sound;noise();$('.audio').outerHTML=audio();if(!sound&&ac){ac.close();ac=null}return
  case 'close':modal='';showDialog();return
  case 'blind':case 'research':case 'export':modal=k;showDialog();return
  case 'svg':case 'json':save(k);return
  case 'page':go(i);return
  case 'scenePick':s=R.fresh(i);go(0);return
  case 'scene':s=R.fresh(i);pet=false;break
  case 'plain':plain=!plain;break
  case 'touch':case 'pet':pet=!pet;break
  case 'wire':wire=!wire;s.morph=100;break
  case 'resetView':resetView();s.morph=100;break
  case 'force':s.force=!s.force;break
  case 'sensor':s.sensor=i;break
  case 'out':s.out=R.toggle(s.out,i);break
  case 'power':s.power=i;break
  case 'cloud':s.cloud=!!i;break
  case 'part':part=part===i?-1:i;break
  case 'defaults':s=R.fresh(s.scene);break
  case 'reset':s=R.fresh();plain=pet=false;break
  default:return
 }
 if(modal)showDialog();else {paint();if(page===4)refresh()}
}
function key(e){
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(modal){if(e.key==='Escape'){e.preventDefault();op('close')}return}
 if(lab)return
 if(e.key==='Tab'&&!e.shiftKey&&(!e.target.closest('button,input,a,#spin')||e.target.id==='spin')){e.preventDefault();op('research');return}
 if(e.key.toLowerCase()==='x'){e.preventDefault();go(page===4?prev:4);return}
 if(e.target.id==='spin'){
  if(e.key==='Enter'||e.key===' '){e.preventDefault();if(page===0)op('pet');return}
  if(e.key.startsWith('Arrow')){e.preventDefault();rotate(yaw+({ArrowLeft:-6,ArrowRight:6}[e.key]||0),pitch+({ArrowUp:4,ArrowDown:-4}[e.key]||0))}
 }
}
function rotate(x,y){yaw=(x%360+540)%360-180;pitch=Math.max(-18,Math.min(44,y));if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()})}
function down(e){
 const target=e.target.closest('#spin')
 if(!target||e.button!==0)return
 target.setPointerCapture(e.pointerId)
 dragger={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false}
}
function move(e){
 if(!dragger||dragger.id!==e.pointerId)return
 let dx=e.clientX-dragger.x,dy=e.clientY-dragger.y
 if(Math.hypot(dx,dy)>3)dragger.moved=true
 if(dragger.moved){if(s.morph<100&&page===0){s.morph=100;$('#morph').value=100;$('#mval').textContent='100%';jump()}rotate(dragger.yaw+dx*.35,dragger.pitch+dy*.24)}
}
function up(e){if(!dragger)return;const tap=!dragger.moved&&e.type==='pointerup';dragger=null;if(tap&&page===0)op('pet')}
function fit(){let scale=Math.min(innerWidth/1600,innerHeight/900);desk.style.setProperty('--scale',scale);desk.style.transform='translate(-50%,-50%) scale('+scale+')'}
function destroy(){
 if(!mounted)return
 abort.abort();bindings=0;cancelAnimationFrame(frame);frame=0;dragger=null;release()
 if(ac){ac.close();ac=null}
 desk.replaceChildren();mounted=false
}
function mount(){
 destroy();restore();abort=new AbortController();mounted=true
 const on=(target,ev,f)=>{target.addEventListener(ev,f,{signal:abort.signal});bindings++}
 on(window,'resize',fit);on(window,'keydown',key)
 on(desk,'click',e=>{let b=e.target.closest('[data-op]');if(b)op(b.dataset.op)})
 on(desk,'input',input);on(desk,'change',()=>noise())
 on(desk,'pointerdown',down);on(desk,'pointermove',move);on(desk,'pointerup',up);on(desk,'pointercancel',up)
 fit();paint()
}
window.Work={mount,destroy,brief:()=>R.brief(s),svg:asSVG,status:()=>({mounted,bindings,frame:!!frame,drag:!!dragger,audio:!!ac,urls:activeURL.size,roots:desk.childElementCount,mode:lab?'lab':pages[page],yaw,pitch,wire,pet,plain})}
mount()
})()
