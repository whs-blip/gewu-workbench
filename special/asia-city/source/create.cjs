const fs=require('fs'),vm=require('vm'),path=require('path')
process.chdir(__dirname)
function read(n){return fs.readFileSync(n,'utf8')}
const code=['z','d','v','f'].map(n=>'const '+n+'='+JSON.stringify(read(n+'.glsl'))).concat(['utils','layout','trip','hall','stage','gpu'].map(n=>read(n+'.js'))).join('\n')
function png(name){return 'data:image/png;base64,'+fs.readFileSync('../art/'+name+'.png').toString('base64')}
const art=Array.from({length:20},(_,i)=>png('ART'+i)).concat(png('type'))
const sound='data:audio/mpeg;base64,'+fs.readFileSync('final.mp3').toString('base64')
const generated=read("screen.html").replace("%%CODE%%",()=>code).replace("%%WORKS%%",()=>read('index-works.json')).replace("%%SOUND%%",sound).replace("%%ART%%",()=>JSON.stringify(art))
new vm.Script(generated.split('<script>')[1].split('</script>')[0])
fs.writeFileSync('../index.html',generated)
console.log('OK  index.html',Buffer.byteLength(generated))
