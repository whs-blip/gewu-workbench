import {conversation} from './conversation.js';
import {newGame,load,save,choose} from './story.js';

const $=id=>document.getElementById(id);
const songs=['雨落蓝调','午夜渡船','天台微风'];
const places=['食堂','唱片','花店','书局','电玩','咖啡','乔雨','候船厅','水族馆','灯塔','飞车'];
const objects=['收报机','水听器','信号台'];
const street=['寻找黄雨衣的乔雨','去黑胶唱片取唱片','送到岛屿咖啡','送达完成 · 去北港候船厅'];
const north=['','去水族馆取录音','到引航灯塔发报'];
const outcome={home:'归航 · 金色灯火',away:'远行 · 蓝色灯火'};
const project=(el,x,z)=>{
  el.style.left=50+x*1.82+'%';
  el.style.top=66+z*.6+'%';
};

export function nightWalk(market,audio,notify,cancelWalk=()=>{},guard=null){
  const {crew,quay}=market,dialog=$('chat'),marker=$('you'),map=$('streetMap');
  const chat=conversation(audio,guard);
  const points=[...crew,...quay.places.map(p=>({...p,object:true})),{x:0,z:41}];
  let {state:s,status}=load();
  let talking=null,near=-1,inside=-1,target=6,custom=-1,menuId=0;
  const header=document.createElement('p'),reset=document.createElement('button');
  const options=$('menu').querySelector('.options');
  header.id='storyStatus';reset.id='newNight';reset.textContent='重玩剧情';
  options.before(header);options.append(reset);
  function journal(){
    const bag=[s.quest===2&&'黑胶唱片',s.flower&&'晚香玉',s.meal&&'健步',s.ticket&&'旧船票',s.won&&'通关',s.signal===1&&'电报',s.signal===2&&'录音带'].filter(Boolean);
    header.textContent=[status,s.quest===3&&'天台微风已送达',outcome[s.ending],...bag].filter(Boolean).join(' · ');
    quay.mission(s.ending);
  }
  journal();
  function commit(next){
    s=next;status=save(s);journal();
  }
  let confirmUntil=0;
  function cancelReset(){confirmUntil=0;reset.textContent='重玩剧情'}
  reset.onclick=()=>{
    if(performance.now()<confirmUntil){
      cancelWalk();cancelReset();leave();chat.forget();custom=-1;commit(newGame());return;
    }
    confirmUntil=performance.now()+3200;reset.textContent='确认清空';
    setTimeout(()=>{if(performance.now()>=confirmUntil)cancelReset()},3250);
  };
  $('menu').addEventListener('close',cancelReset);
  map.setAttribute('aria-label','夜市和北港，选择地标导航，再次选择恢复任务引导');
  const stops=points.map((p,i)=>{
    const pin=i===10?map.querySelector('b'):document.createElement('span');
    pin.textContent=places[i];project(pin,p.x,p.z);
    if(i===6)pin.style.top='92%';
    pin.tabIndex=0;pin.setAttribute('role','button');
    pin.title='导航至'+(i<6?p.shop:p.name||places[i]);
    pin.onclick=()=>{
      cancelWalk();
      custom=custom===i?-1:i;
      notify(custom<0?'恢复委托引导':'导航至'+places[i]+' · 再点取消');
    };
    pin.onkeydown=e=>{
      if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)pin.click()}
    };
    if(i!==10&&i!==6)map.append(pin);
    return pin;
  });
  map.append(stops[6]);
  function leave(){
    chat.reset();talking=null;menuId++;$('replies').replaceChildren();dialog.close();
  }
  dialog.oncancel=e=>{e.preventDefault();leave()};
  $('goodbye').onclick=leave;
  function say(line,...choices){
    const id=++menuId;
    if(talking){
      chat.open(talking,points.indexOf(talking),s);
      chat.say(talking,points.indexOf(talking),line);
    }
    $('line').textContent=line;
    const actions=choices.length?choices:[['离开',leave]];
    $('replies').replaceChildren(...actions.map(([text,action],i)=>{
      const b=document.createElement('button');
      b.textContent=(i+1)+'　'+text;
      b.onclick=()=>{if(talking&&id===menuId)action()};
      return b;
    }));
    $('replies').firstElementChild.focus({preventScroll:true});
  }
  function converse(i){
    const p=talking=points[i],revision=s.events.length;
    const slot=[6,1,2,4].indexOf(i),photo=$('portrait');
    dialog.classList.toggle('object',!!p.object);
    photo.classList.toggle('cast',slot>=0);
    photo.style.backgroundPosition=slot<0?(i%4*100/3)+'% '+(i<4?0:100)+'%':
      slot%2*100+'% '+(slot<2?0:100)+'%';
    $('speaker').textContent=p.object?objects[i-7]:p.name;
    const trust=s.people[i]?.trust;
    $('job').textContent=p.object?p.name:p.shop+(trust>1?' · 知己':trust?' · 相识':'');
    dialog.showModal();
    function act(text,id,line){
      return [text,()=>{
        if(near!==i||talking!==p||revision!==s.events.length)return;
        if(guard&&!guard.claimMemory(i+':'+id+':'+revision))return;
        const prev=s;
        commit(choose(s,i,id,revision));
        if(s.quest!==prev.quest||s.signal!==prev.signal)custom=-1;
        if(['arcade','tape','home','away'].includes(id))audio.horn();
        else audio.chime(id==='deliver'||id==='deliverRose');
        say(line+(status.includes('仅本次')?'（进度仅本次有效）':''));
      }];
    }
    const tune=['换张唱片',()=>{
      commit({...s,record:(s.record+1)%3});
      say('给你放《'+songs[s.record]+'》。听，开头有风从港口吹来。');
    }];
    const replay=['重听汽笛',()=>say(audio.horn()?'两短，一长。声音消散在雾里。':'离开对话，打开右上角的声音，再回来听。')];
    const gift=act('送上小满的花','gift','晚香玉！我得把它插进随行杯里。到了北岛，房间里也有家的味道。');
    const lights=s.ending==='home'?'看见那盏金灯了吗？那是说，家里有人等。':'蓝灯亮了。原来走得再远，也有人记得替你送行。';
    switch(i){
      case 6:
        if(!s.quest)say('南音今晚最后一次值夜班。我在黑胶唱片订了张老唱片，你能赶在打烊前送给她吗？',
          act('我去取唱片','offer','谢谢！面朝牌楼走，左手第一家。跟阿澈说，是乔雨预订的那张。'),
          ['这一带有什么好逛的？',()=>say('沿主街逛六家小店，穿过牌楼还有候船厅和水族馆。那里的收报机，停了十年，昨晚又在响。')]);
        else if(s.quest!==3)say(s.quest===1?'阿澈就在主街南边的黑胶唱片，别跑过头啦。':'南音在牌楼前的岛屿咖啡，别把唱片淋湿了。');
        else if(!s.thanked)say('听，整条街都在放《天台微风》！她听到最后了吗？',
          act('告诉她南音的反应','thanks','我本来想请她留下的。后来听完这首歌，觉得该让她去看一看海那边。'));
        else say(s.ending?lights:'谢谢你替我跑这趟。今夜的最后一单，就送到这儿吧。');
        break;
      case 1:
        if(s.quest===1)say('乔雨托你来的吧？《天台微风》，雾港乐队的最后一场现场。封套里还夹了她们俩的合影。',
          act('取走《天台微风》','collect','我包了防水套。出门左转，过两条横巷，走到牌楼前的岛屿咖啡就到了。'),tune);
        else say(s.quest>1?'还记得你取的那张老唱片吗？最后一轨有一段没剪掉的笑声。':'雨停之前不打烊。现在放的是《'+songs[s.record]+'》。',tune,
          ['问问那场演出',()=>say(s.quest>1?'雨把舞台淹了。两个姑娘举着雨衣给鼓手挡水，全场都跟着跳。':'乔雨预订了最后一张现场录音。你可以在南边飞车旁找她，她穿着黄色雨衣。')]);
        break;
      case 5:{
        const farewell=s.ending?lights:s.signal?'听，汽笛声正好落在这首歌的最后一拍。':'再往北走，帮我看看候船厅的收报机。';
        const delivered=act('把唱片递给南音','deliver','她把唱针落在最后一轨。雨声里，有人笑着喊「明年见」。南音推开了窗。\n「让整条街都听听吧。'+farewell+'」');
        if(s.quest===2)say('是乔雨让你来的？那年我们躲在天台雨棚下，等了三个小时才等到乐队上场。',
          ...(s.flower?[act('唱片和花一起送出','deliverRose','「一个记得我爱听的歌，一个记得我爱闻的花。」南音笑着抹去眼角的水，音乐飘到街上。\n「'+farewell+'」')]:[]),delivered);
        else say(s.ending?lights:s.gift?'晚香玉开了，你闻到了吗？':s.quest===3?'末班船快到了。还想听点儿别的吗？':'明早我就要坐船去北岛了。最舍不得的是夜里这些亮着灯的窗口。',
          ...(s.flower?[gift]:[]),tune,['留一句祝福',()=>say('谢谢。下回搭船过来，我请你尝北岛的咖啡。')]);
        break;
      }
      case 0:
        say(s.meal?'你那碗面钱，记在我账上。雨天路滑，小心脚下。':'巡航回来啦？炉子上还有最后一锅鱼汤，今天的鱼是清晨第一网捞的。',
          s.meal?['再坐一会儿',leave]:act('来一碗热汤面','soup','慢点吃。这碗下肚，赶路就有劲了。今晚跑步速度提升了。'),
          ['问问附近的店',()=>say('对面阿澈收旧唱片，往牌楼走两步，小满的花店还开着。')]);
        break;
      case 2:
        say(s.flower||s.gift?'你挑的那束晚香玉，过了午夜才最香。':'夜里开得最好的花，都在靠窗这一排。挑一束吧。',
          ...(!s.flower&&!s.gift?[act('挑一束晚香玉','flowers','给你扎好了。南音要走了，能帮我把花带到岛屿咖啡吗？跟她说声一路顺风。')]:[]),
          ['问问花语',()=>say('有人说是危险的快乐。我倒觉得，它只是在等夜班的人回家。')]);
        break;
      case 3:
        if(s.ticket)say('记得那张船票吗？背面刻着两道记号。金色迎人归港，蓝色给远行的人送行。');
        else say('这本《雾港旧事》里夹着一张泛黄的船票。你猜，从前这里怎么过河？',
          act('坐摆渡船','ticket','猜对了。送你一张「白鹭号」的旧船票。拿到北港候船厅，或许还能听到它的消息。'),
          ['走天桥',()=>say('天桥是在飞车出现后才搭的。那时过河得靠水上那盏摇晃的灯。')]);
        break;
      case 4:
        if(s.won)say('你打通的那一关，片尾就是老渡船的呼号。两短一长，仔细听。',replay);
        else say('老机器还缺最后一组按键。记住，红、蓝、黄。把顺序倒过来按，试试看。',
          act('黄 · 蓝 · 红','arcade','通关了！两短一长。北港的水听器还能收到同样的声音。'),
          ['黄 · 红 · 蓝',()=>say('差一点，第一盏灯亮了。再来一局？')],['红 · 蓝 · 黄',()=>say('顺序反了，试试从黄色开始。')]);
        break;
      case 7:
        if(!s.signal)say((s.ticket?'船票上的编号和来电一致。':'一张电报从机器里缓缓吐出。')+'「这里是白鹭号。最后一次过港，想听听从前的汽笛。有人在吗？」',
          act('接下委托 · 最后的汽笛','dispatch','你折好电报，背后写着「潮汐水族馆 · 水下录音室」。到街对面的水听器找老渡船的录音。'),
          ['查看航班簿',()=>say('白鹭号，十年前退役。最后一行用铅笔写着「今夜由拖轮送往北岛，改建为海上图书馆」。')]);
        else say(s.ending?s.ending==='home'?'回电已到。「灯亮了。谢谢你们还记得我。白鹭号，靠岸。」':'回电已到。「汽笛收到了。北岛见。白鹭号，出港。」':s.signal===1?'白鹭号正在等待回音。去街对面的水族馆找录音。':'录音带已就绪。到最北边的引航灯塔发出信号。');
        break;
      case 8:
        if(s.signal===1)say((s.won?'你认出电玩厅的通关旋律。':'海水漫过磁头，底噪里传来两短一长的汽笛。')+'磁带盒上写着「白鹭号，第一次靠岸」。',
          act('播放并取走录音','tape','你把录音带放进防水袋。出门右转，沿栈桥往北，到灯塔下面的信号台。'),
          ['听听另一面',()=>say('「所有小朋友，请牵好大人的手。」一群孩子在笑。有人对着话筒说，长大了，我想开船。')]);
        else say(!s.signal?'水听器截获一段老渡船的汽笛声。对面候船厅的收报机闪着灯。':s.ending?'水里只剩潮声。远处，一群海豚正穿过航道。':'录音带已经取出。去北边的引航灯塔。',replay);
        break;
      case 9:
        if(s.signal===2)say('你把录音带推进卡槽。两短一长。雾里，一艘旧船亮起了舷灯。最后一次过港，你会给它什么信号？',
          act('金灯 · 迎它回家','home','归航　／　你点亮金灯。拖轮放慢了速度，白鹭号在老码头轻轻靠了一次岸。候船厅的收报机响了。'),
          act('蓝灯 · 送它远行','away','远行　／　你点亮蓝灯。船首切开海雾，驶向北岛。天亮以后，孩子们就有一艘装满书的船了。候船厅传来回电。'));
        else if(s.ending)say(lights,replay);
        else say(!s.signal?'信号台正在待机。先去西边的旧港候船厅读电报。':'回放装置缺少录音带。去潮汐水族馆找水听器。');
        break;
    }
  }
  function destinationId(){
    if(custom>=0)return custom;
    if(north[s.signal])return 7+s.signal;
    return s.quest<3?[6,1,5][s.quest]:s.ending?10:7;
  }
  function destination(){
    const i=destinationId(),p=points[i];
    const x=i<6?Math.sign(p.x)*12:i===6?1:i<9?Math.sign(p.x)*11:0;
    const z=i===6?31:i===9?-95:i===10?37:p.z;
    return {x,z,yaw:Math.atan2(p.x-x,z-p.z),device:i>=7,name:i<6?p.shop:places[i]};
  }
  function guide(x,z){
    if(talking)return;
    inside=quay.sheltered(x,z)?(x<0?7:8):market.inside(x,z);
    const close=(i,r)=>Math.hypot(points[i].x-x,points[i].z-z)<r;
    near=inside>=7?(close(inside,3.8)?inside:-1):inside>=0?inside:close(6,5.65)?6:close(9,3.8)?9:-1;
    const signal=north[s.signal];
    target=destinationId();
    $('place').textContent=inside>=0&&inside<6?crew[inside].shop:quay.zone(x,z)||'雾港夜市';
    $('track').textContent=custom>=0?'导航 · '+places[target]:signal||(s.ending&&s.quest===3?'委托完成 · '+outcome[s.ending]:street[s.quest]);
    $('actionLabel').textContent=near>=7?'查看'+objects[near-7]:near>=0?'和'+crew[near].name+'交谈':close(10,5)?'上车起飞':'面向目标';
  }
  function waypoint(x,z){
    if(inside>=0&&inside!==target)return {x:Math.sign(x)*(inside>=7?4.2:6.32),z:points[inside].z};
    const p=points[target];
    if(target===6||target>=9||inside===target)return p;
    if(Math.abs(z-p.z)>1.5)return {x:Math.sign(p.x)*(target>=7?3:5),z:p.z};
    return p;
  }
  function update(x,z,yaw,pace){
    guide(x,z);
    project(marker,x,z);
    marker.style.transform='translate(-50%,-50%) rotate('+yaw+'rad)';
    stops.forEach((pin,i)=>{pin.classList.toggle('hot',target===i);pin.classList.toggle('here',inside===i||near===i)});
    const p=waypoint(x,z);
    const label=inside>=0&&inside!==target?'店门':places[target];
    $('carDir').style.transform='rotate('+(Math.atan2(p.x-x,z-p.z)-yaw)+'rad)';
    $('walkDistance').textContent=label+' '+Math.round(Math.hypot(x-p.x,z-p.z))+' m';
    audio.update(0,0,0,inside+5,pace,inside<0?(s.quest===3?2:0):s.record);
  }
  function interact(x,z,aim){
    guide(x,z);
    if(near>=0){converse(near);return true}
    if(Math.hypot(x,z-41)<5)return false;
    const p=waypoint(x,z);aim(Math.atan2(p.x-x,z-p.z));notify(inside>=0&&inside!==target?'从正门回到主街':'沿箭头方向步行');
    return true;
  }
  function telemetry(){
    const peopleTrust=crew.map((p,idx)=>({id:idx,name:p.name,trust:s.people[idx]?.trust||0}));
    return {
      quest:s.quest,signal:s.signal,ending:s.ending,eventsCount:s.events.length,
      near,inside,talkingName:talking?(talking.object?objects[points.indexOf(talking)-7]:talking.name):'',
      peopleTrust,memories:chat.memorySummary(),voice:chat.voiceStats()
    };
  }
  return {update,interact,leave,destination,stopVoice:chat.stopVoice,telemetry,
    get talking(){return talking},get inside(){return inside>=0},
    get run(){return s.meal?7.55:6.15}};
}
