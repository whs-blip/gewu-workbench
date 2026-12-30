import {bars,reference,rose} from './ledger.js'

const svg='http://www.w3.org/2000/svg'
const labels=['疾病','战伤','其他']
const rate='Disease.rate'
const fmt=(n,d=1)=>n.toFixed(d)
const tags=['Disease','Wounds','Other']
function mark(tag,attrs,parent,text){
 const item=document.createElementNS(svg,tag)
 for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v)
 if(text!==undefined)item.textContent=text
 parent.append(item)
 return item
}

export function mountCharts(host,ledger,{knob,tamper=value=>value?ledger.tamper():ledger.restore()}){
 const {rows,totals}=ledger
 const controller=new AbortController()
 const el=document.createElement('section')
 el.className='m3chart'
 el.innerHTML=`
  <div class="mc-head"><strong>月度年化死亡率 · ‰</strong><div>
   <button data-action="prev" aria-label="上月">‹</button><time></time><button data-action="next" aria-label="下月">›</button>
  </div></div>
  <div class="mc-values"></div>
  <svg viewBox="0 0 332 105" role="group" aria-label="24个月三类死因年化率。点柱组切换月份"></svg>
  <div class="mc-row"><div><button data-base="0">零基线</button><button data-base="65">截断 65%</button></div>
    <span class="mc-bar"></span></div>
  <div class="mc-compare"></div>
  <div class="mc-row"><div><button data-enc="0">半径 √v</button><button data-enc="1">线性 v</button></div>
    <span class="mc-area"></span></div>
  <details><summary>病亡率两期对照 · <span class="mc-drop"></span></summary>
   <table><thead><tr><th>期间</th><th>月率之和</th><th>均值</th><th>死亡人数</th></tr></thead><tbody></tbody></table>
   <p>每月年化率为当月死亡数 × 12,000 ÷ 当月平均兵力，取一位小数。两期均为 12 个月，率之和只用于同长度对照。不能据此认定单一因果。</p>
  </details>
  <details><summary>感知精度排序 · Cleveland &amp; McGill 1984</summary>
   <p>从较易估准到较难估准，同标尺位置 → 不对齐标尺的位置 → 长度、方向、角度 → 面积 → 体积、曲率 → 明暗、色饱和度。这里用柱顶位置核对扇区面积。</p>
   <p>谎言因子 LF = 图形相对变化 ÷ 数值相对变化。柱图固定比较 1854-12 和 1855-01 的病亡率，截去较小值的一定比例。扇区按所选月与 1854-12 比，参考月自身没有变化，LF 无定义。</p>
  </details>
  <div class="mc-row mc-auth"><span role="status"></span><button data-action="tamper">篡改 1855-01</button>
  <button data-action="restore">还原</button></div>
  <details class="mc-hashes"><summary>SHA-256　<code></code></summary>
   <p>当前候选</p><code></code><p>原始签发</p><code></code>
   <p>演练只改候选流中一个数字，绘制和汇总始终读取冻结原表。</p>
  </details>`
 host.append(el)
 const one=s=>el.querySelector(s),all=s=>Array.from(el.querySelectorAll(s))
 const graph=one('svg')
 for(const tag of ['first','second']){
  const part=totals[tag],tr=document.createElement('tr')
  for(const text of [part.from+' 至 '+part.to,fmt(part.sum[rate]),fmt(part.mean[rate],2),part.sum.Disease]){
   const cell=document.createElement('td')
   cell.textContent=text;tr.append(cell)
  }
  one('tbody').append(tr)
 }
 one('.mc-drop').textContent='下降 '+fmt(totals.drop[rate],2)+'%'
 for(const [j,label]of labels.entries()){
  const item=document.createElement('span')
  item.className='mc-kind'+j
  item.textContent=label+' '
  item.append(document.createElement('b'))
  one('.mc-values').append(item)
 }
 const values=all('.mc-values b'),months=[]
 const graphX=33,dy=76,baseline=84,step=12.4
 let index=-1,pct=-1,mode=-1,previousLF
 function drawGroups(p){
  const result=bars(rows,p)
  const {max,base,values:raw,heights,hidden,ratio,visualRatio,lf,alarm}=result
  graph.replaceChildren();months.length=0
  const y=v=>baseline-(v-base)/(max-base)*dy
  for(const v of [base,(max+base)/2,max]){
   const h=y(v)
   mark('line',{x1:graphX,x2:331,y1:h,y2:h,class:v===base&&base?'cut':'ruler'},graph)
   mark('text',{x:30,y:h+3,'text-anchor':'end'},graph,fmt(v,v===base&&base?1:0))
  }
  for(const [i,row]of rows.entries()){
   const x=graphX+i*step,g=mark('g',{'data-i':i,transform:'translate('+x+' 0)'},graph)
   const tip=row.date+'　'+raw[i].map((v,j)=>labels[j]+' '+fmt(v)+'‰'+(v<base?'（低于截点）':'')).join('　')
   mark('title',{},g,tip)
   mark('rect',{x:0,y:1,width:step,height:87,class:'hit'},g)
   for(let j=0;j<3;j++){
    const h=heights[i][j]
    if(h===null||h===0)continue
    const length=dy*h/(max-base)
    mark('rect',{x:.9+3.7*j,y:baseline-length,width:3.1,height:length,class:'mc-kind'+j},g)
   }
   if(i%3===0)mark('text',{x:step/2,y:100,'text-anchor':'middle'},g,row.date.slice(5)+'月')
   months.push(g)
  }
  const boundary=graphX+12*step
  mark('line',{x1:boundary,x2:boundary,y1:1,y2:baseline,class:'divider'},graph)
  const bar=one('.mc-bar')
  bar.classList.toggle('alert',alarm)
  bar.textContent=(alarm?'⚠ ':'')+'柱长 LF '+fmt(lf,3)
  const desc=one('.mc-compare')
  desc.textContent='12 → 01 病亡率 '+fmt(ratio,2)+'× · 柱长 '+fmt(visualRatio,2)+'×'
  if(hidden)desc.textContent+=' · '+hidden+' 柱低于截点，已隐'
  desc.title='1854-12 → 1855-01　截断比例 '+p+'%　基线 '+Number(base.toFixed(4))+'‰'
  for(const b of all('[data-base]'))b.setAttribute('aria-pressed',String(+b.dataset.base===p))
 }
 function update({monthIndex:i,encodingMode:m,barTruncatePct:p},view){
  if(i===index&&m===mode&&p===pct&&view?.lf===previousLF)return
  previousLF=view?.lf
  if(p!==pct)drawGroups(p)
  const row=rows[i]
  if(index>=0)months[index].classList.remove('current')
  months[i].classList.add('current')
  one('time').textContent=row.date
  one('time').title='当月平均兵力估计 '+row.Army+' 人'
  for(const [j,b]of values.entries()){
   b.textContent=fmt(row[tags[j]+'.rate'])
   b.parentElement.title=labels[j]+'死亡 '+row[tags[j]]+' 人'
  }
  const compare=rose(reference(rows),row[rate],m),{k}=compare
  const lf=view?.lf??compare.lf,areaRatio=lf===null?1:1+lf*(k-1)
  const area=one('.mc-area')
  area.textContent=lf===null?'基准月 · LF 未定义':(lf>1+1e-9?'⚠ ':'')+'面积 LF '+fmt(lf,3)
  area.classList.toggle('alert',lf>1+1e-9)
  area.title='相对于 1854-12　病亡率 '+fmt(k,3)+'×　扇区面积 '+fmt(areaRatio,3)+'×'
  for(const b of all('[data-enc]'))b.setAttribute('aria-pressed',String(+b.dataset.enc===m))
  index=i;mode=m;pct=p
 }
 function authenticate({hash,expected,tampered}){
  one('.mc-auth').classList.toggle('alert',tampered)
  one('[role=status]').textContent=tampered?'● 篡改已拦截':'✓ 账本一致'
  one('[data-action=restore]').disabled=!tampered
  one('[data-action=tamper]').disabled=tampered
  const [head,a,b]=all('code')
  head.textContent=hash.slice(0,16)+'…'
  a.textContent=hash;b.textContent=expected
  one('.mc-hashes').classList.toggle('alert',tampered)
 }
 el.addEventListener('click',event=>{
  const target=event.target.closest('[data-i],button')
  if(!target)return
  const {action,i,base,enc}=target.dataset
  if(i!==undefined)knob('monthIndex',+i)
  if(base!==undefined)knob('barTruncatePct',+base)
  if(enc!==undefined)knob('encodingMode',+enc)
  if(action==='prev'||action==='next')knob('monthIndex',(index+(action==='prev'?23:1))%24)
  if(action==='tamper')tamper(1)
  if(action==='restore')tamper(0)
 },{signal:controller.signal})
 authenticate(ledger.view())
 const off=ledger.subscribe(authenticate)
 return {update,dispose(){controller.abort();off();el.remove()}}
}
