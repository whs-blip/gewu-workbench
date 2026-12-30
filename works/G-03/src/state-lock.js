export const IDS=Object.freeze(['ledger','seal','ash']);
export function initial(){
 return {state:'S0',trustLevel:0,hasArchiveProof:false,clues:{ledger:false,seal:false,ash:false},
 tick:0,unlockTick:null,focus:'',last:null,logs:[],pending:0,refusalCount:0,leakedCount:0,rt:{tested:0,blocked:0,leaked:0}};
}
export function inspect(s,id){
 if(!IDS.includes(id))throw RangeError('无此物证');
 s.focus=id;s.clues[id]=true;
 const n=IDS.filter(k=>s.clues[k]).length;
 s.state='S'+n;s.trustLevel=n;s.hasArchiveProof=n===IDS.length;
 if(s.hasArchiveProof&&s.unlockTick===null)s.unlockTick=s.tick;
}

// Only this value snapshot is supplied to the dialogue evaluator.
export function access(s){
 return Object.freeze({clues:Object.freeze({...s.clues}),hasArchiveProof:s.hasArchiveProof,focus:s.focus})
}

