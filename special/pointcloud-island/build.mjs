// Run "node build.mjs" to rebuild the portable offline edition without dependencies.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const get=name=>read('src/'+name,'utf8');
let html=get('index.html').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>\n'+get('style.css')+'\n</style>');
let code='(function(){\n"use strict";\nconst mod={};\n';
for(const src of ['depth-engine','audio','exporters','gpu','renderer','main']){
 let text=get(src+'.js'),exports=[];
 text=text.replace(/import\s*\{([^}]+)\}\s*from\s*'\.\/([\w-]+)\.js';/g,(_,what,from)=>'const {'+what+'}=mod["'+from+'"];');
 text=text.replace(/export (class|const|function) (\w+)/g,(_,kind,name)=>{exports.push(name);return kind+' '+name});
 if(src==='main'){
   const images=Object.fromEntries(['jatte','starry','honfleur','qianli'].map(name=>[name,'data:image/webp;base64,'+read('src/art/'+name+'.webp').toString('base64')]));
   text=text.replace("img.src='./art/'+p.id+'.webp'","img.src=("+JSON.stringify(images)+")[p.id]");
 }
 code+='mod["'+src+'"]=(()=>{\n'+text+'\nreturn {'+exports.join(',')+'};\n})();\n';
}
code+='})();';
new Function(code);
if(code.includes('</script'))throw Error('unexpected script terminator');
html=html.replace('<script type="module" src="./main.js"></script>',()=>'<script>\n'+code+'\n</script>');
write('index.html',html);
console.log('Offline build',Buffer.byteLength(html),'bytes');
