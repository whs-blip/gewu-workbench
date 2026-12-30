import {resolve} from 'node:path'
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {root,sha,raw,files,png} from './checks.mjs'
import {numerical,checkBrowser} from './unit.mjs'
const src=resolve(process.argv[2]||'fu-results')
const read=f=>JSON.parse(readFileSync(resolve(src,f)))
const out=(f,t)=>writeFileSync(resolve(root,f),typeof t==='string'?t:JSON.stringify(t,null,2)+'\n')
const browser=read('browser.json'), lifecycle=Object.fromEntries(['gl','gpu','tsl'].map(k=>[k,read('life-'+k+'.json')]))
const island=read('island.json')
const probes={...numerical(),...checkBrowser(browser,lifecycle,island)}
const shots=read('shots.json').map(q=>{
 let file='evidence/'+q.mode+'.png'
 if(!['game','dissolve','xray','world'].includes(q.mode))throw Error()
 let p=resolve(src,q.mode+'.png')
 copyFileSync(p,resolve(root,file));let data=raw(file)
 return {...q,file,dimensions:png(data),sha256:sha(data)}
})
const environment={browser:browser.browser,renderer:browser.args.includes('--use-angle=swiftshader')?'Chromium headless · SwiftShader':'Chromium headless',node:process.version,platform:process.platform+' '+process.arch,three:'r182',blender:'5.0.1',stepHz:120}
let metrics=[]
function measure(id,key,unit,origin,formulaOrSource,precision,samplingWindow,tolerance=0){
 let value=key.split('/').reduce((a,k)=>a[k],probes)
 metrics.push({caseId:'X-01',revision:'R1',metricId:'X01_'+id,value,unit,origin,inputs:{source:'EVIDENCE.json#/probes/'+key},formulaOrSource,precision,samplingWindow,tolerance,environment,status:'pending-review',evidencePath:'works/X-01/EVIDENCE.json',reviewedBy:null,reason:null})}
const test='两次旋钮调整、收火、点火和 240 步推进',obs='独立冷浏览器，960 × 540，软件后端'
measure('P1_LAG','P1/maxLag','tick','simulated','取发布步与三处接收步之差的最大值',0,test)
measure('P1_BASE','P1/baseZeta','1','derived','统一调和基准',2,test)
for(let i=0;i<3;i++)measure('P1_Z'+(i+1),'P1/zeta/'+i,'1','derived',i?'基准加 0.10':'基准减 0.06',2,test)
measure('P1_WING','P1/wing','°','derived','两极位对应的摇杆夹角之差，余弦定理求解',2,'14、42、36、45 mm 连杆',.02)
measure('P1_GAMMA','P1/gamma','°','derived','传动角取两杆与最短对边的余弦反函数',2,'曲柄与机架同向',.02)
measure('P2_CONTRAST','P2/dayContrast','比','derived','按 sRGB 线性化和相对亮度加 0.05 的比值，校对页面计算色',3,'2000 与 6500 lx 设定')
measure('P2_CAPTIONS','P2/at75','开关','simulated','嘈杂或主动字幕开关满足其一',0,'75 dB(A) 输入')
measure('P3_HOME','P3/idleSec','s','simulated','从最后输入到所有输出重设的步数 / 120',2,'7200 步')
measure('P3_WALL','P5live/sandMs','ms','measured','performance.now 读取开始与截止回调间隔，独立于回放倍速',2,'1.0 倍墙钟，观测内容为空',1000)
measure('P4_HEIGHT','P4/eye','m','derived','第一人称相机矩阵中的眼高设置，和浏览器位置复核',2,'长卷前')
measure('P4_DISTANCE','P4/dist','m','derived','观展点与幕面的 Z 坐标之差',2,'长卷前')
measure('P4_ANGLE','P4/angle','°','derived','两倍反正切，半幕宽除以视距',2,'长卷前')
measure('P4_UP','P4/up','°','derived','幕顶与眼高之差除以视距，再取反正切',2,'长卷前')
measure('P4_FOV','P5live/hFOV','°','measured','由浏览器读回的相机垂直视场和宽高比换算',2,'长卷前，默认倍率')
measure('P4_SPILL','P5live/spills','项','measured','DOM 控件相对窗口或折页边界的溢出项数',0,'20 个状态，折页允许纵向滚动')
measure('P5_SEEK','P5live/resumeError','tick','measured','比较浏览器完整状态，计步差绝对值',0,'491 → 89 → 491')
measure('P5_AUDIO','P5live/oldAudio','次','measured','静默定位前后一次性音源计数增量',0,'两次定位')
measure('P6_ENTRY','P6/welcomeMs','ms','measured','入口首图解码、按钮可用并经过两次浏览器动画帧回调',2,obs)
measure('P6_SUBMIT','P6/submissionMs','ms','measured','首次调用三维渲染返回时间，非完成栅格化',2,obs)
measure('P6_PIXELS','P6/readbackMs','ms','measured','阻塞至 WebGL 完成并回读中心像素',2,obs)
measure('P6_RETAIN','P6/retained','个','measured','逐轮比对跟踪表及渲染器，取几何与纹理残留和的最大值',0,'三条渲染路径各 10 轮')
measure('P6_NET','P6/external','次','measured','统计页面发起的非本机 HTTP(S) 请求',0,'漫游、折页、拖回与重挂')
measure('P6_GONE','P6/lateRequests','次','measured','Playwright 把浏览器设为离线后计数全部 HTTP(S) 请求',0,'断网点灯、开声、归位与留影')
let assetList=files('assets/').filter(f=>!f.endsWith('asset-manifest.json'))
out('assets/asset-manifest.json',{version:1,caseId:'X-01',mesh:'gewumuseum.glb',units:'工作坐标 mm。鸟长 132，馆体为 1:100 模型，沿 X 加 165。运行时分组还原至米。',dimensions:[132,58,112],axes:'X 长 Y 高 Z 宽',hall:[16,16],reference:{source:'中銅001540N000000000',object:'1935',photo:'637193',extentCm:[34.5,15,29.3]},compression:'KHR_draco_mesh_compression',bake:'24 directions BVH, one diffuse bounce, 177192 vertices, 104900 bounce hits',ao:'FU01 + uint32le count + N × (int16le xyz in .01 exchange unit, uint8 ambient + diffuse bounce)',files:assetList.map(f=>({path:f.slice(7),bytes:raw('assets/'+f.slice(7)).length,sha256:sha(raw(f))}))})
const digest=Object.fromEntries(files().filter(f=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(f)).map(f=>[f,sha(raw(f))]))
out('EVIDENCE.json',{caseId:'X-01',revision:'R1',environment,probes,metrics,shots,browser,lifecycle,island,limits:['馆藏侧照与登记尺寸是参照，木制结构、背面、游戏水殿和场馆均为演绎。','4.60 m 是幕前地贴的净视距，门廊迎宾点距幕面 8.73 m。','照度、声压、灯驱和木偶为仿真。图上同源面积按数据值绘制。无真实观众记录。','冷启动分别列入口可操作、三维提交和读回像素。完整软件光栅化读回超过三秒。','资源检查限于可追踪对象和渲染器计数，未测整机堆、独立显卡和长期开馆运行。','落款为字节完整性校验，未做身份鉴别或合规认证。'],files:digest})
out('EVIDENCE.sha256',sha(raw('EVIDENCE.json'))+'  EVIDENCE.json\n')
