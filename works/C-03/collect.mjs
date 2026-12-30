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
 if(!['game','dissolve','xray','world'].includes(q.mode))throw Error()
 let p=resolve(src,q.mode+'.png')
 copyFileSync(p,resolve(root,file));let data=raw(file)
 return {...q,file,dimensions:png(data),sha256:sha(data)}
})
const environment={browser:browser.browser,renderer:browser.args.includes('--use-angle=swiftshader')?'Chromium headless · SwiftShader':'Chromium headless',node:process.version,platform:process.platform+' '+process.arch,three:'r182',blender:'5.0.1',stepHz:120,firmwareTarget:'esp32:esp32:esp32c3',core:probes.P2.core,hostParity:JSON.parse(raw('firmware/parity.json')).compiler}
let metrics=[]
function measure(id,key,unit,origin,formulaOrSource,precision,samplingWindow,tolerance=0){
 let value=key.split('/').reduce((a,k)=>a[k],probes)
 metrics.push({caseId:'C-03',revision:'R1',metricId:'C03_'+id,value,unit,origin,inputs:{source:'EVIDENCE.json#/probes/'+key},formulaOrSource,precision,samplingWindow,tolerance,environment,status:'pending-review',evidencePath:'works/C-03/EVIDENCE.json',reviewedBy:null,reason:null})}
const cycle='50 cm 含 ±2.5 cm 模拟扰动，每秒 30 次，共 10 秒',span='十个 5.6 秒基周期，共 45 对'
measure('P1_SINGLE','P1/single','次','simulated','按 50 cm 逐样本判断，计相邻布尔量翻转数',0,cycle)
measure('P1_DUAL','P1/dual','次','simulated','45 cm 连续 36 步进入，60 cm 连续 300 步退出',0,cycle)
measure('P1_PEAK','P1/singlePeak','dB(A)','simulated','n 为近一秒翻转数，取 36+10log10(1+0.92n+100max(0,n−1)) 的最大值。无声压标定',2,cycle)
measure('P1_CALM','P1/dualPeak','dB(A)','simulated','同一演示声级函数，取双界线峰值',2,cycle)
measure('P2_STRAP','P2/occupiedBoot','脚','derived','取分配引脚集合与启动脚集合的交集大小',0,'4 处功能分配')
measure('P2_LED','P2/ledPwmHz','Hz','derived','固件 LED_HZ 与网页配置一致，名义设定频率',0,'编译源文件')
for(let [j,k] of ['withCap','withoutCap'].entries())measure('P2_'+(j?'DROP':'BUFFER'),'P2/'+k+'/v5','V','simulated','5−IR(1−exp(−t/RC))。I=0.78 A，R=2.2 Ω，C='+(j?22:492)+' μF',4,'起动后 300 μs')
measure('P2_COMPARE','P2/discreteMismatch','步','measured','主机编译的固件与 JavaScript 同步运行，比较状态、振动数、驱动开关与重启数',0,'6400 步')
measure('P3_GUARD','P3/protection','s','simulated','从进入自护到归位，步数差除以 120',2,'第 2177 至 3617 步')
measure('P3_QUASI','P3/quasi/maxCorrelation','1','derived','三个频率叠加，逐周期两两计算去均值皮尔逊相关系数，取最大值',8,span)
measure('P3_PERLIN','P3/perlin/maxCorrelation','1','derived','一维梯度噪声调制，逐周期两两计算去均值皮尔逊相关系数，取最大值',8,span)
measure('P4_BEATS','P4/quietBeats','次','simulated','统计正午和静夜段 A6 指令数，未采集硬件振幅',0,'四段各 850 步')
measure('P4_SPILL','P4/spills','项','measured','可见面板边界、横向溢出与切签检测',0,browser.layout.length+' 个布局状态')
measure('P5_SEEK','P5live/resumeError','tick','measured','在浏览器回到 89 步，重新求到 491 步，比较完整动力状态',0,'491 → 89 → 491')
measure('P5_AUDIO','P5live/oldAudio','次','measured','重算前后 AudioBufferSource 节点启动增量',0,'两次定位')
measure('P6_RETAIN','P6/retained','个','measured','逐轮核对渲染器和应用计数、声源及音频上下文',0,'三条路径各十轮')
measure('P6_NET','P6/external','次','measured','浏览器请求事件中非本机 HTTP 与 HTTPS 请求数',0,'深链接、换页、重挂')
let assetList=files('assets/').filter(f=>!f.endsWith('asset-manifest.json'))
out('assets/asset-manifest.json',{version:1,caseId:'C-03',units:'mm',dimensions:[132,58,112],axes:'X 长 Y 高 Z 宽',mesh:'houxi.glb',extentScope:'灵凫本体，长宽高。另附原理台分组，分离存放。',reference:{source:'中銅001540N000000000 · C-02 曲木拟形',chestWindowMM:6},bake:'24 方向 BVH 顶点遮蔽与一次漫反射，按参考窗的可见性和受光表面的反照率烘焙。直射光与环境反射在浏览器内求解。',compression:'KHR_draco_mesh_compression',ao:'FU01 + uint32le count + N × (int16le xyz in 0.01 mm, uint8 ambient + diffuse bounce)',files:assetList.map(f=>({path:f.slice(7),bytes:raw(f).length,sha256:sha(raw(f))}))})
const digest=Object.fromEntries(files().filter(f=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(f)).map(f=>[f,sha(raw(f))]))
out('EVIDENCE.json',{caseId:'C-03',revision:'R1',environment,probes,metrics,shots,browser,lifecycle,limits:['读数噪波、声级、供电跌落和微振为教学仿真，不作实测或合规承诺。','固件在 Arduino ESP32-C3 目标编译，用主机编译版本对拍状态逻辑。未在 Wokwi 云端运行，未接实物。','书斋沿用原器侧面拟形，背面和电子结构属设计演绎。实验台按毫米构造，非生产布线图。','浏览器使用软件后端。归零指受追踪的对象与渲染资源计数，未覆盖进程堆和独立显卡驱动。','相关性结论仅覆盖所测十个周期。'],files:digest})
out('EVIDENCE.sha256',sha(raw('EVIDENCE.json'))+'  EVIDENCE.json\n')
