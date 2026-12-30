import {t} from './locale.js'

export const studies={
  0:{place:t('安吉','Anji'),plant:0,phases:t(['春笋','成竹'],['Shoots','Canes']),
    theme:t('一根竹的春天','The making of a cane'),
    intro:t('从一片笋衣看起，等青秆露出来，再循着细枝往回找。','Start with the sheath. When the green stem shows, trace a slender branch back to its source.'),
    items:{
      sheath:{classic:3,title:t('笋衣离身','Sheaths fall'),label:t('细看笋衣','Sheaths'),
        question:t('笋拔节以后，褐色的外衣去了哪里？','Where do the brown sheaths go as the shoot grows?'),
        watch:t(['看笋尖往下，一层层斑驳的箨交叠着，护住嫩笋。','青秆露出了节环。往竹脚下找，脱落的箨还带着弧度。'],['From the tip down, mottled sheaths overlap around the shoot.','Rings show on the green stem. The cast-off sheaths still curl at its foot.']),
        note:t('箨（tuò）就是笋衣。毛竹拔节时，箨逐渐脱落，秆上留下一圈圈箨环。','The sheaths protect a tender shoot. As moso bamboo grows, they fall away and leave rings on its stem.')},
      joint:{classic:0,title:t('循枝寻节','Back to the node'),label:t('观察竹节','Bamboo node'),
        question:t('沿细枝往回看，它从哪里长出来？','Trace a twig back to the stem. Where does it join?'),
        watch:t(['从叶尖往回看，细枝的根部正抵着一圈隆起的竹节。','看看竹节的上下。两节之间那一段平滑的青秆，叫作节间。'],['Follow the leaves inward. The twig joins a raised ring on the stem.','Look above and below the branch. The smooth length between nodes is the internode.']),
        note:t('毛竹的枝从节上发出。隔着一段光滑的节间，才会遇到下一道节。','Moso bamboo branches at the nodes. A smooth internode separates one node from the next.')}
    }},
  2:{place:t('卧龙','Wolong'),plant:4,phases:t(['低坡出笋','高坡出笋'],['Lower slope','Upper slope']),
    theme:t('沿山追笋','Following shoots uphill'),
    intro:t('低坡的笋拔高时，坡上的嫩笋才冒头。沿着这段时差，看看林间留下的取食痕迹。','As the lower shoots grow tall, new ones emerge uphill. Compare the slopes and look for signs of feeding.'),
    items:{
      lower:{classic:2,title:t('低坡笋丛','Lower clump'),label:t('看低坡','Lower slope'),
        question:t('坡脚下，新笋怎样挨着老竹生长？','How are the new shoots spaced at the foot of the slope?'),
        watch:t(['几支细笋挤在一起。书里写的是慈竹，眼前这丛是拐棍竹。','青秆拔高，矮笋还挨在根旁。看它们之间的空隙有多窄。'],['Several shoots crowd together. Li described a different bamboo. Here the clump is Fargesia robusta.','Short shoots still cluster at the feet of taller green canes. Notice how little space separates them.']),
        note:t('《纲目》写慈竹时留意到成丛的长法。用同样的眼光看卧龙，拐棍竹的新笋也挤在一处。','Li described clumps in another bamboo. The same way of looking reveals how closely Fargesia robusta shoots grow here.')},
      upper:{classic:4,title:t('高坡笋迹','Uphill signs'),label:t('寻笋迹','Shoot tips'),
        question:t('坡上的笋，什么时候才长高？','When do the uphill shoots grow tall?'),
        watch:t(['这边的笋还矮。看浅色断口旁，新笋刚刚探出地面。','高处的嫩笋长起来了。留意笋旁高低不齐的浅色茬口。'],['The shoots here are short. Look for fresh tips beside the pale stumps.','The upper shoots have grown. Notice the pale, uneven stumps beside them.']),
        note:t('《纲目》从笋指回竹。卧龙野外研究记录到，随着低坡竹笋长高变硬，大熊猫会往更高处寻找嫩笋。','Li links shoots to their parent bamboo. In Wolong, researchers tracked pandas moving uphill as lower shoots grew tall and tough.')}
    }},
  11:{place:t('马达加斯加','Madagascar'),plant:8,phases:t(['雨季','少雨季'],['Rainy','Drier']),
    theme:t('笋也长在半空','Shoots in the canopy'),
    intro:t('拉努马法纳雨林里，金竹狐猴寻找嫩芽时，脚下和头顶都有线索。借古书的看法，读一株马达加斯加的竹。','In Ranomafana, golden bamboo lemurs can find tender growth on two levels. Borrow a way of looking from a Chinese text and try it on a Malagasy bamboo.'),
    items:{
      ground:{classic:3,title:t('雨林地笋','Ground shoots'),label:t('寻地笋','Ground shoots'),
        question:t('雨水浸透林地，哪一层护着新笋？','What shelters a new shoot against the rain?'),
        watch:t(['俯身细看，深褐色的笋箨层层相叠，外面覆着短硬毛。','一支新竹已经拔节。顺着它往下看，身旁还有未展开的笋。'],['Look close. Short bristles cover overlapping dark brown sheaths.','Follow the lengthening cane down. A tightly folded shoot still stands beside it.']),
        note:t('这里的地笋从地下茎长出，褐色的箨上有硬毛。借《纲目》里的“箨”来观察，竹种以当地研究为准。','Ground shoots emerge from rhizomes and bear bristly sheaths. Li supplies the term for sheath, while local research identifies the bamboo.')},
      bud:{classic:0,title:t('枝头新芽','Branch shoots'),label:t('仰看枝芽','Branch tips'),
        question:t('抬头看，枝上也有笋吗？','Look up. Can you spot a shoot on the branch?'),
        watch:t(['沿着斜伸的细枝往上找，末端还卷着几枚嫩芽。','侧芽已经舒成叶片。再看枝顶，还有一枚未展开的芽。'],['Follow the slanting branches upward to the tips. Several buds are still curled shut.','Leaves have opened along the sides. Look for one remaining bud at the tip.']),
        note:t('狐猴竹的枝上也会发笋。拉努马法纳附近的研究曾在离地约十五米处采到枝笋，画面把它放低以便细看。','Researchers near Ranomafana found branch shoots up to 15 metres above ground. Here the branch sits lower so you can study it.')}
    }}
}

