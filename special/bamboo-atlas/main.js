import {studies,makeStudy} from './study.js'
import {makeBook} from './book.js'
import {makeAtlas} from './atlas.js'
import {isEN,t,translateUI} from './locale.js'
import {volume,region,hour,sceneSound,orbitSound,lockSound,trackNames,trackNamesEn} from './sound.js'
import {types} from './fauna.js'
import {specimen,countryName,groupName} from './specimen.js'

translateUI()
const tracks=t(trackNames,trackNamesEn)
const params=new URLSearchParams(location.search)
const $=id=>document.getElementById(id)
const mapDialog=$('atlas'),sheet=$('infoBox'),card=$('selected')
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const link=(url,caption)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer" title="'+url+'">'+caption+'</a>'
const get=url=>fetch(url).then(r=>{
  if(!r.ok)throw new Error(url+' '+r.status)
  return r.json()
})
const coord=(lat,lon)=>{
  function fmt(v,side){
    const minutes=Math.round(Math.abs(v)*60)
    return Math.floor(minutes/60)+'°'+String(minutes%60).padStart(2,'0')+'′ '+side[+(v<0)]
  }
  return fmt(lat,'NS')+'　'+fmt(lon,'EW')
}
let plants=[],credits=[],book,groves=[],animals=[],current=0,timer,world,atlas,data,preset=0
let study,phase=0
function notice(message){
  clearTimeout(timer)
  $('notice').textContent=message;$('notice').hidden=false
  timer=setTimeout(()=>$('notice').hidden=true,3300)
}
function showSheet(content){
  $('details').innerHTML=content
  sheet.showModal()
  sheet.scrollTop=0
}
for(const d of [sheet,mapDialog,$('mixer')]){
  d.querySelector('.close').onclick=()=>d.close()
}
sheet.addEventListener('click',e=>{
  const b=sheet.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()
})
$('place').onclick=()=>{
  if(current>=0)return book?.site(current)
  const g=specimen(data,-current-1)
  showSheet('<small>'+g.country+' · '+g.region+'</small><h2>'+g.name+'</h2><small>'+g.english+'</small><p>'+g.description+'</p>'+
    link(g.url1||g.url,g.source)+(world?.sighted()?'<hr><h2>'+t('蜻蜓','Dragonfly')+'</h2><p>'+t('蜻蜓是模拟生物，标本记录未载伴生动物。','The dragonfly is simulated. The specimen record contains no wildlife data.')+'</p>':'')+
    '<hr><small>'+t('林间漫游','Getting around')+'</small><p>'+t('用 W A S D 或摇杆行走，拖动或按 Q、E 环视。滚轮或双击拉近视角。按 F 随蝶漫游，按 R 回到起点。','Walk with WASD or the joystick. Drag or press Q and E to turn. Scroll or double-tap to zoom. Press F to follow the butterfly or R to return to the trailhead.')+'</p>')
}
$('sources').onclick=()=>showSheet('<small>'+t('世界竹林','Bamboo Atlas')+'</small><h2>'+t('数据说明','Data and sources')+'</h2>'+
  '<p>'+t('蓝色圆标为六大洲的 23 处竹林、保护区和竹园。点击地点可查阅来源并进入模拟场景。画面不代表实地测绘结果。','Blue markers represent 23 groves, reserves and gardens on six continents. Select a site to view its source or visit a simulated landscape. These scenes are artistic interpretations.')+'</p>'+
  '<p>'+t('橙色圆点为 14,438 条木本竹馆藏标本记录。同一坐标可能有多条记录，部分采集时间很早。点击可查看竹属与采集年份，或按竹类分组与位置生成模拟竹林。','Orange dots represent 14,438 historical woody bamboo records. Multiple specimens can share a location. Select one to see its genus and collection year or explore a simulated habitat.')+'</p>'+
  '<p>'+t('绿色区域为三类木本竹预测分布的并集，网格分辨率为 5 角分。预测可能遗漏非洲、印度及亚马孙的竹林。图中无法据此确定现存林地边界或面积。','Green combines the predicted ranges of three woody bamboo groups on a five arc-minute grid. Coverage may be incomplete in Africa, India and Amazonia. These models cannot establish present forest boundaries or area.')+'</p>'+
  '<small>'+link('https://doi.org/10.3897/BDJ.13.e153436','Christopher D. Tyrrell (2025)')+' · '+link('https://doi.org/10.3897/BDJ.13.e153436.suppl3',t('标本数据','Specimens'))+' · '+link('https://doi.org/10.3897/BDJ.13.e153436.suppl4',t('模型栅格','Model grids'))+' · '+link('https://doi.org/10.15468/dl.u9wq7c','GBIF')+' · '+link('https://opendatacommons.org/licenses/by/1-0/','ODC-By 1.0')+'</small><hr>'+
  '<p>'+t('动物参考当地或周边地区的记录。停步看清动物后，可在札记中回看。三地物候及动物反应为模拟。图绘为 AI 生成的艺术示意，不能单独用于物种鉴定。标本模拟使用通用的蜻蜓和蝴蝶，不推断采集地的动物分布。','Wildlife is based on records from each site or its region. Stop to observe wildlife and save a sighting. Seasonal changes and animal responses are simulated. AI illustrations are interpretive and unsuitable for identification. Butterflies and dragonflies in specimen simulations are generic.')+'</p>'+
  '<small>'+t('地表纹理来自 Poly Haven，地理边界来自 Natural Earth。地球影像来自 NASA Earth Observatory 的 ','Terrain textures by Poly Haven. Boundaries by Natural Earth. Colour-graded imagery from NASA Earth Observatory · ')+link('https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/','Blue Marble')+' · '+link('https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/','Black Marble')+' · '+link('https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/',t('全球云层','Global clouds'))+t('。光影与轨道为艺术效果。','. Lighting and orbit are artistic effects.')+'</small>')
