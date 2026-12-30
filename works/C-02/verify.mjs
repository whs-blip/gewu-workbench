import {verify} from './checks.mjs'
const {e,record,list}=verify()
console.log('C-02 R1 PASS · P1–P6 ·',list.length,'份文件 · 3 × 3840×2160 · tick',e.shots[0].tick,'·',record)
