import {types} from './fauna.js'

const $=id=>document.getElementById(id)
const zhVolumes=['竹谱','禽鸟','走兽','地志','古籍','札记']
const enVolumes=['Bamboo','Birds','Mammals','Places','Classics','Journal']
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f'’ʻʼ]/g,'').toLowerCase().trim()
const languages=e=>[e.zh||e,e.en||{}]
const continent=e=>e.zh?.continent||e.continent
const birds=[0,1,4,6,12,18,19,21,22]
const landscapeSymbols={'竹林':'groveMark','保护区':'reserveMark','植物园':'gardenMark'}
const classicsPlates=['bp1-0','bc-1','bp2-0','bc-0','bc-2','bc-2','bc-3','bc-4','bc-5']
const plantTopics=[[0,3,4],[0],[0],[2],[4],[3],[1,2],[4],[4],[6],[6],[6]]
const crossRead=[[1,2,4],[0,3],[0,8],[1,4],[0,3,5,7],[4],[0,4],[4,8],[2,7]]
const plate=(prefix,i)=>prefix+(1+Math.floor(i/6))+'-'+i%6
const shared=(x,y)=>x.places.some(i=>y.places.includes(i))

export function catalog(plants,animals,groves,classics){
  const bamboo=plants.map((p,i)=>({...p,id:'p'+i,vol:0,plate:plate('bp',i),topics:plantTopics[i]}))
  const fauna=animals.map((a,i)=>({...a,id:'a'+i,vol:birds.includes(i)?1:2,places:[i],
    plate:plate('av',[0,2,1][i]??i),sound:types[i]}))
  const sites=groves.map((g,i)=>({...g,id:'g'+i,vol:3,places:[i],plate:plate('g',i)}))
  const texts=classics.map((c,i)=>({...c,id:'c'+i,vol:4,plate:classicsPlates[i],topic:i}))
  const all=[...bamboo,...fauna,...sites,...texts]
  for(const e of all){
    e.sub=e.family||e.country+' · '+e.kind
    if(e.vol===4)e.sub=e.chapter.split(' · ').slice(0,2).join(' · ')
    e.names=languages(e).flatMap(v=>[v.name,v.english,v.latin,v.alias,v.searchAliases]).flat().filter(Boolean).map(fold)
    e.search=fold([zhVolumes[e.vol],enVolumes[e.vol],...e.names,
      ...languages(e).flatMap(v=>[v.family,v.gist,v.note,v.life,v.field,v.continent,v.kind,v.description,
        v.scope,v.quote,v.chapter,v.linkNote,v.source,v.source2]),
      ...e.places.flatMap(i=>languages(groves[i]).flatMap(g=>[g.name,g.english,g.country,g.region,g.continent,g.searchAliases]))
    ].join(' '))
    e.bamboo=bamboo.filter(p=>e.vol===4?p.topics.includes(e.topic):p!==e&&shared(p,e))
    const topics=e.topics||crossRead[e.topic]
    e.texts=texts.filter(c=>topics?topics.includes(c.topic):shared(c,e))
  }
  return {bamboo,fauna,sites,texts,all}
}

// Six paintings per sheet, in two columns and three rows.
function artwork(e,large=false){
  const [file,n]=e.plate.split('-')
  const moso=large&&e.id==='p0'
  const src=moso?'silk/moso':file
  const pos=moso?'background-size:cover':'background-position:'+(n%2*100)+'% '+Math.floor(n/2)*50+'%'
  const paint='<span class="painting" style="background-image:url(folio/'+src+'.webp);'+pos+'"></span>'
  if(!large)return '<span class="miniature" aria-hidden="true">'+paint+'</span>'
  const title=e.zh?.name||e.name
  return '<span class="silkArt'+(['bc','g3','g4'].includes(file)?' square':'')+(moso?' featured':'')+'">'+paint+
    '<span class="inscription" lang="zh-CN" aria-hidden="true" style="--letters:'+title.length+'">'+title+'<i>竹境</i></span></span>'
}
function stored(key){
  try{return new Set(JSON.parse(localStorage.getItem(key)))}catch{return new Set()}
}