function route(){
  const url=new URL(location.href)
  if(current>0)url.searchParams.set('site',current)
  else url.searchParams.delete('site')
  if(current<0)url.searchParams.set('specimen',data.points[-current-1][5])
  else url.searchParams.delete('specimen')
  if(preset)url.searchParams.set('time',preset)
  else url.searchParams.delete('time')
  if(phase)url.searchParams.set('phase',phase)
  else url.searchParams.delete('phase')
  return url
}
function setPhase(index){
  phase=index
  world.phaseAt(phase)
  study.reset()
  history.replaceState(null,'',route())
}
$('language').onclick=()=>{
  const url=route()
  url.searchParams.set('lang',isEN?'zh':'en')
  location.assign(url)
}
function setTrack(id){
  $('trackTitle').textContent=t('当前配乐 · ','Music · ')+tracks[id]
}
function syncSite(g){
  const zone=region(current,g)
  sceneSound(zone,types[current]||'dragonfly',current)
  setTrack(mapDialog.open?5:zone)
}
function go(index,record={}){
  book.hideTrace()
  world?.endStudy()
  current=index
  phase=studies[index]&&record.phase===1?1:0
  if(phases[record.time])setTime(record.time)
  $('fieldTrip').hidden=true
  const g=index<0?specimen(data,-index-1):groves[index]
  $('node').hidden=$('observing').hidden=true
  $('poster').hidden=index<0
  if(index>=0)$('poster').src=index===0&&!$('stage').classList.contains('still')?'lite/0.webp':'views/'+index+'.webp'
  $('place').classList.toggle('latin',index<0)
  $('region').textContent=g.country+' · '+g.region
  $('coords').textContent=coord(g.lat,g.lon)
  $('name').textContent=g.name
  $('place').classList.toggle('long',g.name.length>(isEN?21:6))
  $('stage').classList.remove('ready')
  mapDialog.close()
  syncSite(g)
  history.replaceState(null,'',route())
  if(world)requestAnimationFrame(()=>{
    if(current!==index)return
    world.enter(index,g,phase)
    study.reset()
    if(studies[index]?.items[record.kind])study.look(record.kind)
  })
}
function select({kind,index}){
  lockSound()
  const close='<button class="circle close" aria-label="'+t('关闭资料','Close details')+'">'+icon('close')+'</button>'
  card.dataset.kind=kind;card.dataset.index=index
  card.hidden=false
  if(kind==='grove'){
    const g=groves[index]
    document.querySelectorAll('#results [data-site]').forEach(btn=>btn.classList.toggle('chosen',+btn.dataset.site===index))
    card.innerHTML=close+'<small>'+g.country+' · '+g.region+'</small><h2>'+g.name+'</h2><p>'+g.description+'</p><div class="foot"><button class="visit">'+t('进入竹林','Enter grove')+'</button><button class="toBook">'+t('查阅地志','Field guide')+'</button>'+link(g.url1||g.url,t('地点资料','Source'))+'</div>'
    card.querySelector('.visit').onclick=()=>go(index)
    card.querySelector('.toBook').onclick=()=>book.site(index)
  }else{
    const [x,y,c,genus,year,id,iso,uncertainty]=data.points[index]
    const country=countryName(iso)
    const nearby=data.points.filter(p=>p[0]===x&&p[1]===y)
    card.innerHTML=close+'<small>'+t('馆藏标本','Specimen')+' · '+country+'</small><h2><i>'+genus+'</i></h2><p>'+groupName(data,c)+' · '+(year?t(year+' 年采集','Collected in '+year):t('采集年份未知','Year unknown'))+'<br>'+coord(y,x)+(uncertainty?t(' · 误差约 '+uncertainty+' 米',' · ±'+uncertainty+' m'):'')+'</p><div class="foot">'+(world?'<button class="visit">'+t('模拟漫游','Simulate')+'</button>':'')+link('https://www.gbif.org/occurrence/'+id,t('标本记录','GBIF record'))+(nearby.length>1?'<button class="next">'+t('同点下一条','Next at site')+' ('+nearby.length+')</button>':'')+'</div>'
    if(world)card.querySelector('.visit').onclick=()=>go(-index-1)
    const entry=book.genus(genus)
    if(entry){
      const b=document.createElement('button')
      b.className='toBook';b.textContent=t('同属竹谱','Related bamboo')
      b.onclick=()=>book.plant(entry)
      card.querySelector('.foot').append(b)
    }
    const next=card.querySelector('.next')
    if(next)next.onclick=()=>select({kind,index:data.points.indexOf(nearby[(nearby.indexOf(data.points[index])+1)%nearby.length])})
  }
  card.querySelector('.close').onclick=()=>card.hidden=true
  card.scrollTop=0
}
const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
let searchTerms=[],specimenTerms
function indexSites(){
  return groves.map((g,i)=>{
    const terms=[g.english]
    for(const entry of [g,animals[i],...plants.filter(p=>p.places.includes(i))]){
      terms.push(entry.latin)
      for(const item of [entry.zh,entry.en]){
        terms.push(item.name,item.country,item.region,item.continent,item.kind,item.alias,item.searchAliases)
      }
    }
    return normalize(terms.join(' '))
  })
}
function results(){
  const query=normalize($('query').value.trim())
  const list=$('results');list.replaceChildren()
  groves.forEach((g,i)=>{
    if(!searchTerms[i].includes(query))return
    const btn=document.createElement('button')
    btn.dataset.site=i
    if(i===current)btn.className='chosen'
    const position=i%5*25+'% '+Math.floor(i/5)*25+'%'
    btn.innerHTML='<i aria-hidden="true" class="siteView" style="background-position:'+position+'"></i><span>'+g.name+'<small>'+g.country+' · '+g.kind+'</small></span>'
    btn.onclick=()=>{
      if(atlas)atlas.focus('grove',i)
      select({kind:'grove',index:i})
      list.querySelector('.chosen')?.classList.remove('chosen');btn.className='chosen'
    }
    list.append(btn)
  })
  const total=list.children.length
  $('count').hidden=!query
  $('count').textContent=t('精选地点 · ','Groves · ')+total
  if(!query||!data)return
  const matches=[]
  specimenTerms??=data.points.map(p=>normalize([p[3],countryName(p[6],true),countryName(p[6],false),p[5]].join(' ')))
  specimenTerms.forEach((terms,i)=>{
    if(terms.includes(query))matches.push(i)
  })
  $('count').textContent+=t('　馆藏标本 · ','　Specimens · ')+matches.length
  if(!matches.length&&!total)$('count').textContent=t('暂无结果，可试试地名、动物名或竹属学名','No results. Try a place, animal or genus.')
  let start=0
  function more(){
    for(const idx of matches.slice(start,start+36)){
      const g=specimen(data,idx),p=data.points[idx]
      const b=document.createElement('button')
      b.className='specimen'
      b.innerHTML='<span><i>'+g.name+'</i><small>'+g.country+' · '+(p[4]||t('年份未知','Unknown year'))+' · GBIF '+p[5]+'</small></span>'
      b.onclick=()=>{
        if($('points').getAttribute('aria-pressed')==='false')$('points').click()
        atlas?.focus('point',idx)
        select({kind:'point',index:idx})
        list.querySelector('.chosen')?.classList.remove('chosen')
        b.classList.add('chosen')
      }
      list.append(b)
    }
    start+=36
    if(start<matches.length){
      const next=document.createElement('button')
      next.textContent=t('更多标本','More specimens')
      next.onclick=()=>{next.remove();more()}
      list.append(next)
    }
  }
  more()
}
$('query').oninput=results
let mapLoad
mapDialog.addEventListener('close',()=>{
  orbitSound(false)
  const g=current<0?specimen(data,-current-1):groves[current]
  setTrack(region(current,g))
})
$('showMap').onclick=()=>showMap()
async function showMap(filter='',target=null){
  toggleTimes(false)
  auto=false
  world?.follow(false)
  if(!mapDialog.open)mapDialog.showModal()
  orbitSound(true)
  setTrack(5)
  $('query').value=filter
  results()
  card.hidden=true
  function position(){
    atlas.resize()
    if(target!==null){
      atlas.focus('grove',target)
      select({kind:'grove',index:target})
      $('results').querySelector('.chosen')?.scrollIntoView({block:'nearest'})
    }else atlas.fit()
    if(filter&&$('points').getAttribute('aria-pressed')==='false')$('points').click()
  }
  if(atlas){position();return}
  mapLoad??=Promise.all([get('world.json'),data||get('area-data.json')]).then(async([geo,records])=>{
    data=records
    return makeAtlas($('map'),geo,groves,data,select)
  })
  try{
    atlas=await mapLoad
    $('mapLoading').hidden=true
    if(!card.hidden&&card.dataset.kind==='grove')atlas.focus('grove',+card.dataset.index)
    if($('query').value)results()
    if(target!==null)position()
    $('plusBtn').onclick=()=>atlas.zoom(1.65)
    $('minusBtn').onclick=()=>atlas.zoom(1/1.65)
    $('fit').onclick=()=>{card.hidden=true;atlas.fit()}
    for(const key of ['range','points'])$(key).onclick=()=>{
      const on=$(key).getAttribute('aria-pressed')!=='true'
      $(key).setAttribute('aria-pressed',on)
      atlas.layer(key,on)
      if(!on&&key==='points'&&card.dataset.kind==='point')card.hidden=true
    }
  }catch(err){
    mapLoad=null
    if($('query').value)results()
    $('mapLoading').textContent=t('地球影像未能载入，可从列表进入竹林','Earth imagery unavailable. Choose a grove from the list.')
    console.error(err)
  }
}
addEventListener('resize',()=>atlas?.resize())
const phases=t(['晨光','正午','黄昏','月夜'],['Dawn','Noon','Dusk','Moonlight']),symbols=['dawn','sun','dusk','moon']
function setTime(index){
  preset=index
  if(book)history.replaceState(null,'',route())
  world?.lightAt(index)
  hour(index)
  $('poster').style.filter=['none','brightness(1.12) saturate(1.1)','sepia(.55) saturate(1.36) brightness(.87)','brightness(.43) sepia(.6) hue-rotate(145deg) saturate(1.3)'][index]
  $('time').querySelector('span').textContent=phases[index]
  $('time').querySelector('use').setAttribute('href','#'+symbols[index])
  $('time').setAttribute('aria-label',t('光照 · ','Light · ')+phases[index])
  Array.from($('times').children).forEach((b,i)=>b.classList.toggle('chosen',i===index))
  toggleTimes(false)
}
function toggleTimes(on){
  $('times').hidden=!on
  $('time').setAttribute('aria-expanded',on)
}
phases.forEach((name,i)=>{
  const b=document.createElement('button')
  b.innerHTML=icon(symbols[i])+name
  b.onclick=()=>setTime(i)
  $('times').append(b)
})
setTime([1,2,3].includes(+params.get('time'))?+params.get('time'):0)
$('time').onclick=()=>toggleTimes($('times').hidden)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#times,#time'))toggleTimes(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')toggleTimes(false)
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='KeyH'&&!$('fieldTrip').hidden&&$('lens').hidden&&!document.querySelector('dialog[open]'))$('fieldTrip').click()
  if(e.code==='KeyB'&&!document.querySelector('dialog[open]'))$('openBook').click()
  if(e.code==='KeyJ'&&!document.querySelector('dialog[open]'))book?.journal()
  if(e.code==='KeyM'&&!document.querySelector('dialog[open]'))$('showMap').click()
})
function toggleButton(id,on,icons,labels){
  const b=$(id),n=+on
  b.querySelector('use').setAttribute('href','#'+icons[n])
  b.setAttribute('aria-label',labels[n]);b.title=labels[n]
}
let fx=0,music=0,lastFx=75,lastMusic=58,previous=[75,58]
async function applyVolume(a,b){
  if(!a&&!b&&(fx||music))previous=[fx,music]
  fx=a;music=b
  if(fx)lastFx=fx
  if(music)lastMusic=music
  const on=!!(fx||music)
  for(const btn of document.querySelectorAll('.audio')){
    btn.setAttribute('aria-pressed',on)
    btn.title=on?t('关闭声音','Mute'):t('开启声音','Sound on')
    btn.setAttribute('aria-label',btn.title)
    btn.querySelector('span').textContent=btn.title
    btn.querySelector('use').setAttribute('href',on?'#wave':'#mute')
  }
  for(const [id,v] of [['fx',a],['music',b]]){
    $(id+'Vol').value=v
    $(id+'Text').textContent=v
    $(id+'Toggle').setAttribute('aria-pressed',!!v)
  }
  try{await volume(a/100,b/100)}catch(e){notice(t('声音加载失败，请重新开启','Audio unavailable. Try turning sound on again.'))}
}
for(const b of document.querySelectorAll('.audio'))b.onclick=()=>fx||music?applyVolume(0,0):applyVolume(...previous)
for(const b of document.querySelectorAll('.mix'))b.onclick=()=>$('mixer').showModal()
$('fxVol').oninput=e=>applyVolume(+e.target.value,music)
$('musicVol').oninput=e=>applyVolume(fx,+e.target.value)
$('fxToggle').onclick=()=>applyVolume(fx?0:lastFx,music)
$('musicToggle').onclick=()=>applyVolume(fx,music?0:lastMusic)
$('soundCredit').onclick=()=>{
  showSheet('<h2>'+t('音乐与录音','Music and recordings')+'</h2><p>'+t('六段配乐使用合成声部和 ','The six tracks use synthesised sounds and CC0 samples from ')+link('https://versilian-studios.com/vsco-community/','Versilian Studios · VSCO 2 CE')+t(' 的 CC0 单音采样。','.')+'</p><p>'+t('环境声包含两份公有领域录音。','Public domain field recordings · ')+link('https://commons.wikimedia.org/wiki/File:Birdsong_mild_sunny_day.ogg','stephan · Birdsong')+' · '+link('https://commons.wikimedia.org/wiki/File:Birds_forest.ogg','barracuda1983 · Birds forest')+'</p><p>'+t('以下为同种动物的录音节选，录制地点与林中场景可能不同。其他动物配有合成动作音效。','Animal recordings may come from other locations. Movement effects are synthesised.')+'</p>'+
    credits.map(c=>'<hr><b>'+t(c.title,animals[types.indexOf(c.file.split('.')[0])]?.name||c.title)+'</b><br>'+link(c.source,c.original)+'<br><small>'+c.author+' · '+link(c.licenseUrl,c.license)+'<br>'+t(c.changes,'Excerpted, filtered, '+(c.changes.includes('降噪')?'denoised, ':'')+'faded, levelled and converted to MP3.')+'</small>').join(''))
}
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=async()=>{
  try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}
  catch{notice(t('当前窗口不支持全屏','Full screen is unavailable here.'))}
}
document.onfullscreenchange=()=>toggleButton('full',!!document.fullscreenElement,['expand','shrink'],t(['全屏','退出全屏'],['Full screen','Exit full screen']))
let auto=false
$('follow').onclick=()=>{
  auto=!auto
  notice(auto?t('竹林就绪后将随蝶出发','Your walk will start once the grove is ready.'):t('已取消随蝶漫游','Walk cancelled.'))
}
$('showMap').disabled=$('openBook').disabled=true
async function start(){
  const [flora,texts,recordings,places,wildlife,english]=await Promise.all([
    get('folio/plants.json'),get('folio/classics.json'),get('calls/credits.json').catch(()=>[]),
    get('groves.json'),get('wildlife.json'),get('english.json')
  ])
  const localize=(collection,key)=>collection.map((zh,i)=>{
    const en=english[key][i]
    return {...zh,...(isEN?en:{}),zh,en}
  })
  plants=localize(flora,'plants')
  groves=localize(places,'groves')
  animals=localize(wildlife,'animals')
  const classics=localize(texts,'classics')
  credits=recordings
  searchTerms=indexSites()
  book=makeBook({studies,plants,classics,credits,groves,animals,go,map:showMap,here:()=>current,icon,link,coord,notice,isEN,setTime})
  $('openBook').onclick=()=>{
    toggleTimes(false)
    const entry=current<0&&book.genus(data.points[-current-1][3])
    if(entry)book.plant(entry)
    else book.open()
  }
  $('node').onclick=()=>{
    if(studies[current])return study.look(world.marker(),true)
    const c=classics[0],other=current===0?3:0
    const plate=new Image()
    plate.src='folio/bp1.webp'
    showSheet('<div class="nodeLeaf"><small>'+t('李时珍 · 《本草纲目》卷三十七','Li Shizhen · Compendium of Materia Medica, vol. 37')+'</small>'+
      '<blockquote lang="zh-CN">'+c.zh.quote+'</blockquote>'+(isEN?'<p>'+c.quote+'</p>':'')+
      '<p>'+c.gist+'</p><div><button id="readNode">'+icon('book')+t('读原文','Read entry')+'</button>'+
      '<button id="compare">'+icon('pin')+groves[other].name+' ↗</button></div></div>')
    $('readNode').onclick=()=>{sheet.close();book.classic(0)}
    $('compare').onclick=()=>{sheet.close();go(other)}
  }
  const readLink=()=>{if(location.hash.startsWith('#book/'))book.direct(location.hash.slice(6))}
  addEventListener('hashchange',readLink)
  $('compendium').addEventListener('close',()=>{
    if(location.hash.startsWith('#book/'))history.replaceState(null,'',location.pathname+location.search)
  })
  const site=+params.get('site')
  go(Number.isInteger(site)&&groves[site]?site:0,{phase:+params.get('phase')})
  $('showMap').disabled=$('openBook').disabled=false
  readLink()
  try{
    const {walk}=await import('./walk.js')
    world=await walk(notice,(i,behavior)=>book.discover(i,{time:preset,phase:studies[i]?phase:undefined,behavior}),studies)
    study=makeStudy({classics,book,go,world,icon,here:()=>current,time:()=>preset,phase:()=>phase,setPhase})
    world.enter(current,groves[current],phase)
    study.reset()
    world.lightAt(preset)
    if(auto)world.follow(true)
    if(params.has('specimen')){
      const initial=current
      data??=await get('area-data.json').catch(()=>null)
      const i=data?.points.findIndex(p=>String(p[5])===params.get('specimen'))
      if(i>=0&&current===initial)go(-i-1)
    }
  }catch(err){
    console.warn(err)
    world=null
    $('fieldTrip').hidden=true
    $('stage').classList.add('still')
    $('stick').hidden=$('hints').hidden=$('compass').hidden=true
    $('poster').src='views/'+current+'.webp'
    $('follow').querySelector('span').textContent=t('下一处竹林','Next grove')
    $('follow').querySelector('use').setAttribute('href','#pin')
    $('follow').onclick=()=>go((current+1)%groves.length)
    notice(t('此设备已切换到静态图览，仍可切换地点、查阅纲目。','Still view. You can browse groves, the map and the field guide.'))
  }
}
start().catch(err=>{
  console.error(err)
  showSheet('<p>'+t('竹林资料未能载入，请检查网络后重试。','The field guide could not load. Please check your connection.')+'</p><button id="retry">'+t('重试','Try again')+'</button>')
  $('retry').onclick=()=>location.reload()
})
