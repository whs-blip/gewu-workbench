import {sha256} from '../../../vendor/sha256/sha256.js'

// 签发流为按原行序与字段序 JSON.stringify 得到的 UTF-8 字节，不计文件缩进和换行。
export const expected='2fc4f58252175d97cf3f4d6018e3fdbcccaebd8481b1615d77ac3bd63d24d14f'
export const causes=Object.freeze(['Disease','Wounds','Other'])
const rates=causes.map(k=>k+'.rate')
const fields=['Army',...causes,...rates]
const freeze=Object.freeze
export const canonical=rows=>JSON.stringify(rows)
export function verifyBytes(stream){
 const hash=sha256(stream)
 return freeze({hash,expected,tampered:hash!==expected})
}

// 月年化率在原表中保留一位小数。以十分之一为单位求和，最后还原量纲。
function period(rows){
 const sum={},mean={}
 for(const key of fields){
  const scale=key.endsWith('.rate')?10:1
  sum[key]=rows.reduce((a,x)=>a+Math.round(x[key]*scale),0)/scale
  mean[key]=sum[key]/rows.length
 }
 return freeze({sum:freeze(sum),mean:freeze(mean),from:rows[0].date,to:rows.at(-1).date})
}
export function summarize(rows){
 const first=period(rows.slice(0,12)),second=period(rows.slice(12))
 const drop={}
 for(const k of fields)drop[k]=100*(first.sum[k]-second.sum[k])/first.sum[k]
 return freeze({first,second,all:period(rows),drop:freeze(drop)})
}

export function createLedger(data){
 const stream=canonical(data)
 let status=verifyBytes(stream)
 if(status.tampered)throw Object.assign(Error('账本指纹异常，已拒绝装载。请还原原文件。'),status)
 const rows=freeze(JSON.parse(stream).map(freeze)),totals=summarize(rows)
 const listeners=new Set()
 function check(bytes){
  status=verifyBytes(bytes)
  for(const fn of listeners)fn(status)
  return status
 }
 function tamper(){
  const copy=JSON.parse(stream)
  copy.find(r=>r.date==='1855-01').Disease++
  return check(canonical(copy))
 }
 return freeze({rows,totals,view:()=>status,check,tamper,restore:()=>check(stream),
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}})
}

// 两期共用同一参考半径。等角扇区的面积比是半径比的平方。
export const reference=rows=>rows.find(r=>r.date==='1854-12')['Disease.rate']
export function rose(v1,v2,mode=0){
 if(!(v1>0&&v2>=0&&Number.isFinite(v1+v2)))throw RangeError('比较需正基准及非负观测值')
 const k=v2/v1,r1=1,r2=mode===1?k:Math.sqrt(k)
 const areaRatio=(r2*r2)/(r1*r1)
 const lf=k===1?null:(areaRatio-1)/(k-1)
 return {r1,r2,k,areaRatio,lf}
}

// 比较对象固定为相邻两月，浏览别的月份时截断造成的放大仍可复核。
export function bars(rows,pct=0){
 if(!Number.isFinite(pct)||pct<0||pct>65)throw RangeError('截断范围为 0–65%')
 const a=reference(rows),b=rows.find(r=>r.date==='1855-01')['Disease.rate']
 const base=Math.min(a,b)*pct/100
 const ratio=b/a,visualRatio=(b-base)/(a-base),lf=(visualRatio-1)/(ratio-1)
 const values=rows.map(row=>rates.map(k=>row[k]))
 const heights=values.map(group=>group.map(v=>v<base?null:v-base))
 const hidden=heights.flat().filter(v=>v===null).length
 return {base,ratio,visualRatio,lf,alarm:lf>1+1e-9,a,b,values,heights,hidden,max:Math.max(...values.flat())}
}