export function makeStudy({classics,book,go,world,icon,here,time,phase,setPhase}){
  const $=id=>document.getElementById(id)
  const menu=$('fieldMenu'),lens=$('lens'),trigger=$('fieldTrip')
  const cite=t('《本草纲目》','Compendium')
  const close=t('返回林间','Return to grove')
  function reset(){
    const grove=studies[here()]
    trigger.hidden=!grove
    if(!grove)return
    trigger.innerHTML=icon('groveMark')+t('观竹','Fieldwork')+' · '+grove.phases[phase()]+icon('up')
  }
  function seasons(grove){
    return '<div class="seasons">'+grove.phases.map((title,i)=>'<button data-season="'+i+'" aria-pressed="'+(phase()===i)+'">'+title+'</button>').join('')+'</div>'
  }
  function open(){
    const id=here(),grove=studies[id]
    menu.innerHTML='<button class="circle close" aria-label="'+close+'">'+icon('close')+'</button>'+
      '<div class="fieldRegions">'+Object.entries(studies).map(([i,g])=>'<button data-region="'+i+'" aria-pressed="'+(+i===id)+'">'+g.place+'</button>').join('')+'</div>'+
      '<h2 id="fieldTheme">'+grove.theme+'</h2><p>'+grove.intro+'</p>'+
      '<div class="when"><span>'+t('物候推演','Season study')+'</span>'+seasons(grove)+'</div>'+
      Object.entries(grove.items).map(([kind,item],i)=>'<button class="fieldLink" data-kind="'+kind+'"><b>'+t(['壹','贰'],['I','II'])[i]+'</b><span>'+
        item.title+(book.hasPlant(kind)?'<small>'+t('已记','Saved')+'</small>':'')+'<em>'+item.question+'</em></span>'+icon('up')+'</button>').join('')+
      '<div class="underleaf">'+icon('ink')+t('依《本草纲目》观形，物候为模拟。','Inspired by Li Shizhen. Seasons are simulated.')+'</div>'
    if(!menu.open)menu.showModal()
  }
  function look(kind,near=false){
    const id=here(),grove=studies[id],item=grove.items[kind],c=classics[item.classic]
    const other=Object.keys(grove.items).find(k=>k!==kind)
    world.focus(kind,near)
    lens.hidden=false
    lens.scrollTop=0
    lens.innerHTML='<button class="circle close" aria-label="'+close+'">'+icon('close')+'</button>'+
      '<button id="sourceLine"><span>'+cite+' · '+c.name+'</span><q lang="zh-CN">'+c.zh.quote+'</q>'+icon('book')+'</button>'+
      '<h2>'+item.question+'</h2><div class="when">'+seasons(grove)+'<p aria-live="polite"></p></div>'+
      '<div class="lensLinks"><button id="writeNote"></button><button id="plantPage">'+t('查竹谱','Bamboo guide')+'</button>'+
      '<button id="nextPoint">'+grove.items[other].title+icon('up')+'</button></div>'
    const note=$('writeNote')
    function refresh(){
      lens.querySelector('p').textContent=item.watch[phase()]
      note.innerHTML=icon('ink')+(book.hasPlant(kind)?t('查看札记','View note'):t('记入札记','Save note'))
    }
    refresh()
    lens.querySelector('.close').onclick=()=>{world.endStudy();trigger.focus({preventScroll:true})}
    $('sourceLine').onclick=()=>book.classic(item.classic)
    $('plantPage').onclick=()=>book.direct('p'+grove.plant)
    $('nextPoint').onclick=()=>look(other)
    note.onclick=()=>{
      if(book.hasPlant(kind))return book.journal(kind)
      book.recordPlant({id,kind,time:time(),phase:phase()})
      refresh()
      lens.querySelector('p').textContent=item.note
    }
    lens.querySelector('.seasons').onclick=e=>{
      const option=e.target.closest('[data-season]')
      if(!option)return
      setPhase(+option.dataset.season)
      lens.querySelectorAll('[data-season]').forEach(b=>b.setAttribute('aria-pressed',b===option))
      refresh()
    }
    lens.querySelector('.close').focus({preventScroll:true})
  }
  trigger.onclick=open
  menu.onclick=e=>{
    const b=e.target.closest('button')
    if(!b){
      if(e.target===menu){
        const box=menu.getBoundingClientRect()
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)menu.close()
      }
      return
    }
    menu.close()
    if(b.dataset.region!==undefined){
      if(+b.dataset.region!==here())go(+b.dataset.region)
    }else if(b.dataset.kind)look(b.dataset.kind)
    else if(b.dataset.season!==undefined)setPhase(+b.dataset.season)
  }
  return {reset,look}
}
