import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=f=>fs.readFileSync('web/'+f,'utf8');
const svg=f=>'data:image/svg+xml;base64,'+fs.readFileSync('web/'+f).toString('base64');
const faces=Object.fromEntries(fs.readdirSync('web/tiles').filter(f=>f.endsWith('.svg')).map(f=>[f.split('.')[0],svg('tiles/'+f)]));
const script=src=>'<script>'+src.replaceAll('</script','<\\/script')+'</script>';
const license=read('vendor/MAJIANG-LICENSE.txt')+'\n'+read('vendor/TILES-LICENSE.txt')+'\n'+read('vendor/lucide-LICENSE.txt');
const html=read('index.html')
 .replaceAll('tenbou.svg',()=>svg('tenbou.svg'))
 .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>'<style>'+read(f)+'</style>')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>script(read(f)))
 .replace('</head>',()=>script('window.FACES='+JSON.stringify(faces)+';window.LICENSE_TEXT='+JSON.stringify(license))+'</head>');
fs.writeFileSync('Tenbou.html',html);
console.log('Tenbou.html',Object.keys(faces).length,'faces',html.length,'bytes');
