// Half-metre grid in local market coordinates. Only tested cells are cached.
export function routes(free){
  const width=91, size=width*322;
  const cache=new Int8Array(size);
  const cell=(x,z)=>Math.round(x*2)+45+(Math.round(z*2)+211)*width;
  const point=i=>({x:(i%width-45)/2,z:(Math.floor(i/width)-211)/2});
  function clear(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,n=Math.ceil(Math.hypot(dx,dz)*16);
    for(let i=1;i<=n;i++){
      const x=a.x+dx*i/n,z=a.z+dz*i/n;
      if(!free(x,z)||!free(x-dz/n,z+dx/n)||!free(x+dz/n,z-dx/n))return false;
    }
    return true;
  }
  return (start,end)=>{
    if(clear(start,end))return [end];
    const source=cell(start.x,start.z),goal=cell(end.x,end.z);
    const prev=new Int32Array(size),queue=[goal];
    prev[goal]=-1;
    let here=0;
    for(let i=0;i<queue.length;i++){
      const id=queue[i];
      if(Math.abs(id-source)<=width+1){
        const p=point(id);
        if(Math.abs(p.x-start.x)<.8&&clear(start,p)){here=id;break}
      }
      for(const next of [id+1,id-1,id+width,id-width]){
        if(prev[next])continue;
        if(!cache[next]){
          const p=point(next);
          cache[next]=free(p.x,p.z)?1:-1;
        }
        if(cache[next]===1){prev[next]=id;queue.push(next)}
      }
    }
    if(!here)return [];
    const path=[];
    let anchor=start,prior;
    // Collapse runs of cells only while their connecting line stays walkable.
    let direction=0;
    for(let id=here;id!==-1;id=prev[id]){
      if(prev[id]-id===direction)continue;
      direction=prev[id]-id;
      const p=point(id);
      if(prior&&!clear(anchor,p)){path.push(prior);anchor=prior}
      prior=p;
    }
    path.push(end);
    return path;
  };
}
