;(()=>{
const blue='#1e4b8f',light='#bcd6fa',paper='#f8fbff',dark='#151922'
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const start=(w=440,h=268)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none" stroke="${blue}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">`
const path=(d,f='none',a='')=>`<path d="${d}" fill="${f}" ${a}/>`
const c=(x,y,r,f='white')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
const el=(x,y,w,h,f)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${f}"/>`
const g=(transform,body,attr='')=>`<g transform="${transform}" ${attr}>${body}</g>`
const icons={
 moon:'M21 14A9.4 9.4 0 0 1 10 3a9.4 9.4 0 1 0 11 11ZM17 4v6m-3-3h6',
 home:'m2 11 10-8 10 8M5 9v11h14V9M9 20v-6h6v6',
 tea:'M4 11h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6ZM17 12h2a3 3 0 0 1 0 6h-3M8 8q-2-2 0-5M13 8q-2-2 0-5',
 case:'M4 7h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM9 7V4h6v3M7 7v13M17 7v13',
 eye:'M2 12Q12-3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 down:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
 arrow:'M6 18 18 6M6 6h12v12',
 rotate:'M5 8a9 9 0 1 1-1 7M4 3v6h6',
 cube:'m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
 grid:'m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10M3 17l9-5V2m9 15-9-5',
 sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
 mark:'M2 11Q9 10 12 4q3 6 10 7M4 11l1 2h14l1-2M7 13v7m10-7v7M4 20h16m-10 0v-4h4v4M3 7l2 2m16-2-2 2M12 4V2',
 close:'M5 5l14 14M5 19 19 5',hand:'M6 13V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v9q0 6-6 6-4 0-6-3l-4-6q1-3 4 0Z',
}
function icon(id){return `<svg viewBox="0 0 24 24" class="ico" aria-hidden="true" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`}
function book(){
 let gate=path('M66 155V77L192 33V117Z',light)+path('M80 149V82L178 47V120Z','#fff')+path('M102 140V94Q125 52 155 75V123Z',light)
 gate+=range(6,i=>path(`M${69+i*22} ${73-i*7}v77`))+path('M45 74Q95 69 130 26Q168 35 211 15L197 43L59 91Z',blue)+path('M49 74Q109 61 130 32Q163 41 205 20L187 38L66 80Z',paper)+path('M66 88v66l9 2V86ZM175 50v69l10-2V47Z',blue)
 gate+=range(8,i=>path(`M${67+i*17} ${71-i*5.8}l8 11`))+path('M128 27V13M80 87v14M166 57v13')+el(80,107,8,11,'#ffd199')+el(166,78,8,11,'#ffd199')
 let a=path('M14 166L188 102L418 165V175L239 250L14 176Z',blue)+path('M14 166L188 92L418 165L239 239L130 196Z',paper)+path('M14 166L188 92L289 127L130 196Z',light)+path('M31 165L186 101L276 128L129 190Z',paper)+path('M132 193L291 126L397 163L235 230Z','#dfedff')+path('M291 128L130 196M136 198L295 130')
 a+=gate
 function sitter(x,y){return g(`translate(${x} ${y})`,path('M-22 0l4-35q17-19 36 0L22 0l-11-3-5-18 3 25h-23l4-26-5 19Z',paper)+c(0,-48,12,light)+path('M-12-46q3-19 22-8l2 4-9-2-6 5Z',blue))}
 a+=sitter(205,138)+sitter(305,148)+path('M175 159v40l8 2 4-39m112 1v37l-7 2-5-39',blue)+el(237,164,90,35,blue)+el(237,157,90,35,'#fff')
 a+=range(8,i=>{let t=i*Math.PI/4;return el(237+64*Math.cos(t),157+23*Math.sin(t),12,6,light)+el(237+64*Math.cos(t),156+23*Math.sin(t),7,3,'#fff')})+el(237,155,30,12,'#fdd5a4')+path('M210 150q25-19 54 0-19 16-54 0Z',paper)+sitter(132,187)+sitter(329,195)
 a+=path('M287 219l66 23 31-13-65-23Z',light)+path('M308 217l51 17-7-8m7 8-21 1')
 return start()+a+'</svg>'
}
function bird(){
 const gold='#efac5c',wood='#ffe3bd'
 let a=el(230,233,153,20,'#c6ddf8')+path('M99 207L252 185L370 207V221L210 246L99 222Z',blue)+path('M99 207L252 185L370 207L210 231Z',paper)+path('M110 207l100 19 140-19-102-17Z',wood)
 a+=path('M183 209l20-75 8 1-17 72 64-14 15-65h10l-16 74-80 15ZM186 210l86-88m-74 6 64 72',light)
 a+=path('M54 86L92 58Q128 7 170 31C213 57 171 117 196 126Q270 124 395 62Q342 184 237 194Q136 198 122 131C109 88 184 64 131 58L81 91Z',gold)
 a+=path('M51 81L91 54Q123 9 165 28C203 50 154 105 182 121Q259 124 389 60Q349 163 241 185Q129 197 120 130C113 105 164 73 143 57Q129 46 91 84Z',wood)+path('M51 81l40-27 11 15-15 14Z',blue)+c(128,42,4.5,blue)
 a+=range(3,i=>path(`M99 ${54+i*3}Q155 ${5+i*9} 174 ${48+i*4}C186 80 ${119+i*8} 147 212 ${175-i*7}`,'none','stroke="#c78a47" stroke-width="1.2"'))
 a+=path('M168 135Q257 112 363 83Q326 166 212 174Q165 174 168 135Z',blue)
 a+=range(6,i=>{let x=322-i*15,y=105+i*10;return path(`M179 ${141+i*3.4}L${x-18} ${y+5}L${x} ${y}`,'none','stroke="#ffcf82" stroke-width="1.5"')+c(x,y,3,'#ffc475')})
 a+=c(178,145,14,light)+c(178,145,8,gold)+path('M174 145h8')+c(264,197,5,paper)+c(190,210,5,paper)+path('M46 44Q18 72 34 117l-10-6m10 6 4-12','none','stroke-dasharray="4 4"')
 return start()+a+'</svg>'
}
const contours=[
 'M49 96 L68 91 Q72 70 94 69 L108 32 L129 61 L165 17 L166 73 Q192 74 206 107 Q241 85 298 117 L339 155 L343 196 L326 215 L266 216 L236 207 L202 211 L179 216 L83 216 Q73 194 111 192 L139 140 L94 143 L62 129 Z',
 'M43 128 L64 109 Q64 78 87 77 L106 38 L128 69 L168 23 L182 77 Q221 83 230 101 Q290 81 344 123 L373 156 L373 195 L355 215 L267 215 L234 214 L206 215 L173 215 L65 215 Q60 186 96 183 L121 167 L74 161 L47 148 Z']
function interp(a,b,t){let i=0,q=b.match(/-?\d+(\.\d+)?/g);return a.replace(/-?\d+(\.\d+)?/g,x=>(+x+(+q[i++]-x)*t).toFixed(2))}
function beast(t=0,skin=false,pet=false,lines=true){
 let f=skin?dark:paper,s=skin?dark:blue,eyeX=99+11*t,eyeY=91+35*t
 let a=g('translate(0 0)',path('M49 215Q177 243 396 184L403 210Q289 257 43 242Z',light)+path('M39 210Q189 236 398 180L393 193Q230 242 42 222Z',paper)+range(14,i=>path(`M${52+24*i} ${224+1.55*i-.27*i*i}l-5 16`)) +path('M38 209q-16 2-9 24t27 9q15-14-2-22-17-2-10 12l5-4'),`opacity="${1-t}"`)
 a+=g('translate(0 0)',path('M53 220H382L415 229H77ZM77 231H415M78 236l335-1',paper),`opacity="${t}"`)
 let body=g('translate(0 0)',path('M294 129Q369 159 360 112C349 72 333 106 346 112Q361 107 351 101Q365 105 359 118Q342 143 328 112C312 57 393 55 384 119Q382 161 330 166Z',f)+path('M323 146Q385 148 372 92Q359 66 340 88Q326 93 331 107'),`opacity="${1-t}"`)
 body+=path(interp(...contours,t),f)+path(interp('M78 215L125 209L157 159L171 116L199 114Q197 151 183 177L161 200L158 215Z','M71 215L77 198L93 183L155 171L191 172Q190 183 179 199L166 215L122 215Z',t),skin?dark:light)
 body+=path(interp('M265 212Q242 163 272 148L308 137L322 177L314 199L269 215Z','M254 210Q251 154 296 136L344 145L362 180L339 211L270 215Z',t),skin?dark:light)
 body+=path(interp('M88 215L96 202L125 191L138 201L141 215Z','M75 215L84 195L120 186L140 197L140 215Z',t),f)
 if(!skin){
 body+=g('translate(0 0)',path('M61 110Q105 97 116 111L84 119L75 114L67 121L61 110ZM68 127Q112 121 125 113M73 87L99 72L124 85M119 62L111 46L109 67M142 62L158 36L157 70M137 80Q161 63 186 87Q215 125 175 129Q137 123 165 94Q190 83 186 107Q177 119 171 108L176 103M135 83Q113 94 139 116T127 163Q114 151 119 136M149 136Q157 165 138 185M178 112L167 170M226 136Q244 126 263 150M261 208L243 197M198 159Q210 187 246 177M191 182L216 194L232 186M105 204l-5 11M119 202l-4 12')+
 range(7,i=>g(`translate(${209+14*i} ${111+Math.abs(i-2)*3}) rotate(${i*6})`,path('M0 12Q-8-9 5-12L15 0Q13 10 1 6L5 1',paper)))+
 range(3,i=>g(`translate(${234+i*32} ${145+i*9})`,path('M-14 0C-5-21 18-14 15 0S-5 13-4 2Q-2-6 6-2L7 3'))),`opacity="${1-t}"`)
 body+=g('translate(0 0)',path('M101 77L129 69L174 84L182 77L193 122L174 158L121 167L139 188M182 77L213 110L226 167L189 175M228 104L254 129L293 111L337 133L350 158M283 142L308 155L332 147M306 155L284 189L337 206L347 171ZM217 136l-13 12M221 144l-14 13M97 199l-6 14M116 198l-4 16M129 69L167 24L161 73L141 82Z', 'none')+path('M138 68L162 36L157 65L145 75Z','#ffbd70'),`opacity="${t}"`)
 body+=c(eyeX,eyeY,8+t*19,'white')+c(eyeX,eyeY,5+t*17,blue)
 body+=pet?path(`M${eyeX-14} ${eyeY+3}q14-15 28 0`,'none','stroke="white" stroke-width="4"'):c(eyeX-2-t*5,eyeY-2-t*4,2+t*5,'white')
 body+=path(interp('M48 97L58 96L54 103Z','M44 128L61 129L55 138Z',t),blue)
 }
 if(skin&&pet)body+=path('M88 129q20-21 43 0','none','stroke="white" stroke-width="5"')
 a+=g(pet?'matrix(1 -.032 0 .88 0 32)':'translate(0 0)',body,`stroke="${s}"`)
 if(lines&&!skin)a+=g('translate(0 0)',path(interp('M45 97L124 60M128 59L165 17L166 72M77 215L339 215','M44 128L117 76M128 68L168 23L182 77M65 215L359 215',t),'none','stroke-width="4" stroke="#185bb5"')+[[45-t,97+31*t],[165+3*t,17+6*t],[339+20*t,215]].map(([x,y],i)=>c(x,y,11,blue)+`<text x="${x}" y="${y+5}" fill="white" stroke="none" text-anchor="middle" font-size="15" font-weight="700">${'ABC'[i]}</text>`).join(''))
 if(skin)a=a.replaceAll(blue,dark).replaceAll(paper,'white')
 return start(440,258)+a+'</svg>'
}
function box(plain){
 let f=plain?dark:'#fbe1b7',s=plain?dark:blue
 let a=path('M61 68L142 27L344 42L258 87L61 68V202L258 231L344 179V42L258 87V231Z',f)+path('M61 68L258 87V231L61 202Z',f)
 if(!plain)a+=range(5,i=>range(4,j=>g(`translate(${83+i*38} ${88+i*4+j*32}) skewY(7)`,path('M-15 12V-12H13V9H-9V-6H7V4H-3V0H2','none','stroke="#996133" stroke-width="3"'))))+path('M88 111L236 126V187L88 167Z',blue)+'<text x="102" y="145" transform="rotate(7 102 145)" font-size="38" fill="white" stroke="none">12:00</text>'+range(5,i=>path(`M277 ${106+i*18}l48-27`,'none','stroke-width="6"'))
 return start(440,258)+g('translate(0 0)',a,`stroke="${s}"`)+path('M353 78Q376 96 354 121M368 61Q409 97 369 137M385 48Q440 96 387 151','none',`stroke="${s}" stroke-width="6"`)+'</svg>'
}
function venn(a,labels){
 const ink=a.pass?'#167a6e':'#d9462f'
 return start(500,410)+[[250,136],[169,264],[331,264]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="128" fill="#71adff" fill-opacity=".16" stroke="${a[['needs','tech','business'][i]]?blue:'#d9462f'}" stroke-width="2.1"/>`).join('')+[[250,74,'需求','书桌陪伴'],[137,280,'技术','端侧离线'],[364,280,'商业','换壳共创']].map(([x,y,k,v],i)=>`<g text-anchor="middle" stroke="none" fill="#151922"><text x="${x}" y="${y}" font-size="26" font-weight="700">${k}</text><text x="${x}" y="${y+28}" font-size="18" fill="${a[['needs','tech','business'][i]]?'#167a6e':'#b33321'}">${a[['needs','tech','business'][i]]?'通过':'风险'}</text>${labels?`<text x="${x}" y="${y+57}" font-size="16" fill="#1e4b8f">${labels[i]}</text>`:''}</g>`).join('')+g(`translate(${a.x} ${a.y})`,`<circle r="23" fill="${ink}" fill-opacity=".17" stroke="none"/><circle r="11" fill="${ink}" stroke-width="3" stroke="white"/>`)+'</svg>'
}
function dial(){
 return start(820,260)+g('translate(410 129) scale(1 .277)',c(0,0,376,'none')+c(0,0,342,'none')+range(120,i=>path(`M0 376V${i%5?366:350}`,'none',`transform="rotate(${i*3})" stroke-width="1.7"`)),'opacity=".61"')+'<path d="M0 129H820M410 0V255" stroke-dasharray="8 8" opacity=".42"/></svg>'
}
window.Art={book,bird,beast,box,icon,venn,dial}
})()