export function makeBook({plants,animals,groves,classics,credits,go,map,here,icon,link,coord,notice,isEN=false,setTime,studies={}}){
  const t=(zh,en)=>isEN?en:zh
  const volumes=t(zhVolumes,enVolumes)
  const phases=t(['晨光','正午','黄昏','月夜'],['Dawn','Noon','Dusk','Moonlight'])
  const phaseIcons=['dawn','sun','dusk','moon']
  const actions=t({alert:'警觉',feed:'觅食',rest:'歇息',moving:'行进',quiet:'静候'},
    {alert:'Alert',feed:'Feeding',rest:'Resting',moving:'Moving',quiet:'Still'})
  const listenLabel=icon('wave')+t('听原声','Listen')
  const {bamboo,fauna,sites,texts,all}=catalog(plants,animals,groves,classics)
  const dlg=$('compendium'),page=$('spread'),list=$('entryList'),query=$('bookQuery'),nav=$('volumes')
  const saved=stored('bamboo:marks'),found=stored('bamboo:traces')
  const narrow=matchMedia('(max-width: 850px), (max-height: 560px)')
  const continents=$('continents')
  dlg.classList.toggle('englishBook',isEN)
  const observations=new Map(stored('bamboo:observations'))
  const options=new Map(groves.map(g=>[continent(g),g.continent]))
  continents.innerHTML='<option value="">'+t('全部大洲','All continents')+'</option>'+[...options].map(([id,c])=>'<option value="'+id+'">'+c+'</option>').join('')
  continents.onchange=()=>{
    entries()
    browse(rows.includes(active)?active:rows[0])
  }
  const byId=new Map(all.map(e=>[e.id,e]))
  let vol=0,rows=[],active,history=[],audio,timeout
  const localPlant=i=>bamboo.find(p=>p.places.includes(i))||bamboo[0]
  const local=()=>localPlant(here())
  const marked=e=>saved.has(e.id)||found.has(e.id)
  // A note has its own place in the journal but opens the original bamboo plate.
  const notes=new Map()
  const rowKey=e=>e.study?.kind||e.id
  function addNote(id,kind){
    notes.set(kind,{...localPlant(id),study:{...studies[id].items[kind],id,kind}})
  }
  for(const id in studies)for(const kind in studies[id].items){
    if(observations.has(kind))addNote(+id,kind)
  }
  function recordPlant({id,kind,phase,time}){
    if(notes.has(kind))return
    addNote(id,kind)
    observations.set(kind,{at:Date.now(),id,kind,phase,time})
    persist('observations',observations);updateCount()
  }
  function persist(key,ids){
    try{localStorage.setItem('bamboo:'+key,JSON.stringify([...ids]))}
    catch{notice(t('当前浏览器只能在本次漫游中保留札记','Your journal is only available for this visit.'))}
  }
  function stopAudio(){
    if(audio)audio.pause()
    audio=null
  }
  function play(btn,clip){
    if(audio){stopAudio();btn.setAttribute('aria-pressed','false');btn.innerHTML=listenLabel;return}
    const player=audio=new Audio('calls/'+clip.file)
    btn.setAttribute('aria-pressed','true');btn.innerHTML=icon('stop')+t('停止播放','Stop')
    player.onended=()=>{if(audio===player)play(btn,clip)}
    player.play().catch(()=>{
      if(audio===player){audio=null;btn.innerHTML=t('重新试听','Try again');btn.setAttribute('aria-pressed','false')}
    })
  }
  function geoRow(e){
    const i=e.places[0],symbol=landscapeSymbols[e.zh?.kind||e.kind]
    // Each pin in this 5-column map sheet is projected from the grove coordinates.
    const position=i%5*25+'% '+Math.floor(i/5)*25+'%'
    const region=e.region.split(' · ')
    const area=isEN?'':e.country==='中国'?e.region:region[0].length+e.country.length<=8?region[0]:''
    const location=e.country+(area&&!area.includes(e.country)?' · '+area:'')
    return '<button data-id="'+e.id+'" class="geoRow" title="'+e.continent+' · '+e.country+' · '+e.region+'">'+
      '<span class="geoIcon" aria-hidden="true" style="background-position:'+position+'"></span>'+
      '<span class="geoLabel">'+e.name+'<small><span>'+location+'</span><span class="habitat '+symbol+'">'+icon(symbol)+e.kind+'</span></small></span></button>'
  }
  function updateCount(){
    const n=all.filter(marked).length+notes.size
    $('journalCount').textContent=n
    $('journalCount').hidden=!n
    $('journalCount').parentElement.setAttribute('aria-label',n?volumes[5]+' · '+n:volumes[5])
  }
  function stamp(e){
    const record=observations.get(rowKey(e))
    if(!record)return t('林间遇见','Sighted')
    const date=new Date(record.at).toLocaleDateString(t('zh-CN','en-GB'),{year:'numeric',month:'short',day:'numeric'})
    return date+' · '+phases[record.time]
  }
  function fieldNote(e){
    const study=e.study
    if(!study&&!found.has(e.id))return ''
    const record=observations.get(rowKey(e)),idx=study?.id??e.places[0],site=sites[idx]
    const details=[studies[idx]?.phases[record?.phase],actions[record?.behavior]].filter(Boolean).join(' · ')
    const label=t('重访此刻','Revisit scene')
    const revisit=study?'data-study="'+study.kind+'" aria-label="'+label+' · '+study.title+'"':'id="revisit"'
    return '<div role="note" class="fieldNote" data-light="'+(record?.time??'')+'">'+
      '<span class="skySeal">'+icon(phaseIcons[record?.time]||'ink')+'</span><div>'+
      (study?'<h3>'+study.title+'</h3>':'')+'<strong>'+
      (!study&&record?t('初遇 · ','First sighting · '):'')+stamp(e)+(details?'<br>'+details:'')+'</strong>'+
      '<button data-id="'+site.id+'">'+site.name+'</button></div>'+
      (record&&(study||setTime)?'<button '+revisit+'>'+label+'</button>':'')+
      (study?'<p>'+study.note+'</p>':'')+'</div>'
  }
  function entryRow(e,q){
    if(e.vol===3)return geoRow(e)
    const seen=found.has(e.id)
    const details=vol===5&&!q&&(seen||e.study)?sites[e.study?.id??e.places[0]].name+'<br>'+stamp(e):
      (q||vol===5?volumes[e.vol]+' · ':'')+(seen?t('林间遇见','Sighted'):e.sub)
    return '<button data-id="'+rowKey(e)+'">'+artwork(e)+'<span>'+(e.study?.title||e.name)+'<small>'+details+'</small></span></button>'
  }
  function entries(){
    const q=fold(query.value)
    const geography=vol===3&&!q,journal=vol===5&&!q
    $('regionFilter').hidden=!geography
    dlg.classList.toggle('geography',geography)
    dlg.classList.toggle('journal',journal)
    rows=all.filter(e=>q?e.search.includes(q):journal?marked(e):vol===e.vol)
    if(geography&&continents.value)rows=rows.filter(e=>continent(e)===continents.value)
    if(q){
      const rank=e=>e.names.includes(q)?0:e.names.some(n=>n.includes(q))?1:2
      rows.sort((a,b)=>rank(a)-rank(b))
    }
    if(journal){
      rows.push(...notes.values())
      const order=e=>observations.get(rowKey(e))?.at??(found.has(e.id)?1:0)
      rows.sort((a,b)=>order(b)-order(a))
    }
    Array.from(nav.children).forEach((b,i)=>b.setAttribute('aria-pressed',!q&&i===vol))
    const title=q?t('全书检索','Results'):journal?t('我的札记','My journal'):volumes[vol]+t('目录','')
    $('bookCount').textContent=title+' · '+rows.length+t(geography?' 处':' 条','')
    $('clearFilter').hidden=!q
    list.innerHTML=rows.map(e=>entryRow(e,q)).join('')
    if(!rows.length)list.innerHTML='<p>'+(q?t('没有匹配项。试试「竹笋」「卧龙」或 panda。','Try “shoots”, “Wolong” or “熊猫”.'):
      t('到安吉、卧龙或拉努马法纳点「观竹」，也可在漫游时停步观察动物。','Open Fieldwork in Anji, Wolong or Ranomafana, or pause on the trail to watch wildlife.'))+'</p>'
    if(journal){
      list.insertAdjacentHTML('afterbegin','<div class="journalSummary"><div><b>'+found.size+' / '+fauna.length+'</b>'+t('遇见','Sightings')+
        '</div><div><b>'+notes.size+'</b>'+t('观竹','Bamboo')+'</div><div><b>'+saved.size+'</b>'+t('收藏','Saved')+'</div></div>')
      list.insertAdjacentHTML('beforeend','<p>'+t('札记仅保存在此浏览器中。','This journal stays in this browser.')+'</p>')
    }
    list.scrollTop=0
  }
  function line(label,text){
    return text?'<div class="term"><h3>'+label+'</h3><div>'+text+'</div></div>':''
  }
  function refs(title,items){
    return line(title,items.map(e=>'<button data-id="'+e.id+'">'+e.name+'</button>').join(''))
  }
  function body(e,clip){
    const relatedSites=e.places.map(i=>sites[i])
    const places=refs(volumes[3],relatedSites),plants=refs(volumes[0],e.bamboo)
    const wildlife=()=>refs(t('区域动物','Regional wildlife'),e.places.map(i=>fauna[i]))
    const lead='<p class="lead">'+(e.gist||e.description||'')+'</p>'
    let html=''
    if(e.vol===0){
      const plantNotes=e.study?[e]:[...notes.values()].filter(n=>n.id===e.id)
      html=plantNotes.map(fieldNote).join('')+lead+line(t('释名','Other names'),e.alias)+line(t('辨形','Identification'),e.field)+line(t('物候与用','Seasonal life and uses'),e.life)+
        line(t('分布','Distribution'),e.linkNote)+places+refs(volumes[4],e.texts)+wildlife()
    }else if(e.vol<=2){
      html=fieldNote(e)+line(t('辨形','Identification'),e.field)+line(t('习性','Behaviour'),e.life)+
        line(t('记录范围','Regional record'),e.scope+t('。',' · ')+e.note)+places+plants+
        '<p class="fine">'+t('林间相遇为模拟。记录范围可能在漫游地点之外。','Encounters are simulated. The wildlife record may come from outside this grove.')+'</p>'
    }else if(e.vol===3){
      html=lead+line(t('方位','Location'),e.continent+' · '+e.country+' · '+e.region+'<br>'+coord(e.lat,e.lon))+
        plants+wildlife()+refs(t('古籍对读','Classical texts'),e.texts)+
        line(t('漫游','Exploring'),t('沿路随蝶前行，或用摇杆、W A S D 自由探索。拖动或按 Q、E 环视，双击或按 Z 变焦。停步观察动物，按 J 翻阅札记。','Follow the butterfly or move with the joystick or WASD. Drag or turn with Q and E. Double-tap or press Z to zoom. Pause to observe wildlife. Press J for your journal.'))+
        '<p class="fine">'+t('坐标指向代表区域。景观由程序模拟，关联物种的记录范围见各条。','Coordinates are approximate. Landscapes are simulated. See each species entry for the area covered by its records.')+'</p>'
    }else{
      html=lead+line(t('今释','Reading the text'),e.field)+line(t('旁记','Notes'),e.life)+line(t('对读','In the field'),e.linkNote)+
        places+plants+refs(t('参阅','Related texts'),e.texts)+
        '<p class="fine">'+t('依《本草纲目》原文分题选读。古名与现代分类分列，关联竹谱供比较形态。','Selections from the <i>Compendium of Materia Medica</i>. Historical names may differ from modern classifications. Compare the forms in the linked bamboo entries.')+'</p>'
    }
    let more=''
    if(clip){
      const edits='Excerpted, filtered, '+(clip.changes.includes('降噪')?'denoised, ':'')+'faded, levelled and converted to MP3.'
      more='<p>'+t('原声节选','Field recording')+' · '+clip.author+' · '+link(clip.source,t(clip.title,clip.original))+' · '+
        link(clip.licenseUrl,clip.license)+'<br>'+t(clip.changes+'，录音地点可能与场景不同。',edits+' The recording may be from another location.')+'</p>'
    }
    return html+'<div class="citations">'+t('出处　','Sources · ')+link(e.url1||e.url,e.source)+(e.url2?' · '+link(e.url2,e.source2):'')+more+'</div>'
  }
  function visit(idx,record){
    dlg.close()
    if(record?.phase!=null)return go(idx,record)
    if(here()!==idx)go(idx)
    else if($('atlas').open)$('atlas').close()
    if(record)setTime(record.time)
  }
  function browse(e,preview=false){
    stopAudio()
    active=e
    page.setAttribute('aria-label',e?.study?.title||e?.name||volumes[vol])
    if(e&&!preview)window.history.replaceState(null,'','#book/'+e.id)
    for(const btn of list.querySelectorAll('button'))btn.setAttribute('aria-current',!!e&&btn.dataset.id===rowKey(e))
    list.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
    if(!e){
      const searching=!!query.value
      const title=searching?t('没有找到相符的条目','No results'):t('还没有札记','Your first field note')
      const intro=searching?t('可以输入竹名、动物、地名或学名。','Search in Chinese, English or by scientific name.'):
        t('观竹所得、与动物的初遇和收藏的条目，都会记在这里。','Your bamboo observations, first wildlife sightings and saved entries will appear here.')
      const action=searching?'<button class="leafBtn" data-id="'+local().id+'">'+t('翻开竹谱','Browse bamboo')+'</button>':
        '<button class="leafBtn" id="startWalk">'+t('走进竹林','Enter the grove')+'</button>'
      page.innerHTML='<div class="blank">'+icon(searching?'search':'ribbon')+'<h2>'+title+'</h2><p>'+intro+'</p>'+action+'</div>'
      if(!searching)$('startWalk').onclick=()=>visit(Math.max(here(),0))
      return
    }
    const clip=credits.find(c=>c.file===e.sound+'.mp3')
    const idx=e.study?.id??(e.places.includes(here())?here():e.places[0])
    const site=sites[idx],isHere=here()===idx
    const which=rows.indexOf(e)
    const subtitle=e.latin||(e.vol===3?t(e.english,e.zh?.name):t('《本草纲目》','Compendium of Materia Medica'))
    const heading=e.vol===3?e.continent+' · '+e.kind:e.chapter||e.family
    const volumeTag=['竹','禽','兽','地','古'][e.vol]
    const listen=clip?'<button id="sampleVoice" aria-pressed="false">'+listenLabel+'</button>':''
    const canMap=e.vol===3||e.vol===0&&!e.latin.startsWith('Guadua ')
    const mapBtn=canMap?'<button id="inAtlas">'+icon('globe')+(e.vol===3?t('地图定位','Locate on map'):t('同属标本','Genus records'))+'</button>':''
    const turn=rows.length>1?'<button data-turn="-1">'+t('上一幅','Previous')+'</button><em>'+
      String(which+1).padStart(2,'0')+' <span> / </span> '+String(rows.length).padStart(2,'0')+'</em><button data-turn="1">'+t('下一幅','Next')+'</button>':''
    const zoom=t('放大画幅','Enlarge painting')+' · '+e.name
    const quote=e.quote?'<blockquote><span lang="zh-Hant">「'+(e.zh?.quote||e.quote)+'」</span>'+
      (e.en?.quote?'<small lang="en">'+e.en.quote+'</small>':'')+'</blockquote>':''
    page.innerHTML='<section class="plate">'+
      '<figure><button class="artButton" aria-label="'+zoom+'" aria-haspopup="dialog">'+artwork(e,true)+
      '<span class="magnify">'+icon('expand')+'</span></button></figure>'+
      '<div class="turning">'+turn+'</div></section>'+
      '<section class="reading"><div class="readTop"><span>'+heading+'</span>'+
      '<button id="bookMark" aria-pressed="'+saved.has(e.id)+'">'+icon('ribbon')+(saved.has(e.id)?t('已收藏','Saved'):t('收藏','Save'))+'</button></div>'+
      '<div class="headingLine"><h2>'+e.name+'</h2><span class="chop" aria-hidden="true" lang="zh-CN">'+volumeTag+'</span></div>'+
      '<div class="academic">'+subtitle+'</div>'+
      '<div class="plateActions"><button class="leafBtn" id="enterSite">'+icon('pin')+
      (isHere?t('回到','Return to '):t('前往','Visit '))+site.name+'</button>'+listen+mapBtn+'</div>'+
      quote+body(e,clip)+'</section>'
    page.scrollTop=0
    if(e.study)page.querySelector('.fieldNote').scrollIntoView({block:'nearest'})
    page.querySelector('.artButton').onclick=()=>{
      const view=$('artView')
      view.innerHTML='<button aria-label="'+t('收起画幅','Close painting')+'">'+artwork(e,true)+'<span>'+icon('shrink')+'</span></button>'
      view.setAttribute('aria-label',zoom)
      view.onclick=()=>view.close()
      view.showModal()
    }
    $('bookMark').onclick=()=>{
      if(saved.has(e.id))saved.delete(e.id)
      else saved.add(e.id)
      persist('marks',saved);updateCount()
      const top=page.scrollTop
      if(vol===5&&!query.value)entries()
      browse(rows.includes(e)?e:rows[0])
      const target=$('bookMark')||page
      target.focus({preventScroll:true})
      if(active===e)page.scrollTop=top
    }
    $('enterSite').onclick=()=>visit(idx)
    if($('revisit'))$('revisit').onclick=()=>visit(idx,observations.get(e.id))
    for(const btn of page.querySelectorAll('[data-study]'))btn.onclick=()=>{
      const {study}=notes.get(btn.dataset.study)
      visit(study.id,observations.get(study.kind))
    }
    if(canMap)$('inAtlas').onclick=()=>{dlg.close();map(e.vol===3?'':e.latin.split(' ')[0],e.vol===3?idx:null)}
    if(clip)$('sampleVoice').onclick=ev=>play(ev.currentTarget,clip)
  }
  function directory(on){
    dlg.classList.toggle('listing',on)
    $('showIndex').innerHTML=icon(on?'book':'search')+(on?t('正文','Read'):t('目录','Index'))
  }
  function read(e){
    if(!rows.includes(e)){
      continents.options[0].selected=true
      vol=e.vol;query.value='';entries()
    }
    directory(false)
    browse(e)
    page.focus({preventScroll:true})
  }
  function section(i){
    continents.options[0].selected=true
    vol=i;query.value='';entries()
    browse(i!==5&&rows.includes(active)?active:rows[0])
    directory(narrow.matches&&rows.length>0)
    if(narrow.matches)query.blur()
  }
  function cross(e){
    if(active&&active!==e)history.push({entry:active,vol,q:query.value,top:page.scrollTop,option:continents.selectedIndex})
    read(e)
    back.hidden=!history.length
  }
  const back=document.createElement('button')
  back.textContent=t('返回前条','Back');back.id='backEntry';back.hidden=true
  $('bookCount').after(back)
  back.onclick=()=>{
    const prev=history.pop()
    continents.selectedIndex=prev.option
    vol=prev.vol;query.value=prev.q;entries()
    read(prev.entry);page.scrollTop=prev.top
    back.hidden=!history.length
  }
  nav.innerHTML=volumes.map((v,i)=>'<button data-vol="'+i+'">'+(i===5?icon('ribbon')+v+'<span id="journalCount"></span>':v)+'</button>').join('')
  updateCount()
  nav.onclick=ev=>{
    const b=ev.target.closest('[data-vol]')
    if(b)section(+b.dataset.vol)
  }
  list.onclick=ev=>{
    const b=ev.target.closest('[data-id]')
    if(b)read(notes.get(b.dataset.id)||byId.get(b.dataset.id))
  }
  page.onclick=ev=>{
    const b=ev.target.closest('[data-id],[data-turn]')
    if(b?.dataset.id)cross(byId.get(b.dataset.id))
    if(b?.dataset.turn)read(rows[(rows.indexOf(active)+rows.length+ +b.dataset.turn)%rows.length])
  }
  query.oninput=()=>{entries();browse(rows[0],true)}
  query.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing&&rows.length)read(rows[0])}
  $('clearFilter').onclick=()=>{query.value='';query.oninput();query.focus()}
  $('showIndex').onclick=()=>{
    directory(!dlg.classList.contains('listing'))
    if(dlg.classList.contains('listing'))query.focus()
  }
  dlg.querySelector('.closeBook').onclick=()=>dlg.close()
  dlg.onclose=stopAudio
  function open(e){
    continents.options[0].selected=true
    history=[];back.hidden=true;vol=e.vol;query.value=''
    if(!dlg.open)dlg.showModal()
    entries();read(e)
  }
  function hideTrace(){
    clearTimeout(timeout)
    $('discovery').hidden=true
  }
  function discover(i,{time=0,phase,behavior}={}){
    const e=fauna[i]
    if(!e)return
    if(!found.has(e.id)){
      found.add(e.id)
      observations.set(e.id,{at:Date.now(),time,phase:studies[i]?phase:undefined,behavior})
      persist('traces',found);persist('observations',observations);updateCount()
    }
    hideTrace()
    $('discovery').onclick=()=>{hideTrace();open(e)}
    $('discovery').querySelector('span').textContent=e.vol===1?t('林间鸟影','Bird spotted'):t('林间兽踪','Mammal spotted')
    $('discovery').hidden=false
    timeout=setTimeout(hideTrace,9500)
  }
  function journal(kind){
    history=[];back.hidden=true
    if(!dlg.open)dlg.showModal()
    section(5)
    if(notes.has(kind))read(notes.get(kind))
  }
  return {open:()=>open(local()),site:i=>open(sites[i]),classic:i=>open(texts[i]),journal,discover,hideTrace,
    recordPlant,hasPlant:kind=>notes.has(kind),
    direct:id=>open(byId.get(id)||local()),
    genus:name=>bamboo.find(p=>p.latin.split(' ')[0]===name),
    plant:p=>open(p)}
}
