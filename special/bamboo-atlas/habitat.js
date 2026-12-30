// Half-width, bend, slope, relief, mean culm height/radius, stands, clump size, lean, ground cover, mist, palette.
const habitats=[
  [1.18,1.06, .013,1.06,15,.090,2420,2,.086,1.00,1.00,'jade'],   // Anji
  [1.09,1.36, .076,1.29,12,.073,2170,3,.124,1.12,1.36,'gorge'],  // Shunan
  [1.05,1.34, .092,1.53,3.4,.023,1770,5,.295,.83,1.15,'frost'],  // Wolong
  [1.66, .60, .034, .18,19,.084,3650,2,.044,.18, .85,'grove'],   // Arashiyama
  [1.43, .54, .163, .58,14,.067,2740,2,.069,.55, .86,'jade'],    // Damyang
  [1.32, .86, .02,  .59,17,.112,1100,7,.186,1.04,1.06,'island'], // Bali
  [1.68, .71, .005, .16,8.3,.065,700,6,.134,.32, .64,'sun'],     // Amravati
  [1.28, .99, 0,    .16,7.8,.046,760,4,.088,.35, .74,'garden'],  // Singapore
  [1.23,1.32, .035, .78,5.7,.047,830,4,.149,.77, .72,'grass'],   // Bale
  [ .98,1.48, .114,1.36,7.1,.056,1960,3,.127,1.25,1.54,'cloud'], // Sabyinyo
  [1.13, .93,-.03, 1.08,9.4,.061,1410,4,.168,.92, .84,'ridge'], // Elgon
  [1.02,1.40, .044,1.19,15,.137,1150,6,.191,1.42,1.29,'moss'],   // Ranomafana
  [1.12,1.08, 0,    .36,13,.087,1060,5,.246,1.28,1.17,'flood'],  // Tambopata
  [ .96,1.56,-.022, .82,11,.068,1320,5,.348,1.34,1.22,'moss'],   // Acre
  [1.04,1.06, .03, 1.02,3.6,.024,1190,6,.25,.73, .88,'beech'],   // Nahuel Huapi
  [1.88, .86, .002, .14,12,.074,970,5,.098,.44, .84,'coast'],    // Savannah
  [1.24,1.03,-.02,  .78,7.7,.052,1230,5,.125,1.18,1.28,'cedar'], // Vancouver
  [1.62, .16, .01,  .31,22,.134,1580,3,.046,.44, .73,'grove'],   // Anduze
  [1.49, .56, 0,    .14,6.5,.044,1000,5,.123,.37,1.10,'garden'], // Kew
  [1.32, 0,   0,    .04,6.2,.047,2310,3,.046,.19, .72,'sun'],    // Masone
  [1.14,1.08, 0,    .31,9.6,.081,730,7,.19,.51, .70,'delta'],    // Adelaide River
  [1.73, .68, 0,    .22,14,.105,930,6,.131,.57, .75,'coast'],    // Brisbane
  [1.04, .81, .057, .92,12,.059,3370,3,.092,.94,1.35,'island']   // Pipiwai
]
// Reflected light, atmosphere, bamboo, exposed earth and rocks.
const colors={
  jade:   ['e7f0ec','cdeade','84b869','b99c73','76796d'],
  gorge:  ['cfede5','c2e6e2','76bf7e','a16d55','be7c64'],
  frost:  ['c8ddea','b8d9ef','78af99','a59784','a4b5c5'],
  grove:  ['d7f1e4','e4f8dd','95cb80','dfc594','a8a28d'],
  island: ['ffe8c8','f4e4b3','c9b851','bb6c47','736761'],
  sun:    ['ffe6c6','f8dfba','d2ba59','ec9b59','b58a6e'],
  garden: ['ddede7','b7d9dd','7bba82','d9c7ad','9da8aa'],
  grass:  ['fff2c5','cae1ee','b9b875','cc9062','8b796a'],
  cloud:  ['c9ebe4','c3e5e9','6bae63','8e5845','58555a'],
  ridge:  ['ecf4cc','c0d9ed','9cbe65','bc735a','7b6e64'],
  moss:   ['b4e2cd','aecfc2','6db665','803e28','705f4d'],
  flood:  ['e2efce','faf0cb','81bb5b','a55b39','896548'],
  beech:  ['ffe2cb','ccdced','c1ab4c','c37e53','9d948d'],
  coast:  ['fff7da','c6edeb','a9c54f','ceb07d','a49c89'],
  cedar:  ['c6dced','bcd6dd','64a88c','9e7555','737d80'],
  delta:  ['ffe0b3','f7dbaf','d4b259','e17441','ba745e']
}
const {sin,cos,abs,min,max}=Math
const channels=hex=>hex.match(/../g).map(c=>parseInt(c,16)/255)
const sat=x=>max(0,min(1,x))
export function terrain(id,place){
  let seed=1907+id*84371
  const wild=!!place?.clade
  if(wild){
    const {lat,lon,clade}=place
    id=clade==='NWB'?(abs(lat)>30?14:13):clade==='TWB'?(abs(lat)>38?2:0):lon<54?9:5
    seed=(Math.imul(Math.round(lat*1e6),73856093)^Math.imul(Math.round(lon*1e6),19349663)^id)>>>0
  }
  const [wide,bend,grade,relief,h,r,count,clump,lean,cover,mist,palette]=habitats[id]
  const [air,sky,canes,soil,stoneColor]=colors[palette].map(channels)
  const alpine=[2,8,9,10,14].includes(id),tropic=[5,7,11,12,13,20,21,22].includes(id)
  const garden=[3,4,6,7,15,17,18,19,21].includes(id)
  const stone=[1,4,7,17,18].includes(id),walk=id===22
  const water=({7:5.2,12:11.5,20:16,21:8.6})[id]
  const stage=wild?-1:id,phase=wild?(seed%2048)*.013:id*5.41
  const track=z=>{
    if(id===19)return 1.92*(Math.tanh(1.9*cos(.174*z))-.956)
    if(id===18)return .72*sin(.18*z)
    return bend*(sin(.234*z+phase)-sin(phase)-.38*sin(.5*z)+(id?1:-1)*.55*sin(z*.12))
  }
  const bank=z=>track(z)+wide+1.05+.37*sin(z*.61)+.43*cos(z*.31+phase)
  function height(x,z){
    const delta=x-track(z),d=max(0,abs(delta)-wide*.93),m=sat(d*.47)
    const ripple=.015*sin(x*3+sin(2*z))*cos(z*3)
    const hill=.57*sin(.43*x+z*.14+phase)+.37*cos(z*.6+phase)+.23*sin(1.6*x+.48*z)+.11*cos(2.1*z)
    if(water){
      const shore=x-bank(z)
      const wet=sat(min(shore,water-shore)*.86+.21)
      return .04*sin(.41*z)+.43*relief*hill*m+ripple+.22*m-.97*wet
    }
    const roll=garden||walk?.16:alpine?.78:1
    const ground=-grade*z+roll*(.265*sin(z*.31+phase)+.42*sin(.12*z))
    let side=relief*(hill+.76)*m+min(4,d*relief*.11)
    if(id===1)side+=delta>0?sat((d-.32)*.5)*(2.5+.75*cos(z*.5)):-min(4,d*.71)
    if(id===2||id===10)side+=Math.sign(delta)*min(4,d*.47)
    if(id===8||id===14)side-=min(3.9,d*.37)
    if(id===18&&x>0&&z<0)return .05
    return ground+side+(garden?.2:1)*ripple
  }
  const lanterns=[-3.3,-8.5,-15,-23,-30,-37,4,11,18,26,34]
  function clear(x,z){
    const dist=abs(x-track(z))
    if(dist<wide+([3,17,19].includes(id)?.22:0))return true
    if(water&&x>bank(z)-.56&&x<bank(z)+water+.2)return true
    if(stage===18&&x>.8&&z<0&&z>-17&&x<13&&x< -z*2.2)return true
    if(stage===19&&abs(x-track(-6))<2.4&&abs(z+6)<.76)return true
    if(stage===5&&abs(x-track(-6.2))<3.25&&abs(z+6.2)<1.25)return true
    return (id===4||id===7)&&dist<wide+.65&&lanterns.some(a=>abs(z-a)<.45)
  }
  const sx=[.78,-.86,-1.08,.43,-1.13,1.23,.92,-.93,-1.1,-.72,.88,.54,-1.24,.74,1.23,-.46,-.63,-.65,-1.2,.85,-.69,-1.14,.54][id]
  const sunlight=[sx,1,[-1.33,-.81,-.65,-1.03,-.71,-.64,-.77,-1.02,-1.03,-1.25,-.96,-.78,-.47,-1.02,-1.14,-1.1,-.91,-1.3,-.42,-.66,-.85,-.54,-.86][id]]
  const forward=track(-5.5)
  const yaw=Math.atan2(-forward,5.5)-(stage===18?.42:water?.24:0)
  const pitch=stage===3?.115:stage===17||stage===5||stage===19?.097:stage===18?.035:walk?-.12:Math.atan2(height(forward,-5.5)-height(0,0),5.5)-.073
  return {seed,id:stage,alpine,tropic,stone,walk,garden,water,bank,wide,track,height,clear,yaw,pitch,
    h,r,count,clump,lean,cover,mist,air,sky,canes,soil,stoneColor,sunlight}
}
export function atmosphere(t,p){
  const tint=(a,b)=>a.map((c,i)=>c*b[i]/.9)
  return {...t,lightHue:tint(t.lightHue,p.air),shadeHue:tint(t.shadeHue,p.air),skyHue:tint(t.skyHue,p.sky),fog:t.fog*p.mist}
}
