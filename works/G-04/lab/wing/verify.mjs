import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {bind,validate,pose,author,fromPositions,hz} from './sparse.js';
const model=bind(JSON.parse(await readFile(new URL('tern-sections.json',import.meta.url),'utf8')));
const {rest,mesh,nodes,weights,id}=model;
const clip=validate(model,author(model));
assert.equal(new Set(nodes).size,128);
assert.equal(clip.frames.length,hz);
assert.equal(mesh.index.count,42132);
const uv=mesh.attributes.uv.array.slice(),tri=mesh.index.array.slice();
let weightError=0,anchorError=0,minArea=Infinity;
for(const row of weights){
  const sum=row.reduce((r,[i,w])=>{assert(w>=0&&i>=0&&i<128);return r+w},0);
  weightError=Math.max(weightError,Math.abs(sum-1));
}
assert(weightError<1e-12);
const pos=mesh.attributes.position.array;
for(const frame of clip.frames){
  pose(model,frame);
  for(let j=0;j<128;j++)for(let k=0;k<3;k++){
    const ix=3*nodes[j]+k;
    anchorError=Math.max(anchorError,Math.abs(pos[ix]-rest[ix]-frame[3*j+k]));
  }
  assert(pos.every(Number.isFinite)&&mesh.attributes.normal.array.every(Number.isFinite));
  for(let i=0;i<tri.length;i+=3){
    const a=3*tri[i],b=3*tri[i+1],c=3*tri[i+2];
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    minArea=Math.min(minArea,Math.sqrt((y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2)/2);
  }
}
assert(anchorError<2e-7&&minArea>1e-12);
assert.deepEqual(mesh.attributes.uv.array,uv);assert.deepEqual(mesh.index.array,tri);
pose(model,null);assert.deepEqual(pos,rest);
const alt=fromPositions(model,[rest,rest.map((x,i)=>x+(i%3===1?.01:0))]);
pose(model,alt.frames[1]);
assert(pos.every((x,i)=>Math.abs(x-rest[i]-(i%3===1?.01:0))<1e-6));
const bad=[
  d=>d.id='other',d=>d.nodes.reverse(),d=>d.hz=30,d=>d.units='mm',
  d=>d.frames[0].pop(),d=>d.frames[0][0]=Infinity,d=>d.frames[1][4]=2.1,
  d=>d.frames[0].splice(0,6,0,0,0,...model.parts[0].refs[0].clone().sub(model.parts[0].refs[1]).toArray())
];
for(const f of bad){const d=structuredClone(clip);f(d);assert.throws(()=>validate(model,d))}
console.log(JSON.stringify({id,nodes:nodes.length,vertices:pos.length/3,triangles:tri.length/3,frames:clip.frames.length,weightError,anchorError,minArea,rejections:bad.length}));
if(!process.argv.includes('--unit'))await browserTest();

async function browserTest(){
  const {start}=await import('../../../../serve.mjs'),{chromium}=createRequire(import.meta.url)('playwright');
  const {server,url}=await start();
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:1320,height:820},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
    page.on('request',r=>{if(!r.url().startsWith(url+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
    await page.goto(url+'/works/G-04/lab/wing/');
    await page.waitForSelector('body[data-ready="true"]',{timeout:60000});
    assert.equal(await page.locator('#id').getAttribute('title'),id);
    const seek=async n=>page.locator('#seek').evaluate((s,n)=>{s.value=n;s.dispatchEvent(new Event('input'))},n);
    await seek(12);
    const photo=async label=>page.screenshot(process.env.WING_SHOTS?{path:'./'+label+'.png'}:{});
    await photo('desktop');
    await page.click('#step');assert.equal(await page.inputValue('#seek'),'13');
    await page.click('[data-mode="rest"]');assert.equal(await page.innerText('#delta'),'0.0 mm');
    await page.click('[data-mode="pair"]');assert.notEqual(await page.innerText('#delta'),'0.0 mm');
    await page.click('#show');assert.equal(await page.isChecked('#show'),false);
    await page.click('#home');await page.selectOption('#rate','1');
    await page.click('#toggle');await page.waitForFunction(()=>document.getElementById('seek').value!=='13');
    await page.click('#toggle');await page.click('[data-mode="pose"]');
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
    const data=JSON.parse(await readFile(await download.path(),'utf8'));validate(model,data);
    const upload=async obj=>page.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
    await upload({...data,id:'other'});
    await page.waitForSelector('#message.error');assert.equal(await page.innerText('#source'),'内置振翅');
    await upload(alt);await page.waitForFunction(()=>document.getElementById('source').innerText==='载入轨迹');
    await page.click('#step');assert.equal(await page.innerText('#delta'),'10.0 mm');
    await page.click('#reset');assert.equal(await page.innerText('#source'),'内置振翅');
    await page.setViewportSize({width:390,height:844});await page.click('#home');await seek(10);
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await photo('mobile');
    assert.deepEqual(errors,[]);console.log('Browser validated',browser.version());
  }finally{await browser?.close();server.close()}
}
