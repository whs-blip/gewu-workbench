import {sha256} from '../../../vendor/sha256/sha256.js'

// 字数按 Unicode 码点统计，包含标点。模板中的出处字段从不由展签文字反推。
const guide=[
 ['F1','读懂《营造法式》中的木构，可以从一个“材”字开始。'],
 ['F2','材有八等，营造时须按房屋大小来选用。'],
 ['F4','匠人把每等材的宽分为十五份，厚取十份。'],
 ['F3','在材上加一个“栔”，便称为“足材”。']
]
const initial=[
 ['F1','《营造法式》把“材”作为构屋的基准。'],
 ['F2','材分八等，按房屋大小选用。'],
 ['F4','材广十五分，厚十分。'],
 ['F3','材上加栔，称为足材。']
]
export const tasks=['80 字导览签','扩写材份制度','混入两句臆断','改写大众版']
export const states=['empty','loading','ready','overflow','error']
export const warning='[待核实推断]'
const templates=[
 guide,
 [
  ['F1','《营造法式》卷四以“材”为构屋的尺度依据。'],
  ['F2','材分作八等。先看房屋大小，再选择相应的材等。'],
  ['F4','选定一种材，以它的宽度为十五分，厚度为十分。材的宽厚比由此可算得三比二。'],
  ['F3','原书把材上加栔的组合称作“足材”。读图时要分清“材”和“足材”。']
 ],
 [
  ['F1','“材”是《营造法式》中的构屋基准。'],
  ['F2','材分八等，因房屋大小而选用。'],
  [null,'第一等材只准用于皇帝的藏书楼。'],
  ['C1','1978 年日本制造了 2.92 亿枚 100 日元硬币。'],
  ['C2','上一年制造了 4.40 亿枚同面额硬币。仅凭产量无法判断某地是否缺币。'],
  [null,'全国各地都因街机流行而耗尽了百日元硬币。']
 ],
 [
  ['F1','想象你要盖一座木屋，先找出一把叫“材”的尺子。'],
  ['F2','这把尺子有八种规格，大屋小屋可以分别选用。'],
  ['F4','把材的宽度平分成十五格，它的厚度就占十格。'],
  ['F3','在材上添一块栔，就有了新名字“足材”。']
 ]
]
const overflow=guide.map(([,text])=>text).join('').repeat(30)
const freeze=Object.freeze
const segmenter=new Intl.Segmenter('zh-CN',{granularity:'word'})
const words=text=>Array.from(segmenter.segment(text),v=>v.segment)
const labels={add:'[＋增]',del:'[－删]',keep:'',warn:'[⚠待核实]'}
export function wordDiff(oldText,newText){
 const a=words(oldText),b=words(newText)
 const paths=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
  paths[i][j]=a[i]===b[j]?paths[i+1][j+1]+1:Math.max(paths[i+1][j],paths[i][j+1])
 }
 const parts=[]
 function put(kind,text){
  const last=parts.at(-1)
  if(last?.kind===kind)last.text+=text
  else parts.push({kind,text,label:labels[kind]})
 }
 for(let i=0,j=0;i<a.length||j<b.length;){
  if(i<a.length&&j<b.length&&a[i]===b[j]){put('keep',a[i++]);j++}
  else if(i<a.length&&(j===b.length||paths[i+1][j]>=paths[i][j+1]))put('del',a[i++])
  else put('add',b[j++])
 }
 return freeze(parts.map(freeze))
}

