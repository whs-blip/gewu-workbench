import {rules,accounts,total} from './physics.mjs'
const ink=(d,red='',view='0 0 240 120')=>'<svg viewBox="'+view+'" aria-hidden="true"><g fill="none" stroke-width="1.76" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'" stroke="#583b20"/><path d="'+red+'" stroke="#a33819"/></g></svg>'
const hinges=Array.from({length:27},(_,i)=>'M'+(29+7*i)+' '+(i%2?29:18)+'v72').join(' ')
const pattern=Array.from({length:27},(_,i)=>{let u=(i-13)*.083;return 'M'+(120+102*Math.sin(u))+' '+(10+30*Math.cos(u)+(i%2?5:-4))+'v56'}).join(' ')
const sketches=[
 [ink('M17 10 H223 V110 H17Z M22 115H218',hinges),'一片板，二十七道口','让切口一上一下，给两头留住木筋。线距 2.8 毫米，先拿边料试弯。'],
 [ink('M23 20Q120 63 217 20V88Q120 132 23 88Z M23 20Q120 -10 217 20',pattern),'只朝一个方向弯','沿一条轴卷，能摊回平面。柱面 K = 0。硬要再拧一面，木筋就要拉长，容易顺纹裂。'],
 [ink('M8 89L82 87 128 112 52 115ZM91 63L144 78 170 62 127 48Z M170 62L191 17 229 46 218 89 170 62 M144 78L180 106 218 89','M46 68Q80 19 143 24 M126 14L143 24 126 35'),'再往前想一步','从切木板弯出弧度，到像折纸或 4D 打印一样，在平面上设计器物自己立起来的过程。']]
const icons=[
 ['M7 71L31 52 75 56 57 74ZM7 71V79L57 83 75 65V56 M29 11H55V27L47 39H37L29 27Z M42 39V54','M13 13L72 82M72 13L13 82'],
 ['M16 27L20 76H66L70 27Z M11 19H75 V27H11Z M32 18V10H54V18 M20 43Q31 33 44 43T67 43','M29 48L48 44 60 53 54 68 33 64Z'],
 ['M12 75V32Q12 12 32 12H77V28H43Q28 28 28 43V75Z','M15 27Q17 15 30 14M21 22L64 66M53 65H64V54'],
 ['M20 20H67V74H20Z M28 20V13H39V20 M49 20V13H60V20 M26 31H60','M43 36L60 43 57 58 43 67 29 56 27 43Z M36 50L42 57 52 45']]
export function pages(n){
 if(n===0)return sketches.map(([a,t,s])=>'<article>'+a+'<b>'+t+'</b><p>'+s+'</p></article>').join('')
 if(n===1)return accounts.map((a,i)=>'<article class="list"><b>'+['课堂一套 · 自己装','百套分摊 · 每套出厂'][i]+'</b>'+a.map(([k,v])=>'<div>'+k+'<span>¥ '+v.toFixed(1)+'</span></div>').join('')+'<div>合计<strong>¥ '+total(a).toFixed(1)+'</strong></div><p>'+(i?'建议零售 ¥328–¥458':'教学预算，非供应商报价')+'</p></article>').join('')
 return rules.map(([a,b],i)=>'<article class="rule">'+ink(...icons[i],'0 0 88 88')+'<b>'+a+'</b><p>'+b+'</p></article>').join('')
}
