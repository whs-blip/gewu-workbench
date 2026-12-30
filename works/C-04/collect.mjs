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
const environment={browser:browser.browser,renderer:browser.args.includes('--use-angle=swiftshader')?'Chromium headless · SwiftShader':'Chromium headless',node:process.version,platform:process.platform+' '+process.arch,three:'r182',blender:'5.0.1',stepHz:120}
let metrics=[]
function measure(id,key,unit,origin,formulaOrSource,precision,samplingWindow,tolerance=0){
 let value=key.split('/').reduce((a,k)=>a[k],probes)
 metrics.push({caseId:'C-04',revision:'R1',metricId:'C04_'+id,value,unit,origin,inputs:{source:'EVIDENCE.json#/probes/'+key},formulaOrSource,precision,samplingWindow,tolerance,environment,status:'pending-review',evidencePath:'works/C-04/EVIDENCE.json',reviewedBy:null,reason:null})}
const base='42 g 钢饼，机芯原位',run='3601 个位置，间隔 0.1°',flat='默认 3.00 mm 板厚，0.15 mm 切缝'
measure('P1_M','P1/mass','g','derived','逐层面积×厚度×密度，加器件及钢饼',2,base,.01)
measure('P1_Z','P1/z','mm','derived','各层质量与高度乘积之和除以总质量',2,base,.01)
measure('P1_FIXED','P1/zeroFixed','mm','derived','仅移除钢饼，质量矩除以剩余质量',2,'0 g，机芯原位',.01)
measure('P1_HIGH','P1/zeroRaised','mm','derived','同时把 79.8 g 机芯抬高 45.52 mm，重算质量矩',2,'0 g，高置反例',.01)
measure('P1_ARC','P1/arc','°','derived','asin(34.66/52)，圆弧接触的终点',2,base,.01)
measure('P1_MIN','P1/best','mm','simulated','解连杆圆交点，求轴心到矩形内壁距离减去包络半径 2.4 mm 的最小值',2,run,.01)
measure('P1_RETURN','P1/residual','°','simulated','±25° 静止松手，取两次绝对残角最大值',3,'各 720 步，含静止阈值',.5)
measure('P2_GRIP','P2/force','N','simulated','四触点摩擦模型，4μ(3EI/L³) max(0,(0.15−间隙)/2)，未做拉力计试验',2,flat)
measure('P2_R','P2/min','mm','derived','取单节铰转角与纤维应变两种半径约束的上界',2,'27 道，节距 2.8 mm')
measure('P2_STRAIN','P2/strain','%','simulated','100×1.5×2.8/(34×7.14)，等效弯曲长度取 7.14 mm',2,'柱面半径 34 mm')
measure('P3_CUT','P3/closed','条','derived','解析 SVG 两层切线并确认闭合',0,flat)
measure('P3_SLOT','P3/mortise','mm','derived','五处卯槽首段长度加上两段转角半径，由独立路径包围盒复核',3,flat)
measure('P3_RADIUS','P3/minRadius','mm','derived','外凸弧半径最小值减去半切缝',3,flat)
measure('P4_DIY','P4/diy','元','derived','逐项以分求和后除以 100',1,'课堂单套 8 项预算')
measure('P4_COST','P4/batch','元','derived','批采、机时、损耗、人工、安规及包装检验合计',1,'百套的单位预算')
measure('P4_GATES','P4/gates','项','derived','检查设计条件并分别注入不满足条件的反例',0,'四项规则')
measure('P5_SPILL','P5live/spills','项','measured','检查视口内的工具栏、折页、横向越界与切签',0,browser.layout.length+' 个布局状态')
measure('P5_SEEK','P5live/resumeError','tick','measured','在浏览器回到 89 步，重新求到 491 步，比较完整动力状态',0,'491 → 89 → 491')
measure('P5_AUDIO','P5live/oldAudio','次','measured','重算前后 AudioBufferSource 节点启动增量',0,'两次定位')
measure('P6_RETAIN','P6/retained','个','measured','逐轮核对渲染器和应用计数、声源及音频上下文',0,'三条路径各十轮')
measure('P6_NET','P6/external','次','measured','浏览器请求事件中非本机 HTTP 与 HTTPS 请求数',0,'深链接、换页、重挂')
let assetList=files('assets/').filter(f=>!f.endsWith('asset-manifest.json'))
out('assets/asset-manifest.json',{version:1,caseId:'C-04',units:'mm',dimensions:[132,58,112],axes:'X 长 Y 高 Z 宽',mesh:'shisun.glb',extentScope:'灵凫本体，长宽高。另附原理台分组，分离存放。',reference:{source:'中銅001540N000000000 · C-02 曲木拟形',rockerRadiusMM:52,contact:'板底圆弧替换双足'},bake:'24 方向 BVH 顶点遮蔽与一次漫反射，按参考面光源的可见性和受光表面的反照率烘焙。直射光与环境反射在浏览器内求解。',compression:'KHR_draco_mesh_compression',ao:'FU01 + uint32le count + N × (int16le xyz in 0.01 mm, uint8 ambient + diffuse bounce)',files:assetList.map(f=>({path:f.slice(7),bytes:raw(f).length,sha256:sha(raw(f))}))})
const digest=Object.fromEntries(files().filter(f=>!['EVIDENCE.json','EVIDENCE.sha256'].includes(f)).map(f=>[f,sha(raw(f))]))
out('EVIDENCE.json',{caseId:'C-04',revision:'R1',environment,probes,metrics,shots,browser,lifecycle,limits:['质量采用等效净料分层与器件设计质量。单独取饼不能倾倒，0 g 失稳反例额外抬升机芯。','41.8° 是接触弧端角，25° 是本案手拨上限。内腔扫描限于平面连杆和矩形通道。','保持力、应变与单价为教学参数。刀模仅含椴木平件，未试切、未做实物或合规检测。','浏览器使用软件后端。归零只覆盖追踪的对象、渲染器计数与音频资源，不包括进程堆与独立显卡驱动。'],files:digest})
out('EVIDENCE.sha256',sha(raw('EVIDENCE.json'))+'  EVIDENCE.json\n')
