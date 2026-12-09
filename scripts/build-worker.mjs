import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',png:'image/png'};
const files=['index.html','og-card.png',...readdirSync('dist/assets').map(name=>'assets/'+name)];
const assets=Object.fromEntries(files.map(file=>['/'+(file==='index.html'?'':file),[mime[file.split('.').pop()],readFileSync('dist/'+file).toString('base64')]]));
mkdirSync('dist/server',{recursive:true});
writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+readFileSync('worker/index.js','utf8'));
