// Local DevTools Protocol, no downloaded browser or npm packages.
import {spawn} from 'node:child_process'
import {mkdtemp,rm,access,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
async function findChrome(){
 if(process.env.CHROME_BIN)return process.env.CHROME_BIN
 const opts=['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
 for(let p of opts)try{await access(p);return p}catch{}
 throw Error('请用 CHROME_BIN 指定 Chromium 或 Chrome 可执行文件。')
}
export async function startBrowser(origin){
 const bin=await findChrome(),dir=await mkdtemp(join(tmpdir(),'c201-'))
 let args=['--headless','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--no-proxy-server','--disable-component-update','--disable-sync','--disable-breakpad','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+dir]
 if(process.env.C201_NO_SANDBOX==='1')args.push('--no-sandbox')
 let chrome=spawn(bin,[...args,'about:blank'],{stdio:['ignore','ignore','pipe']}),error='',ws,seq=0,pending=new Map()
 chrome.on('error',e=>error+=String(e))
 chrome.stderr.on('data',x=>error=(error+x.toString()).slice(-1400))
 async function close(){
  ws?.close()
  if(chrome.pid&&chrome.exitCode===null&&chrome.signalCode===null){let p=once(chrome,'exit');chrome.kill();await Promise.race([p,wait(2000,null,{ref:false})]);if(chrome.exitCode===null&&chrome.signalCode===null)chrome.kill('SIGKILL')}
  await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:170})
 }
 try{
  let port
  for(let i=0;i<160;i++){
   try{port=(await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0];if(port)break}catch{}
   if(chrome.exitCode!==null)break
   await wait(100)
  }
  if(!port)throw new Error('Chromium failed: '+error)
  let tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
  await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no})
  const logs={errors:[],external:[],failures:[],local:0}
  ws.onmessage=e=>{
   let {id,result,error,method,params:p}=JSON.parse(e.data)
   if(id&&pending.has(id)){let {ok,no,t}=pending.get(id);pending.delete(id);clearTimeout(t);if(error)no(Error(JSON.stringify(error)));else ok(result);return}
   if(method==='Runtime.exceptionThrown')logs.errors.push(p.exceptionDetails.exception?.description||p.exceptionDetails.text)
   if(method==='Runtime.consoleAPICalled'&&p.type==='error')logs.errors.push(p.args.map(x=>x.value||x.description).join(' '))
   if(method==='Log.entryAdded'&&p.entry.level==='error')logs.errors.push(p.entry.text)
   if(method==='Network.requestWillBeSent'){
    let url=p.request.url
    if(url.startsWith(origin+'/'))logs.local++
    else if(!/^(data:|blob:|about:)/.test(url))logs.external.push(url)
   }
   if(method==='Network.responseReceived'&&p.response.status>=400)logs.failures.push(p.response.url)
   if(method==='Network.loadingFailed'&&!p.canceled)logs.failures.push(p.errorText)
  }
  function call(method,params={}){
   return new Promise((ok,no)=>{
    let id=++seq,t=setTimeout(()=>{pending.delete(id);no(Error('CDP timeout '+method))},30000)
    pending.set(id,{ok,no,t});ws.send(JSON.stringify({id,method,params}))
   })
  }
  for(let name of ['Page','Runtime','Network','Log'])await call(name+'.enable')
  const evaluate=async expression=>{
   const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
   return r.result.value
  }
  const ready=async (path)=>{
   for(let i=0;i<160;i++){
    try{if(await evaluate('location.href==='+JSON.stringify(path)+' && document.readyState==="complete"')){await evaluate('document.fonts.ready.then(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))');return}}catch(e){if(i>145)throw e}
    await wait(75)
   }
   throw Error('Page timeout '+path)
  }
  async function open(path){await call('Page.navigate',{url:origin+path});await ready(origin+path)}
  async function metrics(width,height){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await wait(70)}
  async function capture(format='png'){
   let r=await call('Page.captureScreenshot',{format,fromSurface:true,...(format==='webp'?{quality:90}:{})})
   return Buffer.from(r.data,'base64')
  }
  return {logs,call,evaluate,ready,open,close,metrics,capture}
 }catch(e){await close();throw e}
}
