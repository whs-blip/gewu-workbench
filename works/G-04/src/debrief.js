import {shops,windows} from './shops.js';
import {flightRate} from './flight.js';

const tint=['#83e3d4','#ffc78c'],letters=['A','B'];
const fmt=n=>n.toFixed(2);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const line=(x1,y1,x2,y2,style='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+style+'/>';
const text=(x,y,str,style='')=>'<text x="'+x+'" y="'+y+'" '+style+'>'+esc(str)+'</text>';

function atlas(runs){
  // x to east, -z to north. All coordinates, including the scale bar, share one transform.
  const k=2.12,X=x=>204+k*x,Y=z=>176+k*z;
  const path=(points,ride)=>points.map(([x,y,z],i)=>(i?'L':'M')+fmt(X(x))+' '+fmt(Y(ride?y:z))).join('');
  const lanes=[-60,-40,-20,0,20,40,60];
  let svg='<svg viewBox="0 0 398 350" role="img" aria-label="江口街区路线对照，实线为鸟群中心，虚线为骑行路线，正上方朝北">';
  svg+='<defs><pattern id="survey" width="21.2" height="21.2" x="204" y="176" patternUnits="userSpaceOnUse"><path d="M0 21.2V0H21.2" stroke="#77999f" stroke-opacity=".2" fill="none"/></pattern></defs>';
  svg+='<rect width="398" height="350" fill="#0a1c28"/><rect x="'+X(21)+'" width="150" height="350" fill="#0c2936"/>';
  for(let i=0;i<9;i++){
    const x=258+i*19;
    svg+='<path d="M'+x+' -12 q'+(6+i)+' 49 0 110 t-4 106 t-3 160" stroke="#325961" stroke-opacity=".4" fill="none"/>';
  }
  svg+='<rect width="398" height="350" fill="url(#survey)"/>';
  for(let j=0;j<lanes.length;j++){
    const z=lanes[j];
    for(let i=0;i<6;i++){
      const x=[-87,-71,-56,-39,-11,11][i],h=(i*j%3)*.7+11,w=(i+j)%3+10;
      svg+='<rect x="'+X(x-w/2)+'" y="'+Y(z-h/2)+'" width="'+w*k+'" height="'+h*k+'" fill="#162d37" stroke="#25404c"/>';
      svg+=line(X(x-w/2),Y(z+1),X(x+w/2),Y(z+1),'stroke="#0d212d"');
    }
  }
  svg+=line(X(21),0,X(21),350,'stroke="#68929a" stroke-opacity=".65"');
  svg+=line(X(0),4,X(0),346,'stroke="#cfede0" stroke-dasharray="2 5" opacity=".32"');
  svg+=text(359,165,'江　口','fill="#81aeb6" transform="rotate(90 359 165)" letter-spacing="4"');
  svg+='<path d="M32 25L38 46L32 41L26 46Z" fill="#eed8ac"/>'+text(32,19,'N','text-anchor="middle"');
  svg+='<path d="M19 317v5h'+(k*20)+'v-5" fill="none" stroke="#d1dcd7"/>'+text(19,337,'20 m');
  const a=runs[0].ride.path,home=a[a.length-1],dock=a[0];
  for(const [[x,z],label] of [[home,'归处'],[dock,'渡口']]){
    const ax=X(x),ay=Y(z);
    svg+='<circle cx="'+ax+'" cy="'+ay+'" r="5" fill="#102531" stroke="#e3ded2"/>';
    svg+=text(ax-10,ay+4,label,'text-anchor="end" fill="#e9e3d7"');
  }
  svg+=text(218,24,'北行','fill="#cfe3e0"');
  // Adjacent half circles encode A and B curtain states without moving either lamp.
  windows.forEach(([x,,z],i)=>{
    const cx=X(x),cy=Y(z),sx=x<0?-1:1,changed=runs[0].closed.includes(i)!==runs[1].closed.includes(i);
    const lx=cx+sx*(x<0?44:35);
    svg+=line(cx+sx*8,cy,lx-sx*3,cy,'stroke="#839da1" stroke-width=".7"');
    svg+=text(lx,cy+4,shops[i],'text-anchor="'+(sx<0?'end':'start')+'" class="nb-place" fill="'+(changed?'#ffdaaa':'#c4d8d8')+'"');
    svg+='<g transform="translate('+cx+','+cy+')">';
    for(let j=0;j<2;j++){
      const fill=runs[j].closed.includes(i)?'#132631':tint[j];
      svg+='<path d="M0 -6A6 6 0 0 '+j+' 0 6Z" fill="'+fill+'" stroke="'+tint[j]+'" stroke-width=".85"/>';
    }
    svg+='</g>';
  });
  runs.forEach((run,i)=>{
    svg+='<g class="nb-route" data-route="'+i+'" stroke="'+tint[i]+'" stroke-width="2.2" fill="none" stroke-linejoin="round">';
    const ride=path(run.ride.path,true),flight=path(run.flight.path,false);
    svg+='<path d="'+flight+'" stroke-width="7" stroke-opacity=".13"/><path d="'+flight+'" stroke-width="'+(i?1.7:2.8)+'"/>';
    svg+='<path d="'+ride+'" stroke-dasharray="6 5" stroke-dashoffset="'+(i?5.5:0)+'"/>';
    svg+='</g>';
  });
  return svg+'</svg>';
}

function evidence(runs,knobs,replay){
  const events=[];
  const routes=runs.map(({closed,ride,flight},i)=>{
    const id=letters[i];
    events.push({id:id+'-L',track:'落帘',time:null,text:'落帘于'+closed.map(n=>shops[n]).join('、')});
    for(const [key,motion,track,summary] of [
      ['F',flight,'飞行','群心航向偏出正北 ±'+flight.headingLimit+'° 累计 '+fmt(flight.deviation)+' 秒'],
      ['R',ride,'骑行','行程 '+fmt(ride.distance)+' 米，绕行 '+fmt(ride.detour)+' 米']
    ]){
      events.push({id:id+'-'+key+'0',track,time:null,text:summary});
      motion.events.forEach(({time,text},j)=>events.push({id:id+'-'+key+(j+1),track,time,text}));
    }
    return {id,closed,ride,flight:{path:flight.path,headingLimit:flight.headingLimit,deviation:flight.deviation,duration:flight.duration}};
  });
  // The same windows, landmark memory and simulation parameters reproduce the
  // same event record after a saved replay has been loaded in a fresh session.
  const mark=replay.events?.filter(e=>e.type==='mark').at(-1)?.value??runs[0].ride.events[0].text.match(/第(\d+)个/)?.[1];
  const pairId=['G04v1',...runs.map(r=>r.closed.join('')),mark,knobs.wind,knobs.attraction].join('_');
  const replyShape={pairId,voices:[
    {side:'flight',sentences:[{text:'侧重飞行的论点',events:['A-F0','B-F0']}]},
    {side:'ride',sentences:[{text:'侧重骑行的论点',events:['A-R0','B-R0']}]}
  ]};
  return {
    title:'熄灯以北 · 两局对照',pairId,exportedAt:new Date().toISOString(),knobs:{...knobs},
    coordinates:'米，+X 朝东，−Z 朝北。飞行轨迹为 [X,Y,Z]，骑行为 [X,Z]。窗号从 0 开始。',
    timeBasis:'每个事件的 time 是各自轨迹内的秒数。null 为整段摘要或初始条件。飞行路径按 '+flightRate+' Hz 采样。',
    windows:windows.map((position,id)=>({id,position,name:shops[id]})),events,
    prompt:'请只据 events，为同一位值夜人写两份辩词，分别优先考虑鸟群航向和骑行辨路。各比较 A、B 两局，指出依据和取舍。有相同时明确写出，不强行判胜。每份都须引用两局的事件，写 1 到 4 句，每句不超过 160 字，引用一到六个实际事件 ID，至少有一条含该立场的轨迹事件。不得推断真实生物伤亡或真实城市数据。严格按照 replyShape 输出一个 JSON 对象，保留 pairId，替换示范句。不附任何解释。',
    replyShape,routes,replay
  };
}
function readReply(obj,packet){
  if(obj?.pairId!==packet.pairId)throw Error('这份回复对应其他回放。请使用本次导出的证据。');
  if(!Array.isArray(obj.voices)||obj.voices.length!==2)throw Error('需要两份辩词。');
  const ids=new Set(packet.events.map(e=>e.id));
  return ['flight','ride'].map((side,i)=>{
    const sentences=obj.voices.find(v=>v?.side===side)?.sentences;
    if(!Array.isArray(sentences)||!sentences.length||sentences.length>4)throw Error('飞行和骑行各需 1 到 4 句。');
    const seen=new Set();
    const clean=sentences.map(line=>{
      const {text,events}=line??{};
      if(typeof text!=='string'||!text.trim()||text.length>160||/[\r\n]|[。？！!?；;][」”]*\s*[^\s」”]|\.(?:\s|[^0-9])/u.test(text.trim()))
        throw Error('请将各句独立列出，每句至多 160 字。');
      if(!Array.isArray(events)||!events.length||events.length>6||events.some(id=>!ids.has(id)))
        throw Error('每句话都须引用本局已有事件，限 1 到 6 个。');
      events.forEach(id=>seen.add(id));
      return {text:text.trim(),events:Array.from(new Set(events))};
    });
    if(!['A','B'].every(letter=>[...seen].some(id=>id.startsWith(letter+'-')))||![...seen].some(id=>id.includes(i?'-R':'-F')))
      throw Error('每份辩词须引用两局，且包含对应的轨迹事件。');
    return clean;
  });
}
function download(packet){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));
  link.download=packet.exportedAt.slice(0,10)+'-'+packet.pairId+'-evidence.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function statements(data){
  return data.map((paragraph,i)=>'<div><b>'+(i?'骑行者':'领航员')+'</b>'+paragraph.map(({text,events})=>
    '<p>'+esc(text)+' '+events.map(id=>'<button class="nb-link" data-source="'+esc(id)+'">'+esc(id)+'</button>').join(' ')+'</p>').join('')+'</div>').join('');
}
export function debrief(host,first,second,knobs,replay){
  const runs=[first,second],packet=evidence(runs,knobs,replay);
  const columns=[['群心偏航','秒',s=>s.flight.deviation],['骑行绕路','米',s=>s.ride.detour]];
  const sample=columns.map(([name,unit,read],i)=>{
    const diff=read(first)-read(second);
    return [{text:['我更看重鸟群能否保持方向，','我更看重怎样让人少走弯路，'][i]+(Math.abs(diff)<.005?
      '两局的'+name+(i?'距离':'时长')+'相同，单凭这一项无法选择。':
      (diff>0?'换窗后，':'原方案中，')+name+'少了约 '+fmt(Math.abs(diff))+' '+unit+'。'),events:i?['A-R0','B-R0']:['A-F0','B-F0']}];
  });
  const changed=(a,b)=>a.closed.filter(id=>!b.closed.includes(id)).map(id=>shops[id]).join('、');
  const metrics=columns.map(([name,unit,read])=>'<tr><th>'+name+' <small>/ '+unit+'</small></th>'+
    runs.map(r=>'<td>'+fmt(read(r))+'</td>').join('')+'</tr>').join('');
  host.innerHTML='<div class="nb-sheet"><div class="nb-atlas">'+
    '<div class="nb-controls"><span>江口　/　航迹</span><div><button data-view="both" aria-pressed="true">叠图</button><button data-view="0">A</button><button data-view="1">B</button></div></div>'+
    atlas(runs)+'<div class="nb-legend"><span>━　群心</span><span>┅　骑行</span><span>窗灯左 A 右 B，亮色为开</span></div></div>'+
    '<div class="nb-summary"><div class="nb-swap">开启 '+esc(changed(first,second))+'　/　落帘 '+esc(changed(second,first))+'</div>'+
    '<table><thead><tr><th>两局对照</th><th>A　原局</th><th>B　换窗</th></tr></thead><tbody>'+metrics+'</tbody></table>'+
    '<p class="nb-caption">偏航按群心航向超出正北 ±'+first.flight.headingLimit+'° 的时长计。两项独立，不能据此推算真实鸟撞。</p>'+
    '<div class="nb-kicker">值夜人的两份辩词　/　程序示范</div><div class="nb-statements">'+statements(sample)+'</div>'+
    '<div class="nb-buttons"><button id="exportEvidence">导出证据与提示词</button><button id="importReply">读入 AI 辩词</button><input type="file" id="replyFile" accept=".json,application/json" hidden></div>'+
    '<p id="replyStatus" class="nb-caption" role="status">点击编号查证。可将导出文件交给外部模型，将其 JSON 回复读回。这里不会联网。</p></div></div>'+
    '<div class="nb-statements" id="replyText" hidden></div>'+
    '<details class="nb-log"><summary>查看逐条证据　·　'+packet.events.length+' 项</summary><p>时刻从各自的飞行或骑行开始算。横线表示整段摘要或起始条件。</p>'+
    packet.events.map(({id,track,time,text})=>'<div data-eid="'+id+'" tabindex="-1"><b>'+id+'</b><span>'+track+'</span><span>'+(time===null?'—':fmt(time)+' s')+'</span><span>'+esc(text)+'</span></div>').join('')+'</details>';
  const q=s=>host.querySelector(s);
  host.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
    host.querySelectorAll('[data-view]').forEach(o=>o.setAttribute('aria-pressed',o===b?'true':'false'));
    host.querySelectorAll('[data-route]').forEach(g=>g.style.opacity=(b.dataset.view==='both'||b.dataset.view===g.dataset.route)?1:0);
  });
  function wire(){
    host.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>{
      q('.nb-log').open=true;
      const row=q('[data-eid="'+b.dataset.source+'"]');
      row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});
    });
  }
  wire();
  q('#exportEvidence').onclick=()=>download(packet);
  const input=q('#replyFile'),status=q('#replyStatus'),reply=q('#replyText');
  q('#importReply').onclick=()=>input.click();
  input.onchange=async()=>{
    const file=input.files[0];input.value='';
    if(!file)return;
    reply.hidden=true;reply.replaceChildren();
    try{
      if(file.size>65536)throw Error('辩词超过 64 KiB，请选择模型回复文件。');
      const data=readReply(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),packet);
      reply.innerHTML=statements(data);reply.hidden=false;
      status.textContent='外部辩词 · 待人工核实。编号存在不等于结论成立，请逐句点开查证。';wire();
    }catch(e){
      status.textContent='未读入。'+(e instanceof SyntaxError?'请检查 JSON 格式。':e.message);
    }
  };
}
