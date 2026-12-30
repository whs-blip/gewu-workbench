import assert from 'node:assert/strict';

export async function lessonCheck(page){
 const data=await page.evaluate(async()=>{
   const e=window.shell,L=e.lesson,{state,tape,scene,clock}=e;
   const $=id=>document.getElementById(id),click=id=>$(id).click();
   const key=(k,type='keydown')=>$('viewport').dispatchEvent(new KeyboardEvent(type,{key:k,bubbles:true,cancelable:true}));
   const save=e.snapshot(),soundEnabled=scene.audio.enabled,playing=clock.running;
   const r={demos:[],laws:[]};
   try{
     e.applyInput({type:'pause'});
     for(let i=1;i<=5;i++){key(String(i));r.laws.push(tape.s.law)}
     key('1');key('d');for(let i=0;i<12;i++)e.step();key('d','keyup');key(' ');
     r.motion=tape.s.x>save.physical.x&&tape.s.jumping&&!tape.s.grounded&&tape.s.move[0]===0;
     key('2');key(' ');const mirror=tape.s.selected,offset=tape.s.angles[mirror];
     key('e');r.qe=tape.s.angles[mirror]===offset+1;key('q');r.qe&&=tape.s.angles[mirror]===offset;
     e.applyInput({type:'knob',key:'mirrorAngle',value:0});
     const [{Vector3},{MIRRORS}]=await Promise.all([import('three'),import('./src/layout.js')]);
     const canvas=scene.canvas,rect=canvas.getBoundingClientRect();
     const p=new Vector3(...MIRRORS[0]).project(scene.view.camera);
     const clickPoint=(type,x)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:4,button:0,cancelable:true,bubbles:true,clientX:rect.left+(1+p.x)*rect.width/2+x,clientY:rect.top+(1-p.y)*rect.height/2}));
     clickPoint('pointerdown',0);clickPoint('pointermove',10);clickPoint('pointerup',10);
     r.drag=tape.s.angles[0]===5&&tape.values.mirrorAngle===5;
     key('3');key('q');const a=tape.s.multiplier;key('e');const b=tape.s.multiplier;key('e');r.distance=[a,b,tape.s.multiplier];
     key('4');click('strike');r.sneak=tape.s.sneak;
     key('5');for(let i=0;i<100;i++)e.step();click('strike');r.beat=tape.s.combo;
     const views=[...document.querySelectorAll('[data-cam]')].map(el=>{
       el.click();return JSON.stringify(scene.view.snapshot())
     });
     r.cameraCount=new Set(views).size;
     click('freeze');r.frozen={ms:tape.s.elapsedMs,remaining:tape.s.coyoteLeft,stopped:!clock.running,xray:state.xray};
     for(let i=1;i<=5;i++){
       L.law(i);click('demo');
       const ticks=tape.tape.end;
       for(let j=0;j<ticks;j++)e.step();
       const reference=JSON.stringify(tape.s);
       e.applyInput({type:'seek',tick:0});e.applyInput({type:'seek',tick:ticks});
       r.demos.push({law:tape.s.law,ticks,won:tape.s.won,stopped:!clock.running,identical:JSON.stringify(tape.s)===reference})
     }
     await scene.audio.enable(true);
     key('1');L.audio.update(tape,true);click('strike');e.step();L.audio.update(tape,true);
     r.sound={live:L.audio.live,layers:L.audio.layers.length,voices:L.audio.voices.size,panners:scene.audio.filters.size};
     scene.audio.silence();r.quiet=!L.audio.live
   }finally{
     await scene.audio.enable(soundEnabled);e.restore(save);if(playing)e.applyInput({type:'play'})
   }
   return r
 });
 assert.deepEqual(data.laws,[1,2,3,4,5]);
 assert.ok(data.motion&&data.qe&&data.drag&&data.sneak&&data.quiet,JSON.stringify(data));
 assert.deepEqual(data.distance,[1.6,1,.7]);assert.equal(data.beat,1);
 assert.equal(data.cameraCount,5);
 assert.ok(Math.abs(data.frozen.ms-80)<1e-6&&Math.abs(data.frozen.remaining-40)<1e-6&&data.frozen.stopped&&data.frozen.xray);
 for(const [i,d]of data.demos.entries())assert.ok(d.law===i+1&&d.won&&d.stopped&&d.identical);
 assert.ok(data.sound.live&&data.sound.layers===5&&data.sound.voices>0&&data.sound.panners===4);
 return data
}
