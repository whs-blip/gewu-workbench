import {initial,input,step,demo} from '../physics.mjs'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'houxi-')), cc=process.env.CXX||'g++'
try{
 const prog=join(dir,'check')
 execFileSync(cc,['-std=c++17','-O2',fileURLToPath(new URL('parity.cpp',import.meta.url)),'-o',prog])
 let rows=execFileSync(prog,{encoding:'utf8',maxBuffer:2e6}).trim().split('\n')
 let s=initial(),maxError={angle:0,light:0,cm:0},transitions=[]
 assert.equal(rows.length,6400)
 for(let i=0;i<rows.length;i++){
  for(let e of demo)if(e.tick===i)input(s,e.key,e.value)
  if(i===3700){input(s,'perlin',true);input(s,'distance',34)}
  if(i===5350)input(s,'cap',false)
  if(i===5700){input(s,'cap',true);input(s,'distance',78)}
  if(i===5800){input(s,'single',true);input(s,'distance',50)}
  let old=s.mode; step(s)
  if(i<3700&&s.mode!==old)transitions.push([s.tick,s.mode])
  let [t,mode,angle,light,n,drive,cm,r]=rows[i].split(' ').map(Number)
  assert.deepEqual([t,mode,n,drive,r],[s.tick,s.mode,s.beats,+s.drive,s.resets])
  for(let [k,v]of Object.entries({angle,light,cm})){
   let d=Math.abs(v-s[k]);assert(d<1e-8,k+' at '+t+' : '+d)
   maxError[k]=Math.max(maxError[k],d)
  }
 }
 console.log(JSON.stringify({source:createHash('sha256').update(readFileSync(new URL('../firmware/houxi/houxi.ino',import.meta.url))).digest('hex'),compiler:execFileSync(cc,['--version'],{encoding:'utf8'}).split('\n')[0],ticks:rows.length,transitions,maxError,beats:s.beats,resets:s.resets,discreteMismatch:0,compared:['mode','angle','light','beatCount','drive','cm','resetCount']},null,2))
}finally{rmSync(dir,{recursive:true,force:true})}
