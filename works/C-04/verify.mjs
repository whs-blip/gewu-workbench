import {verify} from './checks.mjs'
const {e,record,list}=verify()
console.log('C-04 R1 PASS · P1–P6 ·',list.length,'份文件 · 4 × 3840×2160 · tick',e.shots[0].tick,'·',record)
