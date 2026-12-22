// Test the portable file without sibling assets, an HTTP server, or a network.
// Each process runs sequentially in a separate temporary browser profile.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const out=fs.mkdtempSync(path.join(process.env.LAGORI_EVIDENCE||os.tmpdir(),'lagori-check-'));
const only=path.join(out,'game');
fs.mkdirSync(only);
fs.copyFileSync(path.join(root,'build','Lagori.html'),path.join(only,'Lagori.html'));
console.log('Evidence in',out);
const modes=[
  ['launch'],['performance'],['smoke'],['rally'],['replay'],['defense'],
  ['match',1280,800],['loss',1280,800],['series',1440,900],['duel'],['pad'],['mouse'],
  ['touch',390,844,'portrait'],['touch',844,390,'landscape'],['menus',1280,720],
  ['audio'],['silent'],['motion']
];
const requested=process.argv.slice(2);
let count=0,failures=0;
for(const [mode,width=1366,height=768,name=mode] of modes){
  if(requested.length&&!requested.includes(name))continue;
  count++;
  const folder=path.join(out,name);
  fs.mkdirSync(folder);
  const t=Date.now();
  const result=spawnSync(process.execPath,[path.join(__dirname,'browser.cjs'),mode,width,height],{
    encoding:'utf8',timeout:120000,
    env:{...process.env,LAGORI_ROOT:only,LAGORI_HTML:'Lagori.html',LAGORI_EVIDENCE:folder}
  });
  const log=[result.stdout,result.stderr,result.error?.message].filter(Boolean).join('\n');
  fs.writeFileSync(path.join(folder,'test.log'),log);
  console.log(result.status===0?'PASS':'FAIL',name,((Date.now()-t)/1000).toFixed(1)+'s');
  if(result.status!==0){failures++;console.error(log.slice(-950))}
}
if(!count)throw new Error('No requested browser checks found.');
console.log(count-failures,'of',count,'checks passed.');
if(failures)process.exitCode=1;
