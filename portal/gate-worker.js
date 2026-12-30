import {scan} from './gate.js';
self.onmessage=async ({data:{entries,baseline,registry,protocol}})=>{
  try {
    const report=await scan(entries,baseline,{registry,protocol,progress:(done,count)=>postMessage({done,count})});
    postMessage({report});
  } catch {
    postMessage({failure:'目录读取或基准格式异常，未签发结果。'});
  }
};
