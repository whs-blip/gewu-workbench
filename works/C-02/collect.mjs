import {resolve} from 'node:path'
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {root,sha,raw,files,png} from './checks.mjs'
import {numerical,checkBrowser} from './unit.mjs'
const src=resolve(process.argv[2]||'fu-results')
const read=f=>JSON.parse(readFileSync(resolve(src,f)))
const out=(f,t)=>writeFileSync(resolve(root,f),typeof t==='string'?t:JSON.stringify(t,null,2)+'\n')
const browser=read('browser.json'), lifecycle=Object.fromEntries(['gl','gpu','tsl'].map(k=>[k,read('life-'+k+'.json')]))
const probes={...numerical(),...checkBrowser(browser,lifecycle)}
const shots=read('shots.json').map(q=>{
 let file='evidence/'+q.mode+'.png'
 if(!['game','dissolve','xray'].includes(q.mode))throw Error()
 let p=resolve(src,q.mode+'.png')
 copyFileSync(p,resolve(root,file));let data=raw(file)
 return {...q,file,dimensions:png(data),sha256:sha(data)}
})
const environment={browser:browser.browser,renderer:browser.args.includes('--use-angle=swiftshader')?'Chromium headless · SwiftShader':'Chromium headless',node:process.version,platform:process.platform+' '+process.arch,three:'r182',blender:'5.0.1',stepHz:120}
let metrics=[]
function measure(id,key,unit,origin,formulaOrSource,precision,samplingWindow,tolerance=0){
 let value=key.split('/').reduce((a,k)=>a[k],probes)
 metrics.push({caseId:'C-02',revision:'R1',metricId:'C02_'+id,value,unit,origin,inputs:{source:'EVIDENCE.json#/probes/'+key},formulaOrSource,precision,samplingWindow,tolerance,environment,status:'pending-review',evidencePath:'works/C-02/EVIDENCE.json',reviewedBy:null,reason:null})}
const cycle='曲柄一周，解析极值与 3601 个位置互校',wing='312 × 184 栅格，每格 0.25 mm'
measure('P1_RATIO','P1/ratio','1','derived','112 / 132',6,'装配基准姿态')
measure('P1_ERROR','P1/errorPercent','%','derived','abs((112/132)/(29.3/34.5)−1) × 100',5,'馆藏长高比对读',.5)
measure('P2_MOBILITY','P2/F','DOF','derived','3 × (6−1) − 2 × 7',0,cycle)
measure('P2_MARGIN','P2/margin','mm','derived','36 + 42 − 14 − 45',1,cycle)
measure('P2_GAMMA','P2/gamma','°','derived','以 31 mm 与 59 mm 为对边，取连杆与摇杆夹角的最小锐角',4,cycle,.02)
measure('P2_SWEEP','P2/sweep','°','derived','机架与摇杆夹角在对边为 56 mm 与 28 mm 处之差',4,cycle,.01)
measure('P2_NOD','P2/nod','°','derived','副杆长度 20、20，摇杆上取 7.83 mm 偏心，圆交点求两极角差',3,cycle,.01)
measure('P3_MIN','P3/intact/min','mm','simulated','欧氏距离变换提取对向最近边界，扣一格像素中心偏移',3,wing,.25)
measure('P3_TORN','P3/torn/islands','块','simulated','四邻域广搜，擦除半径 3 mm 后的次级分量数',0,wing)
measure('P3_REPAIR','P3/fixed/count','块','simulated','按母板恢复后重跑四邻域广搜',0,wing)
measure('P4_SPILL','P4/spills','项','measured','可见面板边界、横向溢出与切签检测',0,browser.layout.length+' 个布局状态')
measure('P5_SEEK','P5live/resumeError','tick','measured','在浏览器回到 89 步，重新求到 491 步，比较完整动力状态',0,'491 → 89 → 491')
measure('P5_AUDIO','P5live/oldAudio','次','measured','重算前后 AudioBufferSource 节点启动增量',0,'两次定位')
measure('P6_RETAIN','P6/retained','个','measured','逐轮核对渲染器和应用计数、声源及音频上下文',0,'三条路径各十轮')
measure('P6_NET','P6/external','次','measured','浏览器请求事件中非本机 HTTP 与 HTTPS 请求数',0,'深链接、换页、重挂')
let assetList=files('assets/').filter(f=>!f.endsWith('asset-manifest.json'))
out('assets/asset-manifest.json',{version:1,caseId:'C-02',units:'mm',dimensions:[132,58,112],axes:'X 长 Y 高 Z 宽',mesh:'lingfu.glb',exchange:{files:['walnut.glb','bronze.glb'],units:'m',dimensions:[.132,.058,.112],embedded:true,variant:'relief'},reference:{source:'original.png',size:[600,450],projectedOrigin:[296,390],pxPerMM:2.791,yaw:.3047,pitch:.188,sourceViews:1},compression:'KHR_draco_mesh_compression',ao:'FU01 + uint32le count + N × (int16le xyz in 0.01 mm, uint8 occlusion)',files:assetList.map(f=>({path:f.slice(7),bytes:raw(f).length,sha256:sha(raw(f))}))})
const digest=Object.fromEntries(files().filter(f=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(f)).map(f=>[f,sha(raw(f))]))
out('EVIDENCE.json',{caseId:'C-02',revision:'R1',environment,probes,metrics,shots,browser,lifecycle,limits:['依单张侧照重建，背面、器壁厚度、足缘遮挡处和纹样细节属推定。','软件后端验证，不代表独立显卡的帧率或驱动表现。','几何、纹理和声源是受跟踪计数，不是进程堆快照。','依馆藏侧照及尺寸设计，未做实体试制、传动负载试验、照度测量或儿童产品认证。','栅格最窄处是对向边界的数值估计。板面外缘名义半径与板厚倒角分开记录。'],files:digest})
out('EVIDENCE.sha256',sha(raw('EVIDENCE.json'))+'  EVIDENCE.json\n')
