import {form} from './form.mjs'
import {writeFileSync} from 'node:fs'
let p={}
for(let [k,g]of Object.entries(form())){
 let f=a=>Array.from(a.array,x=>+x.toFixed(5))
 p[k]=[f(g.attributes.position),f(g.attributes.uv),f(g.index)]
}
writeFileSync(process.argv[2],JSON.stringify(p))
