// Window index is stable across the scene, replay, control panel and city map.
// Positions are in metres in the street coordinate system, north along -Z.
export const storefronts=[
  {name:'潮生面馆',mark:'面馆',english:'NOODLE HOUSE',tint:'#ff893c',paint:'#84402e',levels:2},
  {name:'江口药房',mark:'药房',english:'RIVER PHARMACY',tint:'#68e9be',paint:'#3b735e',levels:3},
  {name:'海鸥照相馆',mark:'照相',english:'SEAGULL PHOTO',tint:'#ff5751',paint:'#883a39',levels:1},
  {name:'白帆洗衣',mark:'洗衣',english:'WHITE SAIL   /   24 H',tint:'#b6f3ff',paint:'#23758b',levels:2},
  {name:'渡口书店',mark:'书店',english:'FERRY BOOKS',tint:'#ffc476',paint:'#835137',levels:3},
  {name:'东风修理铺',mark:'修理',english:'EAST SERVICE',tint:'#77aeff',paint:'#475782',levels:2}
];
export const shops=storefronts.map(s=>s.name);
export const tones=storefronts.map(s=>parseInt(s.tint.slice(1),16));
export const windows=storefronts.map((_,i)=>[i%2?5.94:-5.94,2.35,20-20*(i>>1)]);
