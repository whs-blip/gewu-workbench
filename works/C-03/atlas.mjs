const art=(d,accent='',words='')=>'<svg viewBox="0 0 264 136" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#dabc7f" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/><path d="'+accent+'" stroke="#85d8ca" stroke-width="2.5"/></g>'+words+'</svg>'
const label=(x,y,t,c='#efd8a0')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-family="monospace" font-size="14">'+t+'</text>'
const tank='M80 26 L80 101 Q133 124 184 101 L184 26 M80 26 A52 12 0 1 0 184 26 A52 12 0 1 0 80 26 M89 38 V97 M174 38 V97'
const box='M77 22 H186 V115 H77Z M110 22 V13 H153 V22 M113 57 H149 V87 H113Z'
const waves='M18 78 Q35 78 39 48 T56 61 T77 93 T98 60 T119 60 T145 85 T166 61 T192 60 T218 90 T243 64'
const earth='M130 90 V108 M110 108 H150 M117 114 H143 M124 120 H136'
let slides=[
 [[art('M30 27 H175 Q202 27 202 56 V64 H184 V51 Q184 42 171 42 H30 Z M30 83 H118 V115 H30Z M71 78 V119 M74 78 V119','M204 79 C185 103 222 103 204 79Z M121 98 H229 M217 89 L229 98 L217 107',label(89,18,'3.3 V')+label(89,72,'5 V')),'一细一粗','水压像电压，管径像供流能力。小板发话，大力气由另一条电源线出。'],
 [art('M20 61 H99 L162 94 V40 L99 94 V40 L162 75 H244 M130 56 V24 M97 24 H164 M20 75 H99 M162 61 H244','M40 68 H82 M192 68 H223 M214 60 L223 68 L214 76 M130 100 V124'),'轻扭阀门','小板只管开合。灯的电流走无声的阀门。这个开关叫 MOSFET。'],
 [art(tank+' M102 14 V5 M160 14 V5 M184 93 H236 V119','M90 61 Q110 54 132 61 T174 61 M90 72 Q110 65 132 72 T174 72 M90 83 Q110 76 132 83 T174 83',label(133,54,'470 μF')),'门前留水','舵机刚起步，先借电容的一口电。电容只能应急，不能顶替电源。']],
 [[art(box,'M77 44 H31 V17 M77 66 H19 V106 M186 44 H229 V18 M186 66 H244 V106',label(51,37,'SDA 6')+label(50,92,'SCL 7')+label(217,37,'4 LED')+label(220,92,'5 PWM')),'四个位置','6 和 7 接测距的两条线。4 管灯，5 传舵机信号。'],
 [art(box+' M80 86 H53 M186 68 H218 M186 80 H218','M34 64 L63 95 M63 64 L34 95 M203 57 L229 85 M229 57 L203 85',label(48,54,'2','#ff8b62')+label(215,47,'8 9','#ff8b62')),'开机留空','2、8、9 在开机时有别的用处。这套接法不占用它们。'],
 [art(earth+' M34 22 H94 V58 H34 Z M166 22 H226 V58 H166Z M64 58 V90 H196 V58','M64 12 V22 M196 12 V22',label(64,45,'3.3 V')+label(196,45,'5 V')),'两轨共地','信号要有共同的零点。别让五伏直接进小板的信号脚。']],
 [[art('M22 108 H245 M88 23 V117 M186 23 V117','M22 92 H88 V49 H232 M208 41 L231 49 L208 57',label(88,18,'45')+label(186,18,'60')),'栖息与初见','近到 45 厘米内稳住三成秒才点头。退到 60 厘米外满两秒半才栖息。'],
 [art('M18 78 H244 M18 105 H244',waves,label(131,27,'5.6 s')),'久伴','坐稳六秒，灯随呼吸明暗。正午和深夜，把招呼改成两秒一次的轻叩。'],
 [art('M18 85 H244 M113 42 V103 M228 42 V103','M26 85 V57 H32 V85 H45 V57 H51 V85 H64 V57 H70 V85 H83 V57 H89 V85 M113 66 H228',label(55,37,'× 4')+label(171,42,'12 s')),'自护','十秒里急晃四次，收翼歇十二秒，再回余烬。手若还没离开，先退远再靠近。']]
]
export function pages(n){return slides[n].map(([a,t,s])=>'<article>'+a+'<b>'+t+'</b><p>'+s+'</p></article>').join('')}

