// Inside the teaching namespace, sharing the live 120 Hz player and runtime.
function frameView(x,y,w,h,opts){
 let rec
 panel(c,x,y,w,h,()=>{rec=previewTrial({...opts,w,h})})
 return rec
}
function four(){
 head(c,'从起步到再来一碗','第五章　054–055','同一机位跟拍　·　看肩、腕和汤面')
 for(let i=0;i<4;i++){
  let x=58+i*375
  const {state:d}=frameView(x,192,356,442,{n:1,z:1.09,pan:111,series:series[i],hold:i===2?13:0})
  const color=i===2?red:jade
  brush(c,['起步','急停','洒汤','重试'][i],x+178,695,47,color)
  text(c,['脚先走，汤往后涌','手猛收，汤往前扑','错过了接碗的时机','一键回到出菜口'][i],x+178,759,22,ink,'center')
  line(c,[[x+32,794],[x+324,794]],'#b68855')
  text(c,num(speed(d),2)+' m/s     ·     '+num(d.angle)+'°',x+178,830,24,color,'center','Georgia',600)
 }
}
function touchPanel(){
 head(c,'手指挡住了什么？','第八章　086–087','同一落指点　·　同一跟随算法　·　触屏脚本仿真')
 for(let i=0;i<2;i++){
  const x=62+i*760,d=i?offset:0
  panel(c,x,186,716,514,()=>{
    const {state:r,z,fx,fy}=previewTrial({n:1,touch:d,w:716,h:514,z:1.40,pan:51,hold:i?0:27})
    touchCircle(c,fx,fy,z*PX*.835,d,z*PX)
    rect(c,14,14,127,43,4,d?jade:red)
    text(c,r.state==='done'?'稳稳送达':'撞桌洒汤',78,36,22,paper,'center')
  })
  brush(c,i?'改后 · 目标上移':'改前 · 直接追指',x+358,756,41,i?jade:red)
  text(c,i?'目标上移 1.35 米，手指让开视线，停在上菜圈。':'手指压着身位，跟到指尖时已经撞上桌边。',x+358,820,22,ink,'center')
 }
}
function xray(){
 head(c,'手腕先接，汤面后稳','第七章　074–075','窄道 · 踉跄救回　／　120 Hz 逐步回放')
 let {state:res}=frameView(58,190,900,640,{n:2,z:1.87,pan:112,series:[[185,0,1],[20,0,-1],[2,0,1],[13,0,0]],hit:true})
 const cues=['warn','edge','save'].map(k=>res.events.find(e=>e.k===k))
 brush(c,'这一瞬',1021,223,42,ink,'left')
 text(c,'汤面  '+num(res.angle,2)+'°',1522,224,27,red,'right')
 statesStrip(c,res,1011,306,516)
 line(c,[[1018,407],[1522,407]],'#ab8257')
 text(c,'汤面倾角　／　最近 1.38 秒',1021,448,22)
 graph(c,res,1023,483,498,146)
 for(let i=0;i<3;i++){
  let color=[red,ink,jade][i]
  oval(c,1041,683+i*57,6,6,color)
  text(c,['预警音起点','汤面越界','反向接回'][i],1067,683+i*57,23,color)
  text(c,Math.round(cues[i].t*DT*1000)+' ms',1507,683+i*57,24,color,'right','Georgia',600)
 }
}
function inset(h){
 sheet(c,0,0,411,485)
 brush(c,'看这一碗',33,50,35,ink,'left')
 button(c,h,236,29,142,44,cfg.gray?'回实景':'换纸块','gray','jade',20)
 text(c,'汤面  '+num(p.angle,2)+'°',33,101,22)
 text(c,'120 Hz',375,101,19,red,'right')
 graph(c,p,33,127,344,85)
 const e=p.events.findLast(v=>v.k==='warn')
 text(c,'预警音起点　'+(e?Math.round(e.t*DT*1000)+' ms':'尚未触发'),33,237,18)
 statesStrip(c,p,31,297,350)
 text(c,p.shift?'错位 · 判定框右移 20 厘米':'已对齐 · 青框是托盘占地',33,380,20,p.shift?red:jade)
 button(c,h,33,407,177,44,p.shift?'修复判定框':'试一次错位','shift',p.shift?'red':'plain',18)
 button(c,h,222,407,155,44,frozenX?'继续走':'定格细看','hold',frozenX?'jade':'plain',18)
}
function page(key,h){
 if(key==='levels')maps(c,h,cfg)
 else if(key==='book')book(c,h,cfg)
 else if(key==='compare'){touchPanel();button(c,h,1355,119,186,47,'回手记','back','dark')}
 else if(key==='touch-compare')touchPanel()
 else if(key==='levels-topdown')levels(c)
 else if(key==='four-states')four()
 else if(key==='xray-hitbox')xray()
}
return {inset,page,follow,touch:(...args)=>touchCircle(c,...args)}
