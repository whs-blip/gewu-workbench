// Offline build. Node 18+, no additional packages. Run inside either directory.
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
const base=fileURLToPath(new URL('.',import.meta.url))
const read=f=>readFileSync(join(base,f),'utf8'),bytes=f=>readFileSync(join(base,f)).toString('base64')
const lab='../../labs/tray-inertia/'
const js=f=>read(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')
const modules=names=>names.split(' ').map(n=>js('src/'+n+'.js')).join('\n')
const sim=js(lab+'sim.js')
const objects=(dir,ext,prefix='')=>Object.fromEntries(readdirSync(join(base,dir)).filter(f=>f.endsWith(ext)).sort().map(f=>[f.slice(0,-ext.length),prefix+bytes(dir+'/'+f)]))
const files=objects('assets/art','.webp','data:image/webp;base64,')
const bank=objects('assets/audio','.mp3')
const foley=modules('foley').replace('/*AUDIOBANK*/',()=>JSON.stringify(bank))
const school='const Teaching=(()=>{\n'+modules('ink timber trials charts notes lesson')+'\n})()'
const game=[modules('motion action soup bridge'),school,modules('play')].join('\n')
const html=read('src/template.html').replace('BRUSHDATA',bytes('runtime/brush.woff')).replace('<!-- OFL -->','<!--\n'+read('runtime/OFL.txt').replaceAll('--','—')+'\n-->')
.replace('/*ART*/',()=>JSON.stringify(files)).replace('/*SIM*/',()=>sim).replace('/*SOUNDS*/',()=>foley).replace('/*PLAY*/',()=>game)
const source=modules('play')
const renderer=source.slice(source.indexOf('const {sin'),source.indexOf('const q='))+source.slice(source.indexOf('const PX='),source.indexOf('const stageNames'))+modules('motion action soup')
const actor=read(lab+'actor.js').replace('/*RENDERER*/',()=>renderer)
const logic='(async()=>{\n'+[sim,js('runtime/stage.js'),js('runtime/sound.js'),modules('ink'),actor,js(lab+'main.js')].join('\n')+'\n})().catch(e=>{console.error(e);document.querySelector("footer").textContent="资源没有载入。请完整解压两个目录后再打开。"})'
const labHTML=read(lab+'template.html').replace('/*LAB*/',()=>logic)
new Function(html.split('<script>')[1].split('</script>')[0])
new Function(logic)
writeFileSync(join(base,'index.html'),html)
writeFileSync(join(base,lab,'index.html'),labHTML)
console.log('R2.3 · 游戏和微台已生成')
