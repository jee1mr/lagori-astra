// Package the already baked game. This needs Node only and makes no network requests.
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(base,file),'utf8');
const inline=(file,type)=>'data:'+type+';base64,'+fs.readFileSync(path.join(base,file),'base64');
const css=read('src/style.css').replace(/url\(\.\.\/(assets\/fonts\/[^)]+)\)/g,(_,file)=>'url("'+inline(file,'font/ttf')+'")');
const credits=['CREDITS.md','vendor/three-LICENSE.txt','assets/fonts/OFL.txt'].map(read).join('\n\n');
let html=read('index.html')
  .replace('href="assets/mark.svg"','href="'+inline('assets/mark.svg','image/svg+xml')+'"')
  .replace('<link rel="stylesheet" href="src/style.css">',()=>'<style>\n'+css+'\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>{
    const file=src.split('?')[0];
    const js=read(file==='assets/preview.js'?'assets/detail.js':file).replace(/<\/script/gi,'<\\/script');
    return '<script>\n'+js+'\n</script>';
  })
  .replace('</body>',()=>'<script type="text/plain" id="credits">\n'+credits+'\n</script>\n</body>');
if(/<(?:script|img) src=|<link rel="stylesheet"/.test(html))throw new Error('Unpacked reference');
const dir=path.join(base,'build');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'Lagori.html'),html);
console.log('Built build/Lagori.html, '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');
