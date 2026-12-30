import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
import {derive,read,data,inventory,sha} from './collect.mjs'
import {base,triggers,outputs} from './physics.mjs'
const required=[
 'README.md','SKILL.md','CREDITS.md','KNOBS.json','live.html','explainer.html','serve.mjs','register.mjs','verify.mjs','collect.mjs','unit.mjs','browser-test.mjs',
 'records.html','finish.mjs','main.mjs','physics.mjs','desk.css','scene.mjs','ink.mjs','forms.mjs','examples/preset.json','examples/replay.json',
 ...['preset','replay','knobs','evidence','metric'].map(s=>'schemas/'+s+'.schema.json'),
 ...['build_assets.py','textures.py','source.mjs','preview.mjs','asset-manifest.json','REBUILD.md','five.blend','five.glb','vertex-ao.bin','silk.wav','rough.webp','contact.py','studio.py','receiver-ao.bin','interior.hdr','plaster.webp','npm-1935.png','met-48487.webp','fan.webp','atelier.webp','garden.webp','silk-weave.webp','wood.webp','grain.webp','patina.webp','paper.webp'].map(s=>'assets/'+s),
 ...['game','dissolve','xray','world','duck','lamp','silk','opera','bowl'].map(k=>'assets/previews/'+k+'.webp'),
 'runtime/draco/draco_decoder.wasm','runtime/draco/draco_wasm_wrapper.js','runtime/THREE-LICENSE','runtime/DRACO-LICENSE',
 ...['core','module','tsl','webgpu'].map(k=>'runtime/three/three.'+k+'.js')
]
function same(a,b){
 if(typeof b==='number'&&typeof a==='number'){assert(Math.abs(a-b)<=1e-11*Math.max(1,Math.abs(b)));return}
 if(typeof b!=='object'||b===null)return assert.equal(a,b)
 assert.equal(Array.isArray(a),Array.isArray(b));assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort())
 for(let key in b)same(a[key],b[key])
}
export function check(){
 const pin=data('EVIDENCE.sha256').toString().trim()
 assert.equal(pin,sha('EVIDENCE.json')+'  EVIDENCE.json','EVIDENCE.json 全文件 SHA-256 不符')
 const ev=read('EVIDENCE.json'),{files,...tested}=ev,found=new Set(inventory())
 for(const f of required)assert(files[f]&&found.has(f),'缺件 '+f)
 for(const [f,hash] of Object.entries(files)){
  assert(found.has(f),'不在包内 '+f)
  assert.equal(sha(f),hash,'文件有变动 '+f)
  if(f.endsWith('.json'))read(f)
 }
 same(tested,derive())
 const m=read('assets/asset-manifest.json'),b=data('assets/five.glb')
 assert(m.authoring.startsWith('5.'));assert.equal(b.toString('ascii',0,4),'glTF')
 assert.equal(b.readUInt32LE(8),b.length)
 const gltf=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
 assert.equal(gltf.meshes.length,m.meshes);assert(m.meshes>0)
 for(const g of gltf.meshes)for(const p of g.primitives)assert(p.extensions.KHR_draco_mesh_compression&&p.attributes.COLOR_0!==undefined)
 assert.equal(data('assets/vertex-ao.bin').length,Object.values(m.aoSpans).reduce((n,p)=>n+p[1],0))
 for(const [k,v] of Object.entries(m.files)){
  const p='assets/'+k
  assert.equal(files[p],v.sha256);assert.equal(data(p).length,v.size)
  if(k.endsWith('.webp'))assert.equal(data(p).toString('ascii',8,12),'WEBP')
 }
 assert.equal(data('assets/receiver-ao.bin').length,683660)
 const render=data('evidence/studio.png')
 assert.deepEqual([render.readUInt32BE(16),render.readUInt32BE(20)],[3840,2160])
 const k=read('KNOBS.json')
 assert.deepEqual(k.球形溶解.map(t=>t[4]),base.fx)
 for(const [key,tuple] of Object.entries(k.参数)){assert.equal(tuple.length,5);assert.equal(tuple[4],base[key])}
 assert.deepEqual(k.联动.动作,triggers);assert.deepEqual(k.联动.回应,outputs)
 assert.deepEqual(read('examples/preset.json').seed,base)
 for(const [f,n] of [['SKILL.md',5],['CREDITS.md',3]]){
  const text=data(f).toString()
  if(n===5)assert(/^---\r?\nname: [\w-]+\r?\ndescription: .+\r?\n---/.test(text))
  const sections=text.split(/^## .+$/m).slice(1)
  assert(sections.length===n&&sections.every(s=>s.trim()))
 }
 const html=data('live.html').toString()
 const im=JSON.parse(html.match(/<script type="importmap">([^<]+)</)[1])
 assert.deepEqual(im.imports,{three:'../../vendor/three/three.module.js','three/webgpu':'../../vendor/three/three.webgpu.js','three/tsl':'../../vendor/three/three.tsl.js','three/addons/':'../../vendor/addons/'})
 assert(html.includes('href="../../portal/index.html" id="brand"')&&html.includes('href="../../mark.svg"'))
 for(const f of ['live.html','explainer.html','records.html'])assert(!/(?:src|href)=["'](?:https?:)?\/\//i.test(data(f).toString()))
 return ev
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const e=check()
 console.log('PASS',Object.keys(e.probes).join(' '),'·',Object.keys(e.files).length,'个已校验文件 · 同机位三态及书房 4K · 五器近景 · Cycles 材质审看')
}
