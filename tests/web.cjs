// Serve the same files under a project URL with no internet access. Delay or
// drop the optional download, and play a throw using the first set of maps.
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const out=fs.mkdtempSync(path.join(process.env.LAGORI_EVIDENCE||os.tmpdir(),'lagori-web-'));
const base='https://example.test/lagori-astra/';
async function retry(browser){
  const p=await browser.newPage();
  let first=true;
  await p.route('**/*',route=>{
    const url=new URL(route.request().url());
    assert.ok(url.href.startsWith(base));
    const file=url.pathname.slice(new URL(base).pathname.length)||'index.html';
    if(first&&file==='assets/preview.js'){
      first=false;
      return route.abort();
    }
    return route.fulfill({path:path.resolve(root,file)});
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#retry').click({timeout:5000});
  await p.locator('#loader').waitFor({state:'hidden'});
  await p.locator('#power').waitFor({state:'visible'});
  console.log('PASS retry a missing startup script');
  await p.close();
}
async function play(browser,fail){
  const p=await browser.newPage({viewport:{width:1440,height:830}});
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:96});
  const sizes=()=>p.evaluate(()=>['ground','people'].map(k=>LG.texture(k).image.width));
  let send;
  const gate=new Promise(resolve=>{send=resolve});
  let requests=0;
  await p.route('**/*',async route=>{
    const url=new URL(route.request().url());
    assert.ok(url.href.startsWith(base));
    const file=url.pathname.slice(new URL(base).pathname.length)||'index.html';
    if(file==='assets/detail.js'){
      requests++;
      if(fail)return route.abort();
      await gate;
    }
    return route.fulfill({path:path.resolve(root,file)});
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.locator('#loader').waitFor({state:'hidden'});
  assert.deepEqual(await sizes(),[2048,1280]);
  if(!fail)await shot('first');
  await p.keyboard.down('Space');
  await p.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=62);
  await p.keyboard.up('Space');
  await p.locator('#progress').waitFor({state:'visible',timeout:6000});
  send();
  await p.keyboard.down('e');
  await p.waitForTimeout(1100);
  assert.deepEqual(await sizes(),[2048,1280],'avoid changing textures during a chase');
  assert.equal(requests,1);
  await p.keyboard.press('Escape');
  await p.keyboard.up('e');
  if(!fail)await p.waitForFunction(()=>LG.texture('ground').image.width===3072);
  await p.locator('#newMatch').click();
  await p.locator('#power').waitFor({state:'visible'});
  assert.deepEqual(await sizes(),fail?[2048,1280]:[3072,2048]);
  assert.deepEqual(errors,[]);
  await shot(fail?'fallback':'full');
  console.log('PASS',fail?'play with full maps unavailable':'late texture upload between plays');
  await p.close();
}
(async()=>{
  console.log('Web checks in',out);
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{await play(browser,false);await play(browser,true);await retry(browser)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
