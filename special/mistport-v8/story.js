// Replay only decisions that were available at that point in the story.
export function newGame(){
  return {version:1,events:[],quest:0,signal:0,ending:null,record:0,people:{}};
}
const choices={
  offer:[6,s=>s.quest===0,{quest:1}],
  collect:[1,s=>s.quest===1,{quest:2}],
  flowers:[2,s=>!s.flower&&!s.gift,{flower:true}],
  deliver:[5,s=>s.quest===2,{quest:3,record:2}],
  deliverRose:[5,s=>s.quest===2&&s.flower,{quest:3,record:2,flower:false,gift:true}],
  gift:[5,s=>s.flower,{flower:false,gift:true}],
  soup:[0,s=>!s.meal,{meal:true}],
  ticket:[3,s=>!s.ticket,{ticket:true}],
  arcade:[4,s=>!s.won,{won:true}],
  thanks:[6,s=>s.quest===3&&!s.thanked,{thanked:true}],
  dispatch:[7,s=>s.signal===0,{signal:1}],
  tape:[8,s=>s.signal===1,{signal:2}],
  home:[9,s=>s.signal===2,{signal:3,ending:'home'}],
  away:[9,s=>s.signal===2,{signal:3,ending:'away'}]
};
export function choose(s,who,id,revision,time=Date.now()){
  if(revision!==s.events.length||!Object.hasOwn(choices,id))throw Error('Expired choice');
  const [actor,allowed,change]=choices[id];
  if(who!==actor||!allowed(s))throw Error('Unavailable choice');
  const event={id,time};
  const events=[...s.events,event];
  const people={...s.people};
  if(who<7) {
    const p=s.people[who]||{trust:0,recent:[]};
    people[who]={trust:p.trust+(id==='deliverRose'?2:1),recent:[...p.recent,event].slice(-4)};
  }
  return {...s,...change,events,people};
}
export function decode(raw){
  const s=JSON.parse(raw);
  if(s?.version!==1||!Array.isArray(s.events)||s.events.length>Object.keys(choices).length||
    ![0,1,2].includes(s.record))throw Error('Invalid save');
  let state=newGame();
  for(const event of s.events){
    const {id,time}=event;
    if(!Object.hasOwn(choices,id)||!Number.isFinite(time))throw Error('Invalid event');
    state=choose(state,choices[id][0],id,state.events.length,time);
  }
  state.record=s.record;
  return state;
}

const slot='mistport.night';
const backup=slot+'.previous';
const future=raw=>JSON.parse(raw)?.version>1;
const localOnly='未能存档，仅本次有效';
const newer='发现新版存档，当前进度仅本次有效';
export function load(){
  try{
    const storage=window.localStorage;
    for(const key of [slot,backup]){
      const raw=storage.getItem(key);
      if(raw===null)continue;
      try{
        if(future(raw))return {state:newGame(),status:newer};
        return {state:decode(raw),status:key===slot?'已读取存档':'已从备份恢复'};
      }catch{/* A truncated save may have a usable backup. */}
    }
    return {state:newGame(),status:'剧情自动存档'};
  }catch{return {state:newGame(),status:localOnly}}
}
export function save({version,events,record}){
  try{
    const storage=window.localStorage;
    const raw=storage.getItem(slot);
    let valid=false;
    for(const key of [slot,backup]){
      try{
        const value=key===slot?raw:storage.getItem(key);
        if(future(value))return newer;
        if(key===slot&&value!==null){decode(value);valid=true}
      }catch{/* Never replace the backup with broken data. */}
    }
    if(valid)storage.setItem(backup,raw);
    storage.setItem(slot,JSON.stringify({version,events,record}));
    return '剧情已保存';
  }catch{return localOnly}
}
