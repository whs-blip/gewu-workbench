import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {readFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const path=name=>fileURLToPath(new URL('../'+name,import.meta.url))
export async function capture(browser,base){
 const sharp=require('sharp'), result=[]
 mkdirSync(path('assets/previews'),{recursive:true})
 const snap=async(page,name,preview)=>{
   const file=path('evidence/'+name+'.png')
   await page.screenshot({path:file,timeout:60000})
   const png=readFileSync(file)
   const dims=[png.readUInt32BE(16),png.readUInt32BE(20)]
   assert.deepEqual(dims,[3840,2160])
   if(preview)await sharp(file).resize(1280).webp({quality:89}).toFile(path(preview+'.webp'))
   result.push({name:name+'.png',dims,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
   console.log('PNG',name,...dims)
 }
 const page=await browser.newPage({viewport:{width:3840,height:2160},deviceScaleFactor:1})
 await page.goto(base+'/special/steady-tray/?manual')
 await page.waitForFunction('window.ready===true')
 await page.evaluate('draw()')
 await snap(page,'entrance')
 await page.evaluate('begin(1,true);forward(175);clearArt=true;draw()')
 await snap(page,'gameplay','assets/previews/game')
 await page.evaluate('action("miss");forward(494);clearArt=true;draw()')
 assert.equal(await page.evaluate('p.state'),'spill')
 await snap(page,'dissolve','assets/previews/dissolve')
 for(const k of ['four-states','levels-topdown','touch-compare','xray-hitbox']){
   await page.evaluate(k=>window.__TRAY__.showPlate(k),k)
   await snap(page,k,k==='xray-hitbox'?'assets/previews/xray':null)
 }
 await page.close()
 const lab=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2})
 await lab.goto(base+'/labs/tray-inertia/')
 await lab.waitForFunction('window.ready===true')
 for(let id of ['ten','track','reveal'])await lab.locator('#'+id).click()
 await snap(lab,'lab','../../labs/tray-inertia/preview')
 await lab.close()
 return result
}
