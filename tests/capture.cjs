// Record an ordinary point from the packaged page. The only audio source
// is the game's output node. Neither system output nor microphones are used.
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const dir=fs.mkdtempSync(path.join(process.env.LAGORI_EVIDENCE||os.tmpdir(),'lagori-point-'));
const file=path.resolve(__dirname,'../build/Lagori.html');
const frames=[];
let captureLength;
async function play(){
  console.log('Capture in',dir);
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});
    const cdp=await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame',({data,sessionId,metadata})=>{
      cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      const name='shot-'+frames.length+'.jpg';
      fs.writeFileSync(path.join(dir,name),Buffer.from(data,'base64'));
      frames.push({name,time:metadata.timestamp});
    });
    await page.goto(pathToFileURL(file).href+'?test=1');
    await page.locator('#loader').waitFor({state:'hidden'});
    await page.keyboard.press('c');
    await page.evaluate(()=>lagori.sound.ready);
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:91,everyNthFrame:2});
    const audioStart=await page.evaluate(()=>{
      const s=lagori.sound;
      const dest=s.ctx.createMediaStreamDestination();
      s.output.connect(dest);
      const rec=new MediaRecorder(dest.stream,{mimeType:'audio/webm;codecs=opus'});
      const parts=[];
      rec.ondataavailable=e=>parts.push(e.data);
      window.saveMix=()=>new Promise(resolve=>{
        rec.onstop=()=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(new Blob(parts,{type:'audio/webm'}));
        };
        rec.stop();
      });
      const start=Date.now()/1000;rec.start();return start;
    });
    await page.waitForTimeout(580);
    await page.keyboard.down('Space');
    await page.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=63);
    await page.keyboard.up('Space');
    await page.keyboard.down('e');
    const start=Date.now();
    while(Date.now()-start<27000){
      const {end,dodge}=await page.evaluate(()=>{
        const danger=document.querySelector('#danger');
        return {end:!document.querySelector('#result').hidden,dodge:!danger.hidden&&danger.textContent==='DODGE'};
      });
      if(end)break;
      if(dodge)await page.keyboard.press('Space');
      await page.waitForTimeout(65);
    }
    await page.keyboard.up('e');
    await page.waitForTimeout(1280);
    const end=Date.now()/1000;
    captureLength=end-audioStart;
    const data=await page.evaluate(()=>saveMix());
    await cdp.send('Page.stopScreencast');
    fs.writeFileSync(path.join(dir,'mix.webm'),Buffer.from(data,'base64'));
    const result=await page.locator('#outcome').textContent();
    console.log(result,frames.length,'frames',Math.round((end-audioStart)*1000),'ms');
    if(!result||frames.length<20)throw new Error('No completed point captured');
    const list=['ffconcat version 1.0'];
    for(let i=0;i<frames.length;i++){
      const {name,time}=frames[i];
      const duration=Math.max(.004,(frames[i+1]?.time||end)-(i?time:audioStart));
      list.push('file '+name,'option framerate 240','duration '+duration.toFixed(6));
    }
    list.push('file '+frames.at(-1).name,'option framerate 240');
    fs.writeFileSync(path.join(dir,'frames.txt'),list.join('\n')+'\n');
  }finally{await browser.close()}
  // Both streams stop together. Some Chrome versions open the Opus encoder
  // after the first frame, so align on the end of the recording.
  const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','stream=duration',
    '-of','csv=p=0','-select_streams','a:0','-show_entries','packet=pts_time,duration_time',
    'mix.webm'],{cwd:dir,encoding:'utf8'}).split('\n').reduce((end,line)=>{
    const [t,d]=line.split(',').map(Number);
    return Number.isFinite(t+d)?Math.max(end,t+d):end;
  },0));
  const delay=Math.max(0,Math.round(1000*(captureLength-seconds)));
  execFileSync('ffmpeg',['-v','error','-f','concat','-safe','0','-i','frames.txt','-i','mix.webm',
    '-vf','fps=30,format=yuv420p','-c:v','libx264','-crf','21','-preset','veryfast','-threads','3',
    '-af','adelay='+delay+':all=1','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart','point.mp4'],{cwd:dir,stdio:'inherit'});
}
play().catch(e=>{console.error(e);process.exitCode=1});
