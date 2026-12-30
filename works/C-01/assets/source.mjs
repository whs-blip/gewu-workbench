import * as T from '../runtime/three/three.module.js'
import {make,positions,surfaces} from '../forms.mjs'
import {writeFileSync} from 'node:fs'
let data=make(T)
console.log(Object.keys(data).length,Object.values(data).reduce((s,v)=>s+v.i.length/3,0))
writeFileSync(process.argv[2],JSON.stringify({data,positions,surfaces},(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v))
