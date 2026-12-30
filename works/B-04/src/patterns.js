import plans from './pattern-data.js';
export const patternNames=['冰裂纹','海棠式','套方','万字','菱花','六角龟背','步步锦','古钱','如意云纹','八角轩窗','梅花','方胜'];
export const moduleMM=980;

// Origin at the top left. Loop 0 is the outer profile. All other loops are through cuts.
export function windowLoops(id){
 if(!Number.isInteger(id)||id<1||id>plans.length)throw new RangeError('漏窗编号应为 1 至 '+plans.length);
 return plans[id-1]
}
export function windowPaths(id){
 return windowLoops(id).map(ring=>'M '+ring.map(([x,y])=>x+' '+y).join(' L ')+' Z')
}
export function windowSVG(id){
 const paths=windowPaths(id);
 // Emit interior paths first so the plate stays registered until its outer cut.
 const order=[...paths.slice(1),paths[0]];
 const lines=order.map((d,j)=>'  <path id="'+(j===order.length-1?'outline':'hole-'+(j+1))+'" d="'+d+'"/>');
 const size=moduleMM;
 return ['<?xml version="1.0" encoding="UTF-8"?>',
   '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'mm" height="'+size+'mm" viewBox="0 0 '+size+' '+size+'">',
   '<title>'+id+' · '+patternNames[id-1]+' · 1∶1 mm</title>',
   '<desc>外轮廓与内孔均为闭合线，按线中心取形。未作刀缝补偿。</desc>',
   '<g fill="none" stroke="#161616" stroke-width="0.1" stroke-linejoin="round">',
   ...lines,'</g>','</svg>',''].join('\n')
}

