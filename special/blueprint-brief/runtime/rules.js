/* 格物工坊 C2-01 · 共用的教学判定与立项数据 */
;(function(scope){
'use strict'
const tracks=[
 {name:'一拉就开席 R2',tag:'无电纸艺',cost:32,code:'01',verb:'一拉，围坐',action:'孩子拉出折页，圆桌与家人同时立起。',tech:'纸铰链 · 抽拉连杆 · 立体折页',sense:'手的拉力',answer:'围拢成席',memory:'无需记忆',power:'无电',parts:[['纸张与印刷',14],['连杆与铰链',8],['装帧与辅料',10]]},
 {name:'灵凫·翼下藏光',tag:'单传感微动',cost:105,code:'02',verb:'轻触，点首',action:'只在触碰时点一次头，翼下亮起微光。',tech:'曲木四连杆 · 自绘沉金羽脉 PCB',sense:'单点触发',answer:'点首一次',memory:'当下触发',power:'有线供电',parts:[['曲木壳与四连杆',36],['沉金羽脉电路板',29],['传感与驱动',26],['灯光与配件',14]]},
 {name:'檐兽',tag:'端侧 AI',cost:168,code:'03',verb:'轻抚，低首',action:'压住翻起的书页，轻抚后眯眼、低首。',tech:'ESP32-S3 · 双圆屏 · 可换打印壳',sense:'触摸与环境光',answer:'眼神与低首',memory:'多态本地记忆',power:'充电供电',parts:[['ESP32-S3 主控',32],['双圆眼屏',48],['微舵机',14],['锂电与保护板',22],['配重及防滑垫',12],['打印外壳',24],['感知与连接件',16]]}
]
const scenes=[
 ['深夜独居书桌伴读','为深夜伏案的年轻人，把古建檐角守夜脊兽转译成一只可压书页、抚摸有神态、可换 3D 打印壳的开源离线桌面伴侣。',82,'安静守候','记住阅读时长与触碰偏好，轻抚才回应。'],
 ['家宴团圆共读','让孩子和家人一起拉开纸页，在围拢的圆桌旁读懂“团圆”。',12,'围桌成席','抽拉已经完成仪式，屏幕和充电会打断共读。'],
 ['茶席候水静伴','把等水的片刻留给交谈，只用一次点首和翼下微光回应轻触。',43,'候水点首','一个明确触发即可，茶席无需记录对话。'],
 ['旅途随身减压','把掌心轻抚变成随身的放松动作，在旅途里给指尖一次无声回应。',54,'随手轻抚','一次触摸对应一次轻动，优先考虑便携与安静。']
]
const sensors=['抚摸','趋近','环境光','声响包络','倾角','磁吸'],outputs=['双圆屏眼神','轻摆耳','呼吸微光','木腔轻声','静默']
const boundary=[
 ['位置与形制','故宫所述走兽位于垂脊、戗脊下端。','转为掌心尺度，伏底压纸。'],
 ['装饰与联想','走兽具有建筑装饰及等级标志的意义。','“守夜”是陪伴叙事，非史料原义。'],
 ['三条骨线','依据蹲踞兽形作观察性线描，未作实物测绘。','提取昂首、双耳与伏底，简化为可换切面壳。'],
 ['动作与记忆','没有古代互动功能的史料依据。','抚摸、眯眼、点首及端侧记忆为当代设想。']
]
const blind=[{id:'box',skin:'青铜云纹',motion:'循环大声报时',keeps:false},{id:'beast',skin:'琉璃装饰',motion:'伏脊压纸，轻抚眯眼低首',keeps:true}]
const sum=t=>t.parts.reduce((v,x)=>v+x[1],0)
function route(value){if(!Number.isFinite(value)||value<0||value>100)throw RangeError('记忆需求应在 0 至 100');return value<30?0:value<70?1:2}
function decide(scene,value,force=false){
 let rec=route(value),r=force?2:rec
 let waste=scene===1&&r===2
 return {route:r,recommendation:rec,overpower:waste,warning:waste?'过度通电 · 成本约为 5 倍（¥32 → ¥168），充电会打断亲子共读。':force&&rec!==2?'过度通电 · 当前记忆需求尚不足以支持 AI。':''}
}
function overload(selected){return new Set(selected.filter(v=>Number.isInteger(v)&&v>=0&&v<=3)).size>=4}
function toggle(list,index){
 if(index===4)return [4]
 let copy=list.filter(v=>v!==4)
 if(copy.includes(index))copy=copy.filter(v=>v!==index);else copy.push(index)
 return copy.length?copy:[4]
}
function fresh(scene=0){
 const memory=scenes[scene][2],r=route(memory)
 return {scene,memory,force:false,price:[49,129,199][r],power:scene===3?2:r,cloud:false,sensor:0,out:r===0?[4]:r===1?[1]:[0,1],morph:100}
}
const power=['无电','有线供电','充电供电']
function assess(s){
 let d=decide(s.scene,s.memory,s.force),r=d.route,track=tracks[r],risk=[]
 let needs=!d.warning&&r===route(scenes[s.scene][2])&&!overload(s.out)
 if(d.warning)risk.push(d.warning)
 else if(!needs&&!overload(s.out))risk.push('动作路线偏离场景初始需求，请说明取舍。')
 if(overload(s.out))risk.push('喧哗过载 · 同时响应的输出达到 4 项。')
 let match=r===0?s.power===0:s.power!==0
 if(!match)risk.push(r===0?'无电方案应去掉电源。':'电子器件缺少供电。')
 if(s.cloud)risk.push('强制云端录音违反离线隐私底线。')
 let business=s.price>=sum(track)
 if(!business)risk.push('目标单价未覆盖单套材料费。')
 const tech=match&&!s.cloud
 // Pick a location inside exactly those circles that passed. Vary within that zone.
 const zones=[[62,62],[421,250],[79,250],[250,326],[245,35],[336,173],[164,173],[250,211]]
 const [cx,cy]=zones[4*needs+2*tech+Number(business)]
 return {needs,tech,business,pass:risk.length===0,delta:s.price-sum(track),risk,
 x:cx+Math.max(-9,Math.min(9,(s.price-track.cost)*.065)),
 y:cy+(s.power-1)*4+(s.cloud?4:0)}
}
function validState(s){
 return s&&Number.isInteger(s.scene)&&!!scenes[s.scene]&&Number.isInteger(s.price)&&s.price>=35&&s.price<=299&&Number.isInteger(s.power)&&!!power[s.power]&&['memory','morph'].every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=100)&&['cloud','force'].every(k=>typeof s[k]==='boolean')&&Number.isInteger(s.sensor)&&!!sensors[s.sensor]&&Array.isArray(s.out)&&s.out.length>0&&s.out.length===new Set(s.out).size&&s.out.every(i=>Number.isInteger(i)&&!!outputs[i])&&(!s.out.includes(4)||s.out.length===1)
}
function brief(s){
 if(!validState(s))throw Error('输入超出教学量程')
 let d=decide(s.scene,s.memory,s.force),t=tracks[d.route]
 return {schema:'gewu.c201.brief/1',title:'格物工坊 · 檐兽蓝图立项单',scenario:scenes[s.scene][0],need:scenes[s.scene][1],route:t.tag,work:t.name,memory:s.memory,recommended:tracks[d.recommendation].tag,
 interaction:{input:d.route?sensors[s.sensor]:'手的拉力',output:d.route?s.out.map(i=>outputs[i]):['抽拉围合'],core:['纸连杆','单传感控制','ESP32-S3'][d.route]},
 targetCNY:s.price,materialCNY:sum(t),bom:t.parts.map(x=>[...x]),power:power[s.power],privacy:s.cloud?'强制云端录音（风险模拟，未启用）':'端侧离线',audit:assess(s),formPercent:s.morph,boundary:boundary.map(x=>[...x]),concept:{name:'檐兽',mm:[76,64,52],massG:215,uploadSeconds:0},settings:{...s,out:[...s.out]},notice:'AI 辅助生成 · 课堂概念推演，非实测或采购报价。'}
}
function valid(b){try{return b.schema==='gewu.c201.brief/1'&&JSON.stringify(brief(b.settings))===JSON.stringify(b)}catch{return false}}
const api={tracks,scenes,sensors,outputs,boundary,blind,sum,route,decide,toggle,overload,power,fresh,assess,brief,valid,validState}
if(typeof module!=='undefined')module.exports=api;else scope.R=api
})(globalThis)
