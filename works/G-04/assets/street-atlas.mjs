// Optional rebuild only. Requires Node, Playwright Chromium and a Chinese serif font.
// Run from repository root: node assets/street-atlas.mjs
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {start} from '../serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const {server,url}=await start(0);
try{
  const p=await browser.newPage();
  const path='/make-texture.html';
  await p.route(url+path,r=>r.fulfill({contentType:'text/html',body:
    '<meta charset="utf-8"><script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/addons/"}}</script>'}));
  await p.goto(url+path);
  const images=await p.evaluate(async()=>{
    const {shops,atlas}=await import('./src/street.js');
    const g=document.createElement('canvas').getContext('2d');g.font='bold 90px "Noto Serif CJK SC","Songti SC",serif';
    function testGlyph(s){g.clearRect(0,0,300,150);g.fillText(s,5,100);return g.canvas.toDataURL()}
    if(testGlyph('帆')===testGlyph('衣'))throw Error('请先在本地安装支持中文的宋体');
    return shops.map((_,id)=>atlas(id).image.toDataURL('image/webp',.973).split(',')[1])
  });
  for(const [i,uri] of images.entries()){
    const data=Buffer.from(uri,'base64'),name='street-'+i+'.webp';
    if(data.subarray(8,12).toString()!=='WEBP')throw Error('浏览器未提供 WebP 编码');
    await writeFile(new URL(name,import.meta.url),data);
    console.log(name,data.length)
  }
}finally{server.close();await browser.close()}
