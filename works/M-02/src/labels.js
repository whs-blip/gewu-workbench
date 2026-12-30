import {panels,surface} from './motion.js'
import {random} from './kit.js'
const font='"Noto Serif CJK SC","Songti SC",serif',sans='"Noto Sans CJK SC","Microsoft YaHei",sans-serif'
const gold='#f7cd89'
function type(c,text,x,y,size,color,weight=500,f=sans,max){
 c.font=weight+' '+size+'px '+f;c.fillStyle=color
 if(max)c.fillText(text,x,y,max);else c.fillText(text,x,y)
}
function hair(c,x,y,right,bottom,color,w=2){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(right,bottom);c.stroke()
}
function fill(c,color,glint=true){
 const w=c.canvas.width,h=c.canvas.height
 c.fillStyle=color;c.fillRect(0,0,w,h)
 if(glint){
  const gradient=c.createLinearGradient(0,0,w,h)
  for(const [t,col]of [[0,'#e7ffff24'],[.22,'#e7ffff05'],[.67,'#e7ffff00'],[.81,'#e7ffff13'],[.85,'#fffbf911'],[.9,'#00000017'],[1,'#dfffff0f']])gradient.addColorStop(t,col)
  c.fillStyle=gradient;c.fillRect(0,0,w,h)
 }
}
const maxRows=9
const rowY=(i,n)=>(355+(i+.5)*(941/n))/1440
function indexAt(y,n){return Math.min(n-1,Math.max(0,Math.floor((y*1440-355)/(941/n))))}
function paintLabel(c,v,select){
 const rows=v.rows,n=rows.length
 fill(c,'#122328')
 c.strokeStyle='#e1b96c97';c.lineWidth=3;c.strokeRect(26,26,1948,1388)
 type(c,'典 籍 循 证   /   10',91,126,46,gold,600)
 type(c,v.preview?'DRY–RUN     /     审校稿':'EDITION     /     '+String(v.version).padStart(2,'0'),1410,126,40,'#c7dad8',500,sans,472)
 type(c,'营造法式',83,281,131,'#fbf1d5',700,font)
 type(c,'卷四　·　材份制度',692,275,65,gold,500,font)
 hair(c,83,339,1917,339,'#f4cf87a8',4)
 rows.forEach((r,i)=>{
  const y=rowY(i,n)*1440,h=941/n,active=select===i
  const color=!r.sourceId?'#ff9a83':r.status==='custom'?'#a2d8fb':active?gold:'#b2cbc7'
  if(active){c.fillStyle=r.sourceId?'#f1ae4521':'#ba321d66';c.fillRect(50,y-h/2+5,1900,h-10);c.fillStyle=color;c.fillRect(53,y-h/2+4,9,h-8)}
  type(c,r.sourceId||'△',95,y+23,57,color,600,'monospace')
  const words=(r.sourceId?'':r.label)+r.text
  const size=Math.min(77,h*.48),line=words.length>23&&h>160?2:1
  for(let j=0;j<line;j++){
   const step=Math.ceil(words.length/line)
   let part=words.slice(j*step,j*step+step)
   if(part.length>38)part=part.slice(0,37)+'…'
   type(c,part,238,y+size*.35+(j-(line-1)/2)*size*1.21,size,r.sourceId?'#fff3dc':'#ffb4a1',600,font,1648)
  }
  hair(c,85,y+h*.5,1915,y+h*.5,'#b3cdcc4b')
 })
 type(c,'校 勘   /   '+v.phase,90,1375,38,gold,600)
 type(c,'SHA–256   '+v.hash.slice(0,16),1174,1375,43,'#bad0ce',500,'monospace',707)
}
function paintDiff(c,v,plus){
 const tone=plus?(v.safe?'#ffdc8c':'#a2ffe0'):(v.safe?'#b5d6ff':'#ffbcac')
 fill(c,plus?v.safe?'#463819':'#0b4239':v.safe?'#203953':'#572623')
 c.strokeStyle=tone;c.lineWidth=4;c.setLineDash(plus?[]:[18,11]);c.strokeRect(18,18,988,616);c.setLineDash([])
 type(c,plus?'[＋增]　拟展文本':'[－删]　已审对照',54,109,63,tone,700)
 hair(c,54,158,967,158,tone,2)
 const items=v.diff.filter(x=>x.kind===(plus?'add':'del')).map(x=>x.text)
 let text=items.length?items.join(' · '):(plus?v.preview?'本句沿用原签':'尚无新增':v.preview?'无删除':'保留原签')
 if(plus&&v.blocked)text='⚠ 待核实　'+v.blocked+' 句　'+text
 for(let i=0;i<3;i++)type(c,text.slice(i*14,(i+1)*14)+(i===2&&text.length>42?'…':''),55,263+i*93,63,'#fff6e2',550,font,907)
 type(c,(plus?'PROPOSED':'PREVIOUS')+'   /   '+String(items.length).padStart(2,'0'),56,578,44,tone,600,'monospace')
}
function coinCard(c){
 fill(c,'#e3d1a9',false)
 const r=random(802)
 for(let i=0;i<24000;i++){c.fillStyle=r()>.5?'#3a27191b':'#ffecd03d';c.fillRect(r()*1600,r()*1024,r()*3,r()*5)}
 const rust='#90371f',ink='#29251e'
 type(c,'档 案 对 读     /     1978',68,100,48,rust,700)
 type(c,'百日元短缺传说',64,250,109,ink,700,font)
 type(c,'街机热潮真的引发了当年增铸吗？',68,336,50,rust,600)
 hair(c,66,384,1534,384,rust,4)
 for(const [i,n] of [440,292].entries()){
  const y=494+i*140
  type(c,'C'+(2-i)+'   '+(1977+i),67,y,52,ink,700,'monospace')
  c.fillStyle=i?rust:'#36504c';c.fillRect(410,y-57,n*1.55,52)
  type(c,(n/100).toFixed(2)+' 亿枚',1170,y,57,ink,700,sans)
 }
 type(c,'日本造币局　年铭别制造枚数　／　100 円',68,742,46,ink)
 type(c,'产量下降。局部流通是否短缺，仍需另证。',68,846,58,rust,700,font,1450)
 type(c,'线索　A. Williams (2017)　·　Krause 世界硬币标准目录',68,957,38,ink)
}
export function labels(K,root){
 const {T,group,slab,bar,disk,mat,glass,ink,pale,gold,dark,rim,bake,painted,face,ring}=K
 const targets={},maps={},contexts={},plates=group(root,'双层导光亚克力 · 策展与对照')
 const custom=group(plates,'外部文献索引')
 const mounts=group(plates,'拉丝轨道与透明支撑')
 for(const [name,p] of Object.entries(panels)){
  const {x,y,z,w,h,tilt}=p
  const isCard=name==='card',big=name==='label',isUser=name==='custom'
  const part=group(isUser?custom:plates,({label:'展签 · 逐句溯源',plus:'试签 · 新增',minus:'原签 · 删除',custom:'卡匣 · 供稿',card:'档案卡 · 百日元'})[name],x,y,z)
  part.rotation.x=tilt
  const [a,b]=big?[2000,1440]:isCard?[1600,1024]:isUser?[1792,368]:[1024,652]
  const {ctx,map}=painted(a,b)
  const m=face(part,map,w,h,isCard?.009:.002,name);m.userData.surface=name
  m.material.dispose();m.material=mat(name,0x000000,0,1,{emissive:0xffffff,emissiveMap:map,toneMapped:false})
  maps[name]=map;targets[name]=m;contexts[name]=ctx
  const frame=group(mounts,name,x,y,z);frame.rotation.x=tilt
  if(isUser){
   custom.add(frame);slab(frame,ink,0,-.049,0,w+.05,.094,h+.04)
   continue
  }
  if(isCard){slab(frame,mat('棉纸',0xc9ac7e),0,-.031,0,w+.014,.061,h+.014,.013);coinCard(ctx);continue}
  slab(frame,ink,0,-.106,.012,w+.065,.046,h+.068)
  slab(frame,glass,0,-.037,0,w+.21,.149,h+.21,.103)
  for(const sign of [-1,1]){
   const X=sign*(w/2+.041),Z=sign*(h/2+.049)
   bar(frame,rim,[X,.02,-h/2],[X,.02,h/2],.017)
   bar(frame,rim,[-w/2,.02,Z],[w/2,.02,Z],.018)
   bar(frame,pale,[X,-.128,-h/2],[X,-.128,h/2],.016)
   bar(frame,gold,[-w/2,-.122,Z],[w/2,-.122,Z],.029)
   for(let j of [-1,1]){
    const X=sign*(w/2-.10),Z=j*(h/2-.10)
    disk(frame,gold,X,.026,Z,.045,.055,28)
    disk(frame,dark,X,.056,Z,.019,.009,6)
   }
   const ex=x+sign*(w*.405),ez=z-.26*h*Math.cos(tilt),ey=y+.26*h*Math.sin(tilt)-.102
   bar(mounts,gold,[ex,.052,ez],[ex,ey,ez],big?.061:.039)
   disk(mounts,dark,ex,.059,ez,big?.208:.108,.112)
   disk(mounts,pale,ex,.120,ez,big?.17:.078,.021)
   disk(mounts,gold,ex,ey-.078,ez,big?.123:.065,.097)
  }
  bar(mounts,dark,[x-w*.46,.076,z+.36*h],[x+w*.46,.076,z+.36*h],.057)
  for(const s of [-1,1])bar(mounts,gold,[x+s*.40*w,.06,z+.36*h],[x+s*.40*w,y-.39*h*Math.sin(tilt)-.076,z+.39*h*Math.cos(tilt)],.053)
 }
 for(const x of [.955,5.54]){
  bar(mounts,pale,[x,.068,.178],[x,.068,2.003],.038)
  for(const z of [.24,1.98])disk(mounts,dark,x,.059,z,.087,.11)
 }
 const coin=group(mounts,'证据索引章',3.548,.080,2.681)
 const silver=mat('brushed silver',0xdac9a2,.82,.305)
 disk(coin,silver,0,.044,0,.287,.087,96);ring(coin,pale,0,.09,0,.255,.012)
 for(let i=0;i<64;i++){const a=i*Math.PI/32,x=.285*Math.cos(a),z=.285*Math.sin(a);disk(coin,silver,x,.044,z,.006,.072,5)}
 const ct=painted(256,256),c=ct.ctx
 c.fillStyle='#352c1f';c.fillRect(0,0,256,256);type(c,'100',22,163,110,'#f7cd89',700,font)
 const stamp=K.mesh(coin,new T.CircleGeometry(.233,84),new T.MeshBasicMaterial({name:'刻字',map:ct.map,toneMapped:false}),0,.094,0)
 stamp.rotation.x=-Math.PI/2;stamp.userData.unique=true
 for(const g of [...mounts.children]){
  if(!g.isGroup)continue
  g.updateMatrix()
  for(const o of [...g.children]){
   o.applyMatrix4(g.matrix);mounts.add(o)
  }
  mounts.remove(g)
 }
 bake(mounts)
 let previous=''
 function repaint(v,index){
  const key=JSON.stringify([index,v.rows,v.hash,v.safe,v.phase,v.sources.length])
  if(previous===key)return
  previous=key
  paintLabel(contexts.label,v,index)
  paintDiff(contexts.plus,v,true);paintDiff(contexts.minus,v,false)
  const users=v.sources.filter(s=>s.id.startsWith('U'))
  custom.visible=users.length>0
  if(custom.visible){
   const c=contexts.custom;fill(c,'#19343b')
   users.forEach((s,i)=>{type(c,s.id+'  '+s.locator,42,88+i*102,58,'#f7cd89',600,sans,1675)})
  }
  for(const k of ['label','minus','plus','custom'])maps[k].needsUpdate=true
 }
 const anchor=(idx,v)=>surface('label',.087,rowY(idx,v.rows.length),.046)
 return {maps,targets,anchor,repaint,indexAt}
}
