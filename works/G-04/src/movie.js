import {Vector3} from 'three';
import {$,button,press,icon} from '../shared/ui.js';
import {debrief} from './debrief.js';
import {windows,tones,shops} from './shops.js';
import {phase,clamp} from './game.js';
const acts={ride:'认路',watch:'落帘',flight:'过江',return:'归途',swap:'换窗',review:'复演',ending:'记录'};
export const stamp=t=>[Math.floor(t/60),Math.floor(t)%60].map(x=>String(x).padStart(2,'0')).join(':');
export function movie(story,a){
  const pins=windows.map((p,i)=>{
    const el=button('',()=>a.choose(story.time<130?'blind':'swap',i),shops[i]);
    el.style.setProperty('--tint','#'+tones[i].toString(16).padStart(6,'0'));
    el.dataset.id=i;el.innerHTML='<b>0'+(i+1)+'</b><span></span><i></i>';
    $('pins').append(el);return el
  });
  const btns=$('actBtns');let old='',result='';
  function action(text,fn,active,go=false){
    const b=button(text,fn);
    if(active!=null)press(b,active);
    if(go)b.className='go';btns.append(b);return b
  }
  $('max').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{a.warn('浏览器不支持全屏，可使用系统全屏快捷键')}
  };
  $('demo').onclick=a.demo;
  $('begin').onclick=()=>a.start();
  $('continue').onclick=()=>a.file('replay');
  $('freeze').onclick=a.toggle;$('editor').onclick=a.edit;
  $('mute').onclick=a.sound;$('again').onclick=()=>a.start();
  $('review').onclick=a.replay;$('download').onclick=a.save;$('audit').onclick=a.edit;
  $('next').onclick=a.next;
  function draw(cam,pair,k,ui,run){
    const t=story.time,s=story.state,act=phase(t),title=ui.title,end=act==='ending';
    const watching=story.until===21600;
    $('veil').classList.toggle('movieBars',watching);
    const picking=!title&&(!watching||t<58||t>=130)&&((act==='watch'&&t>=46)||(act==='swap'));
    $('screenTitle').hidden=!title;
    for(const id of ['progress','cutInfo','caption','next'])$(id).hidden=title||end;
    $('freeze').hidden=title;$('results').hidden=!end;$('deck').hidden=end;
    if(title){$('pins').hidden=true;result='';return}
    const key=[act,watching,run,s.mark,s.a.join(''),s.b.join(''),s.remove,s.side,ui.shot,t<12,t<27,t<46,t<165].join('/');
    if(key!==old){
      $('numeral').textContent=['I','II','III','III','IV','IV','V'][Object.keys(acts).indexOf(act)];
      $('act').textContent=acts[act];icon($('freeze'),run?'pause':'play');
      $('next').textContent=t<12?'靠近路口  ›':t<35?'升到屋顶  ›':t<46?'开始值夜  ›':t<80?'随群过江  ›':t<110?'回到车上  ›':t<130?'换窗  ›':t<145?'复演  ›':t<165?'回看归途  ›':'结算  ›';
      old=key;btns.replaceChildren();
      if(!watching&&t<35){
        if(t<27){
          for(const [side,label] of [[-1,'向左靠'],[0,'回中'],[1,'向右靠']])action(label,()=>a.choose('lane',side),s.side===side)
        }
        if(t>=12){
          for(const m of [1,2])action('记住第'+(m===1?'一':'二')+'路口',()=>a.choose('mark',m),s.mark===m);
          if(s.mark&&t>=27)action('抬头看 ↑',()=>a.jump(35),null,true)
        }
      }
      if(!watching&&picking){
        if(t<80?s.a.length===3:s.b.length===3)action(t<80?'跟随鸟群  →':'重过一次江  →',a.next,null,true);
      }
      if(!watching&&(act==='flight'||act==='review'&&t<165)){
        for(const [shot,label] of [['auto','导演'],['bird','随飞'],['portrait','迎面'],['above','俯瞰']])action(label,()=>ui.shot=shot,ui.shot===shot)
      }
    }
    $('track').style.width=(100*t/180)+'%';$('stamp').textContent=stamp(t);
    $('pins').hidden=!picking;
    if(picking){
      const rect=$('viewport').getBoundingClientRect();
      pins.forEach((el,i)=>{
        el.disabled=watching;
        const off=t<80?s.a.includes(i):s.b.length?s.b.includes(i):s.a.includes(i)&&i!==s.remove;
        const v=new Vector3(...windows[i]).project(cam),x=(1+v.x)*rect.width/2;
        el.style.left=x+'px';el.style.top=((1-v.y)*rect.height/2)+'px';
        const label=el.children[1];
        label.textContent=(rect.width<540?['面馆','药房','照相','洗衣','书店','修理'][i]:shops[i])+(off?' · 暗':'');
        el.style.setProperty('--size',Math.max(4,Math.min(rect.width*.065,Math.min(x,rect.width-x)-el.offsetWidth-7))+'px');
        press(el,off);el.setAttribute('aria-label',shops[i]+(off?'已落帘':'开灯'));
      })
    }
    const name=s.mark?'已记下第'+s.mark+'个路口 · 可以重新选择':'按铃记住你认为该左转的路口';
    const subtitles=t<6?['末班渡船刚靠岸。','手机没电了。沿街自动骑行，用 A / D 或下方按钮变道。']:
      t<12?['“看见洗衣店的圆窗，就往左转。”','穿过两处街口，记下你的选择。']:
      t<21?['第一处街口。',name]:t<35?['第二处街口。圆窗还亮着。',name]:
      t<46?['抬头。迁徙的夜晚开始了。','你现在是这条街的值夜人。']:
      t<80?['为三扇窗落帘。还要留住那一圈白光吗？','已落 '+s.a.length+' / 3　·　点击窗名或按 1–6 切换　·　'+(k.wind===0?'无横风':k.wind>0?'风向东 →':'← 风向西')]:
      t<110?['从另一双眼睛看这条街。','首夜  A　 /　同一阵风，一群向北飞的鸟。']:
      t<130?['如果你是回家的那个人呢？',pair[0].ride.events[+(t-110>=pair[0].ride.events[1].time)].text]:
      t<145?['只换一扇窗。',s.remove<0?'先点一扇暗窗，重新点亮它。':s.b.length?'换窗已完成。风、起点与路口记忆不变。':'再选原先亮着的另一扇窗落帘。']:
      t<165?['再过一次江。','次夜  B　 /　重看同一群鸟。']:
      t<180?['回到车把上。',pair[1].ride.events[+((t-165)*4/3>=pair[1].ride.events[1].time)].text]:['',''];
    $('line').textContent=subtitles[0];$('subline').textContent=subtitles[1];
    if(watching){
      $('act').textContent='放映 · '+acts[act];
      $('line').textContent=t<7?'末班渡船靠了岸。':t<17?'“看见洗衣店的圆窗，就往左转。”':t<26?'我把路口记在心里。':'';
      if(t>=46&&t<58)$('line').textContent='三扇窗，慢慢暗下来。';
      if(t>=70&&t<76)$('line').textContent='水面上，另一群旅人正在向北。';
      if(t>=110&&t<130)$('line').textContent=pair[0].ride.events[1].text;
      if(t>=130&&t<145)$('line').textContent='重来一次，只换一扇窗。';
      if(t>=165&&t<180)$('line').textContent=pair[1].ride.events[1].text;
      $('subline').textContent=''
    }
    if(!run&&!end)$('subline').textContent+='　·　已暂停';
    if(end){
      const id=JSON.stringify([story.events,k]);
      if(result!==id){
        debrief($('report'),...pair,k,a.export());$('results').scrollTop=0;result=id
      }
    }else result=''
  }
  return draw
}
