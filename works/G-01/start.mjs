import {start} from '../../serve.mjs';
import {spawn} from 'node:child_process';

const {url}=await start(0);
const page=url+'/works/G-01/live.html';
console.log('日晷石苑 · 本机只读服务\n'+page+'\n按 Ctrl+C 停止');
const [cmd,...args]=process.platform==='win32'?['rundll32','url.dll,FileProtocolHandler']:process.platform==='darwin'?['open']:['xdg-open'];
if(!process.argv.includes('--no-open'))spawn(cmd,[...args,page],{stdio:'ignore'}).on('error',()=>console.log('请用浏览器打开上方地址。')).unref()
