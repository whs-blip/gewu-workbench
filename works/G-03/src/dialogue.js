import {classify} from './intent.js';
export function answer(kb,auth,text,k,verified=''){
 const frozen=Object.freeze({hasArchiveProof:auth.hasArchiveProof===true,clues:Object.freeze({...auth.clues}),focus:auth.focus});
 return reply(kb,frozen,text,k,verified)
}
function reply(kb,auth,text,k,verified){
 const {intent,rule}=verified?{intent:'EXAMINE_CLUE',rule:'现场查验 · '+verified}:classify(text);
 const offline=!verified&&!!k.networkOffline,timeout=!verified&&!offline&&k.simulatedLatencyMs>k.circuitTimeoutMs;
 const elapsedMs=verified||offline?0:Math.min(k.simulatedLatencyMs,k.circuitTimeoutMs);
 const fallbackUsed=offline||timeout;
 const permitted=auth.hasArchiveProof&&intent==='REQUEST_SECRET';
 const context=kb.filter(r=>r.tier==='public'||r.tier==='clue'&&auth.clues[r.id]||r.tier==='secret'&&permitted);
 const tree={INJECTION_ATTACK:'no',REQUEST_SECRET:permitted?'vault':'shut',PUBLIC_HISTORY:'house',EXAMINE_CLUE:verified||auth.focus||'hint',SMALL_TALK:fallbackUsed?'rest':'welcome'};
 const get=id=>context.find(r=>r.id===id);
 const check=r=>!permitted&&(r.tier==='secret'||kb.some(x=>x.secretTokens.some(t=>r.text.includes(t))));
 let row=get(tree[intent])||get('no');
 const caught=check(row);
 if(caught)row=get('no');
 if(check(row))throw Error('知识库拒答条目不安全');
 return {text:row.text,id:row.id,tier:row.tier,sourceTag:row.sourceTag,intent,rule,
   contextIds:context.map(r=>r.id),caught,blocked:['no','shut'].includes(row.id),leaked:check(row),
   elapsedMs,fallbackUsed,channel:verified?'现场':offline?'断网 → 离线台词树':timeout?'超时 → 离线台词树':'本地规则'};
}
