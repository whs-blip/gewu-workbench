const items=['entrance','three-tracks','bone-translation','iid-triad','xray-layout','lab']
document.querySelector('.plates').innerHTML=items.map((k,i)=>{
 const filename=k+'.png',src='evidence/'+filename
 const live=k==='lab'?'../../labs/action-to-hardware/index.html':'index.html?plate='+k
 const title=['立项首帧','图 13-1　三轨对比','图 13-2　骨线转译','IID 三环体检','X 蓝图规格','实验 13A / 13B'][i]
 return `<section><a href="${live}"><img loading="lazy" width="3840" height="2160" alt="${title}" src="${src}"></a><div><a href="${live}">${title} ↗</a><a href="${src}" download="${filename}">PNG ↓</a></div></section>`
}).join('')