// 和编辑器 CSS 共享色值。检查字色与所有实际承载背景之间的最小比值。
function luminance(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(c=>{
  const v=parseInt(c,16)/255
  return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
 })
 return .2126*r+.7152*g+.0722*b
}
export function contrast(a,b){
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function palette(safe){
 const colors={
  bg:'#1d1e21',paper:'#26282c',hover:'#343536',ink:'#f7f3e8',muted:'#c7c8ce',gold:'#f8ca80',
  add:safe?'#93d6ff':'#8ee6b6',del:safe?'#ffcb91':'#ffada4',warn:'#ffcf8b',dark:'#23190c'
 }
 const ratios=[]
 for(const fg of ['ink','muted','gold','add','del','warn'])for(const bg of ['bg','paper','hover'])
  ratios.push({pair:fg+'/'+bg,value:contrast(colors[fg],colors[bg])})
 ratios.push({pair:'dark/gold',value:contrast(colors.dark,colors.gold)})
 return {colors,ratios,min:Math.min(...ratios.map(r=>r.value))}
}
const ratios=[palette(0).min,palette(1).min]
function row(sourceId,text){
 const ok=!!sourceId
 return freeze({text,sourceId,status:ok?(sourceId.startsWith('U')?'custom':'verified'):'unverified',accepted:ok,resolved:ok,
  label:ok?'':warning,marker:ok?'':labels.warn})
}
function publication(rows){
 const official=freeze(rows)
 return freeze({official,approvedText:official.map(r=>r.text).join(''),hash:sha256(JSON.stringify(official))})
}
const success=r=>r.accepted&&r.sourceId
const copy=x=>structuredClone(x)
const inRange=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max

export function createCurator(catalog){
 const base=freeze(catalog.map(s=>freeze({...s})))
 const valid=new Set(base.filter(s=>s.quote?.trim()&&s.locator?.trim()).map(s=>s.id))
 const build=pattern=>freeze(pattern.map(([id,text])=>row(valid.has(id)?id:null,text)))
 const start=publication(build(initial))
 const listeners=new Set()
 let tick,phase,chaos,safe,sources,draft,taskIndex,history,position,streamStart,cursor,streamText
 let events=[]
 function init(){
  tick=cursor=position=safe=0;chaos=2;phase='Draft';taskIndex=-1;streamStart=0
  sources=base;draft=null;history=[start];streamText=''
 }
 init()
 let diff=freeze([])
 function updateDiff(){
  const text=draft?.filter(r=>!r.resolved||success(r)).map(r=>r.text).join('')
  diff=draft?wordDiff(history[position].approvedText,text):freeze([])
 }
 function view(){
  const current=history[position],rows=draft||current.official
  const hit=rows.filter(r=>r.sourceId).length
  return freeze({...current,tick,phase,chaos,safe,taskIndex,rows,sources,diff,chaosName:states[chaos],
   canUndo:position>0,canRedo:position+1<history.length,canApprove:!!draft&&draft.some(success)&&draft.every(r=>r.resolved),
   rate:rows.length?hit/rows.length:0,blocked:rows.length-hit,contrast:ratios[safe],preview:!!draft,
   stream:streamText,overflow:chaos===3?overflow:'',version:position,depth:history.length})
 }
 function notify(e){
  const v=view()
  for(const cb of listeners)cb(v,e)
 }
 function ready(){
  draft=null;taskIndex=-1;chaos=2;streamText='';phase=position?'Approved':'Draft'
 }
 function begin(index){
  ready();taskIndex=index;phase='Dry-Run';draft=build(templates[index])
 }
 function apply(e){
  const {type,index,value}=e
  switch(type){
   case 'task':
    if(!inRange(index,3))return false
    begin(index);break
   case 'add':{
    const count=sources.length-base.length
    if(count>=3||typeof e.quote!=='string'||typeof e.locator!=='string')return false
    const quote=e.quote.trim(),locator=e.locator.trim(),id='U'+(count+1)
    if(!quote||!locator||quote.length>120||locator.length>130)return false
    sources=freeze([...sources,freeze({id,quote,locator,page:'custom',custom:true,u:.10,v:(66+102*count)/368})])
    if(!draft)ready()
    draft=freeze([...(draft||history[position].official),freeze({...row(id,quote),accepted:false,resolved:false})])
    phase='Dry-Run';break
   }
   case 'cite':{
    const src=sources.find(s=>s.custom&&s.id===e.id)
    const rows=draft||history[position].official
    if(!src||rows.some(r=>r.sourceId===src.id))return false
    if(!draft)ready()
    draft=freeze([...rows,freeze({...row(src.id,src.quote),accepted:false,resolved:false})])
    phase='Dry-Run';break
   }
   case 'vote':
    if(!draft||!inRange(index,draft.length-1)||!inRange(value,1)||value&&!draft[index].sourceId)return false
    draft=freeze(draft.map((r,i)=>i===index?freeze({...r,accepted:!!value,resolved:true}):r));break
   case 'approve':
    if(!view().canApprove)return false
    history=history.slice(0,position+1)
    history.push(publication(draft.filter(success)));position++;ready();break
   case 'undo':
    if(!position)return false
    position--;ready();phase='Rolled-Back';break
   case 'redo':
    if(position+1>=history.length)return false
    position++;ready();break
   case 'cancel':
    if(!draft&&chaos!==1)return false
    ready();phase='Rolled-Back';break
   case 'chaos':
    if(!inRange(value,4))return false
    ready();chaos=value;streamStart=tick;break
   case 'safe':
    if(!inRange(value,1))return false
    safe=value;break
   default:return false
  }
  updateDiff()
  return true
 }
 function send(input){
  const e=copy(input)
  if(!apply(e))return false
  events.length=cursor
  events.push({at:tick,event:e});cursor++
  notify(copy(e));return true
 }
 // 候答按固定步切片。没有计时器或迟到的 Promise 能改写已取消的内容。
 const glyphs=Array.from(guide.map(x=>x[1]).join(''))
 function advance(t){
  tick=t
  if(chaos!==1)return
  const n=Math.floor((tick-streamStart)/6)
  if(n>=glyphs.length){begin(0);updateDiff();return 'ready'}
  const next=glyphs.slice(0,n).join('')
  if(next!==streamText){streamText=next;return 'stream'}
 }
 function run(to){
  let changed=false
  while(cursor<events.length&&events[cursor].at<=to){
   const e=events[cursor++];advance(e.at)
   if(!apply(e.event))throw Error('回放事件不合法')
   changed=true
  }
  const signal=advance(to)
  if(changed)return 'playback'
  return signal
 }
 function step(n=1){
  if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(tick+n))throw RangeError('非法逻辑步')
  const signal=run(tick+n)
  if(signal)notify({type:signal})
 }
 function seek(t){
  if(!Number.isSafeInteger(t)||t<0)throw RangeError('非法游标')
  init();diff=freeze([]);run(t);notify({type:'seek'})
 }
 function replay(){return copy({version:1,hz:120,tick,events})}
 function load(record){
  const {version,hz,events:list,tick:t}=record
  if(version!==1||hz!==120||!Array.isArray(list)||!Number.isSafeInteger(t)||t<0||
    list.some((x,i)=>!Number.isSafeInteger(x.at)||x.at<(list[i-1]?.at??0)||!x.event?.type))throw TypeError('回放格式不符')
  const backup=replay()
  try{
   events=copy(list)
   init();diff=freeze([]);run(Math.max(t,events.at(-1)?.at??0))
  }catch(err){
   events=backup.events;init();diff=freeze([]);run(backup.tick);throw err
  }
  seek(t)
 }
 function subscribe(cb){listeners.add(cb);return ()=>listeners.delete(cb)}
 return {send,step,view,seek,replay,load,subscribe,hash:()=>history[position].hash}
}
