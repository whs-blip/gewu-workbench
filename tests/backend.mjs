// Call after mount and shell.suspend(true). Read the live drawing buffer before
// yielding, so WebGL need not preserve an old framebuffer across browser frames.
export async function backendTest(page) {
  return page.evaluate(async () => {
    const app = window.shell;
    const {canvas,channels,device,model,label} = app.scene;
    const check = (ok,why) => { if (!ok) throw Error(label+' · '+why); };
    const byId = id => document.getElementById(id);
    const original = app.snapshot(), running = app.clock.running;
    const recipe = byId('recipe').value, opened = byId('cutPanel').open;
    const buffer = document.createElement('canvas');
    const ctx = buffer.getContext('2d',{willReadFrequently:true});
    const points = [0,.17,.19,-.17].map(x=>[x,.24,0]);
    const frames = {}, probes = {};
    const result = {backend:label,source:model.source,points,probes,frames};
    // 两个三角形组成的单一面片，和空场同条件相减，消去后端全屏输出遍。
    const T=await import('three');
    const stage=new T.Scene(),lens=new T.PerspectiveCamera(45,1,.01,10);
    lens.position.z=2;
    const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial());
    const emptyFrame=device.draw(stage,lens);stage.add(plane);
    const oneFrame=device.draw(stage,lens);
    plane.geometry.dispose();plane.material.dispose();
    result.calibration={emptyFrame,oneFrame};
    check(oneFrame.calls-emptyFrame.calls===1&&oneFrame.tri-emptyFrame.tri===2,'已知面片的绘制统计不符');
    const set = (key,value) => app.applyInput({type:'knob',key,value});
    const channel = value => {
      byId('channel').value = value;
      byId('channel').dispatchEvent(new Event('change'));
      check(app.state.channel===value,'通道切换失败 '+value);
    };
    async function frame(id) {
      const stats = app.render();
      const info = device.renderer.info.render;
      check(stats.calls>0 && stats.calls===(device.nodes?info.drawCalls:info.calls)
        && stats.tri===info.triangles,'绘制计数无效 '+id);
      check(JSON.stringify(app.tape.s)===JSON.stringify(result.physical),'切换改变了物态 '+id);
      if (buffer.width!==canvas.width || buffer.height!==canvas.height) {
        buffer.width=canvas.width;
        buffer.height=canvas.height;
      }
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(canvas,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let low=255,high=0,count=0;
      for(let i=0;i<pixels.length;i+=4) {
        if (!pixels[i+3]) continue;
        const luma=(pixels[i]*54+pixels[i+1]*183+pixels[i+2]*19)/256;
        low=Math.min(low,luma); high=Math.max(high,luma); count++;
      }
      check(count>0 && high-low>1,'画布为空或纯色 '+id);
      const digest = await crypto.subtle.digest('SHA-256',pixels);
      frames[id]={...stats,lines:info.lines,width:canvas.width,height:canvas.height,
        visiblePixels:count,range:[low,high],rgbaSha256:Array.from(new Uint8Array(digest),
          b=>b.toString(16).padStart(2,'0')).join('')};
      return pixels;
    }
    async function cut(id,radius,cx,plane,expected) {
      set('radius',radius);
      set('cx',cx);
      byId(plane?'plane':'sphere').click();
      const image=await frame(id);
      const distances=points.map(p=>channels.distance(p));
      check(distances.every(Number.isFinite),'探针距离无效 '+id);
      probes[id]=distances.map(d=>d<0?'inside':'outside');
      check(probes[id].every((v,i)=>v===expected[i]),'内外分类错误 '+id);
      Object.assign(frames[id],{radius,cx,plane,distances});
      return image;
    }
    try {
      // Hold the first event fixed throughout both the channel and the field tests.
      const p=app.getPreset();
      Object.assign(p.knobs,{angle:8,damping:0,noise:0,burn:0,cx:0,cy:.24,cz:0,azimuth:0,elevation:0});
      app.loadPreset(p);
      app.applyInput({type:'mode',value:'game'});
      for(let i=0;i<120 && !app.tape.s.last;i++) app.step();
      check(app.tape.s.last?.id===1,'没有首次接触');
      result.physical=structuredClone(app.tape.s);
      const modes=['pbr','wire','normal','albedo','roughness','ao'];
      for(const mode of modes) {
        channel(mode);
        await frame(mode);
        check(!!model.bell.material.wireframe===(mode==='wire'),'线框未实际切换 '+mode);
      }
      check(new Set(modes.map(m=>frames[m].rgbaSha256)).size===modes.length,'有通道未改变画面');
      channel('pbr');
      const I='inside', O='outside';
      const empty=await cut('zero',0,0,false,[O,O,O,O]);
      const mixed=await cut('sphere',.18,0,false,[I,I,O,I]);
      const full=await cut('full',.42,0,false,[I,I,I,I]);
      await cut('offset',.18,.05,false,[I,I,I,O]);
      await cut('plane',.18,.05,true,[I,O,O,I]);
      const cuts=['zero','sphere','full','offset','plane'];
      check(new Set(cuts.map(m=>frames[m].rgbaSha256)).size===cuts.length,'切面变化未反映在像素中');

      // Only count pixels whose two reference colours are clearly distinguishable.
      // Near the luminous seam neither reference is expected to match.
      check(empty.length===full.length && mixed.length===full.length,'比较帧尺寸不同');
      const coverage=result.coverage={structural:0,finished:0,compared:0};
      const diff=(a,b,i)=>Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      for(let i=0;i<full.length;i+=4) {
        if(diff(empty,full,i)<32) continue;
        coverage.compared++;
        if(diff(mixed,empty,i)<8) coverage.structural++;
        if(diff(mixed,full,i)<8) coverage.finished++;
      }
      check(coverage.structural>0 && coverage.finished>0,'球形画面未同时出现结构与成品');
      app.applyInput({type:'mode',value:'game'});
      await frame('restored');
      check(model.bell.material===channels.original(model.bell),'未恢复原始 PBR 材质');
      return result;
    } finally {
      app.restore(original);
      byId('recipe').value=recipe;
      byId('cutPanel').open=opened;
      if (running) app.applyInput({type:'play'});
      app.render();
    }
  });
}
