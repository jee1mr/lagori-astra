// Offline browser smoke test. A frame clock makes a release at the same time reproducible.
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(process.env.LAGORI_ROOT||path.resolve(__dirname,'..'));
const out=process.env.LAGORI_EVIDENCE||fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lagori-astra-'));
const mode=process.argv[2]||'smoke';
const width=Number(process.argv[3])||1366,height=Number(process.argv[4])||768;
const url=pathToFileURL(path.join(root,process.env.LAGORI_HTML||'index.html')).href;
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try{
    const mobile=width<600||mode==='touch';
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:mode==='menus'?2:1,isMobile:mobile,hasTouch:mobile,offline:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
    p.on('console',m=>{if(m.type()==='error') {errors.push(m.text());console.error(m.text().slice(0,320))}});
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('External '+r.url())});
    const controlled=!['performance','launch','audio'].includes(mode);
    if(mode==='silent')await p.addInitScript(()=>{
      window.AudioContext=window.webkitAudioContext=undefined;
    });
    if(mode==='pad')await p.addInitScript(()=>{
      window.padsForTest=[0,1].map(index=>({
        index,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))
      }));
      Object.defineProperty(navigator,'getGamepads',{value:()=>padsForTest});
    });
    if(controlled)await p.addInitScript(()=>{
      let frame=0,queue=[];
      window.requestAnimationFrame=cb=>queue.push(cb);
      window.framesOf=(duration,rate=30)=>{
        if(!frame)frame=performance.now();
        for(let t=0;t<duration-.001;t+=1000/rate){
          frame+=Math.min(1000/rate,duration-t);
          const callbacks=queue;queue=[];callbacks.forEach(fn=>fn(frame));
        }
      };
    });
    const cold=Date.now();
    p.setDefaultTimeout(90000);await p.goto(url+(mode==='launch'?'':'?test=1'),{waitUntil:'domcontentloaded'});
    await p.evaluate(()=>Promise.all([document.fonts.ready,...LG.assetLoads]).then(()=>true));
    if(!controlled)console.log('Chrome',browser.version(),'page ready after',Date.now()-cold,'ms');
    const step=(ms,rate=20)=>p.evaluate(([ms,rate])=>window.framesOf(ms,rate),[ms,rate]);
    const state=()=>p.evaluate(()=>{
      const {game:g,view:v}=lagori;
      return {phase:g.phase,p:g.charge,time:g.clock,stones:g.count,result:g.result?.reason,score:g.score,side:g.side,
        controlled:g.human.name,target:g.targetId,ball:g.ball.mode,
        gl:v.renderer.info.render,camera:v.camera.position.toArray()};
    });
    const snap=async(name)=>{
      if(controlled)await step(18,60);
      await p.screenshot({path:path.join(out,name+'.jpg'),quality:94,timeout:13000});
      if(mode!=='launch')console.log(name,JSON.stringify(await state()));
    };
    if(controlled)await step(90);
    else await p.waitForTimeout(1000);
    await snap('start');
    assert.ok(await p.locator('#loader').isHidden(), 'loader');
    if(mode==='launch'){
      assert.equal(await p.evaluate(()=>typeof window.lagori),'undefined');
      await p.keyboard.down('Space');
      await p.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=62,null,{timeout:6000});
      await p.keyboard.up('Space');
      await p.locator('#progress').waitFor({state:'visible',timeout:5000});
      await p.keyboard.down('e');await p.waitForTimeout(1140);await snap('playing');
      await p.keyboard.press('Escape');await p.keyboard.up('e');
      assert.ok(await p.locator('#panel').isVisible());
      await p.locator('#newMatch').click();
      await p.locator('#power').waitFor({state:'visible',timeout:4000});
      assert.equal(await p.locator('#a').textContent(),'0');
    }
    if(mode==='silent'){
      await p.keyboard.down('Space');await step(774);await p.keyboard.up('Space');await step(1520);
      assert.equal((await state()).phase,'chase');
      assert.ok(await p.evaluate(()=>lagori.sound.failed));
    }
    if(mode==='mouse'){
      const cx=width*.5,cy=height*.5;
      await p.mouse.move(cx,cy);
      await p.mouse.down();await step(540);await p.keyboard.press('Escape');await p.mouse.up();
      await step(250);await p.keyboard.press('Escape');await step(120);
      assert.equal((await state()).phase,'aim');assert.equal((await state()).p,0);
      await p.mouse.down();await p.mouse.move(cx+height*.193,cy);await step(760);await p.mouse.up();
      await step(1700);
      assert.equal((await state()).result,'oneBounce');
      await snap('retire');
      await p.locator('#next').click({force:true});await step(80);
      assert.equal((await state()).controlled,'Kiran');
      await p.mouse.down();await step(772);await p.mouse.up();await step(1510);
      assert.equal((await state()).phase,'chase');
      const target=await p.locator('#objective').boundingBox();
      await p.mouse.click(target.x+target.width/2,target.y+target.height/2);
      await step(1250);
      assert.ok(await p.evaluate(()=>lagori.game.human.z<2));
      await p.mouse.click(cx,cy,{button:'right'});await step(60);
      assert.ok(await p.evaluate(()=>!!(lagori.game.human.jump||lagori.game.human.brace)),'mouse dodge');
      await p.keyboard.press('Escape');await p.locator('#newMatch').click({force:true});await step(120);
      assert.equal((await state()).controlled,'Arjun');assert.equal((await state()).stones,7);
      await p.keyboard.down('ArrowLeft');await step(311);await p.keyboard.up('ArrowLeft');
      assert.ok(await p.evaluate(()=>lagori.game.aimX<-.15));
      await p.keyboard.press('c');await step(65);assert.equal(await p.evaluate(()=>lagori.game.aimX),0);
      await p.keyboard.down('Space');await step(700);
      await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.keyboard.up('Space');
      assert.ok(await p.locator('#panel').isVisible());assert.equal((await state()).p,0);
    }
    if(mode==='pad'){
      const button=async(i,k,ms=50)=>{
        const set=on=>p.evaluate(([i,k,on])=>{padsForTest[i].buttons[k].pressed=on},[i,k,on]);
        await set(true);await step(ms);await set(false);await step(35);
      };
      await button(0,3);assert.ok(await p.locator('#instructions').isVisible());
      await button(0,1);assert.ok(await p.locator('#overlay').isHidden());
      await button(0,9);await button(0,13);await button(0,13);await button(0,13);
      assert.equal(await p.evaluate(()=>document.activeElement.id),'mode');
      await button(0,15);assert.equal(await p.locator('#mode').inputValue(),'duel');
      await p.locator('#newMatch').click({force:true});
      await p.evaluate(()=>padsForTest[1].axes[0]=.8);
      await button(0,0,780);
      assert.ok(await p.evaluate(()=>lagori.game.rival.x>1&&!lagori.game.held));
      await p.evaluate(()=>padsForTest[1].axes[0]=0);await step(1620);
      assert.equal((await state()).phase,'chase');
      await button(0,2,750);await snap('pads');
      assert.ok(await p.evaluate(()=>lagori.game.human.z<4));
      await p.evaluate(()=>padsForTest[1].connected=false);await step(125);
      assert.ok(await p.locator('#panel').isVisible());
      const stopped=(await state()).time;await step(240);assert.equal((await state()).time,stopped);
      await p.locator('#newMatch').click({force:true});await step(60);
      await p.evaluate(()=>padsForTest[0].buttons[0].pressed=true);await step(420);
      assert.ok((await state()).p>.25);
      await p.evaluate(()=>padsForTest[0].connected=false);await step(60);
      assert.ok(await p.locator('#panel').isVisible());assert.equal((await state()).p,0);
    }
    if(mode==='menus'){
      await p.keyboard.press('h');await snap('guide');
      await p.locator('#rules').click({force:true});await step(70);
      await snap('settings');
      await p.locator('#graphics').selectOption('smooth');
      await p.keyboard.press('Escape');await step(160);
      assert.ok(await p.evaluate(()=>lagori.view.tier===2));
      await snap('smooth');
      await p.keyboard.press('Escape');await p.locator('#graphics').selectOption('high');
      await p.keyboard.press('Escape');await step(140);
      assert.ok(await p.evaluate(()=>lagori.view.tier===0));await snap('high');
    }
    if(mode==='audio'){
      await p.keyboard.down('Space');
      await p.evaluate(()=>{
        const s=lagori.sound,a=s.ctx.createAnalyser();
        a.fftSize=2048;s.output.connect(a);
        const buf=new Float32Array(a.fftSize);
        window.report={};
        window.level=()=>{
          a.getFloatTimeDomainData(buf);
          return Math.max(...buf.map(x=>Math.abs(x)));
        };
        window.sampling=setInterval(()=>{
          const phase=lagori.game.phase;
          report[phase]=Math.max(report[phase]||0,level());
        },12);
      });
      await p.waitForTimeout(755);await p.keyboard.up('Space');
      const audio=await p.evaluate(async()=>{
        const s=lagori.sound;await s.ready;
        return {rate:s.ctx.sampleRate,clips:Object.keys(LG.samples).filter(k=>s.bank[k]),state:s.ctx.state};
      });
      console.log(audio);
      assert.equal(audio.state,'running');assert.equal(audio.clips.length,12);
      await p.waitForTimeout(1030);await p.keyboard.down('e');await p.waitForTimeout(2140);
      await p.keyboard.up('e');
      const peaks=await p.evaluate(()=>{clearInterval(sampling);return report});
      console.log('peaks',peaks);
      assert.ok(peaks.windup>.02&&peaks.chase>.1&&Math.max(...Object.values(peaks))<1);
      await p.keyboard.press('m');await p.waitForTimeout(380);
      const silence=await p.evaluate(()=>level());console.log('muted',silence);assert.ok(silence<.0001);
      await p.keyboard.press('m');await p.waitForTimeout(400);assert.ok(await p.evaluate(()=>level()>.001));
      await p.keyboard.press('Escape');await p.waitForTimeout(385);assert.ok(await p.evaluate(()=>level()<.0001));
    }
    if(mode==='touch'){
      const session=await p.context().newCDPSession(p);
      await p.evaluate(()=>{
        window.contacts=[];
        for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture']){
          window.addEventListener(name,e=>contacts.push([lagori.game.clock.toFixed(2),e.type,e.pointerId,e.target.id]));
        }
      });
      const centre=async sel=>{
        const box=await p.locator(sel).boundingBox();
        return {x:box.x+box.width/2,y:box.y+box.height/2};
      };
      const active=new Map();
      async function finger(id,sel){
        if(sel)active.set(id,{id,...await centre(sel)});
        await session.send('Input.dispatchTouchEvent',{type:sel?'touchStart':'touchEnd',touchPoints:[active.get(id)]});
        if(!sel)active.delete(id);
      }
      await finger(0,'#act');await step(404);
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
      active.clear();await step(240);
      assert.equal((await state()).phase,'aim');assert.equal((await state()).p,0);
      await finger(0,'#act');await step(752);await snap('mobile-charge');await finger(0);
      await step(1510);await snap('mobile-chase');assert.equal((await state()).phase,'chase');
      const m=await centre('#objective');
      await p.touchscreen.tap(m.x,m.y);
      await step(740);
      assert.ok(await p.evaluate(()=>lagori.game.human.z<4),'tap the marked stone');
      await finger(1,'#run');
      for(let i=0;i<80;i++){
        await step(144);
        const state=await p.evaluate(()=>{
          const g=lagori.game;
          return {result:g.result,alert:g.threat?.to===g.control&&!g.human.cool&&!g.human.brace};
        });
        if(state.result)break;
        if(state.alert){await finger(2,'#act');await step(22);await finger(2)}
      }
      await finger(1);await step(330);await snap('mobile-result');
      console.log(await p.evaluate(()=>contacts));
      assert.ok((await state()).result);assert.ok(await p.evaluate(()=>lagori.game.stats[0].stacks>0));
      const next=await centre('#next');await p.touchscreen.tap(next.x,next.y);await step(100);
      assert.equal((await state()).phase,'aim');
    }
    if(['match','loss','series'].includes(mode)){
      const full=mode==='series',goal=full?5:3;
      if(!full){
        await p.keyboard.press('Escape');
        await p.locator('#length').selectOption('3');
        await p.locator('#newMatch').click({force:true});await step(80);
      }
      const results=[];
      for(let turn=0;turn<40;turn++){
        const helping=mode==='match'||full&&turn>0;
        const curr=await state();
        if(curr.side==='attack'){
          await p.keyboard.down('Space');await step(780);await p.keyboard.up('Space');
          if(helping)await p.keyboard.down('e');
        }
        for(let i=0;i<145;i++){
          await step(225,16);
          const info=await p.evaluate(()=>{
            const tip=document.querySelector('#prompt').textContent;
            const danger=document.querySelector('#danger');
            return {end:!document.querySelector('#result').hidden,jump:!danger.hidden&&danger.textContent==='DODGE',
              tag:tip.includes('Throw at')};
          });
          if(info.end)break;
          if(helping&&(info.jump||info.tag))await p.keyboard.press('Space');
        }
        await p.keyboard.up('e');
        const end=await state();assert.ok(end.result,'round should end');
        results.push([curr.side,end.result,end.score.join('–')]);
        if(end.phase==='match')break;
        await p.keyboard.press('Enter');await step(60);
      }
      await step(520);await snap(mode+'-end');
      console.log(results,await p.evaluate(()=>lagori.game.stats));
      const final=await state();
      assert.equal(final.phase,'match');assert.ok(final.score.includes(goal));
      assert.equal(final.score[mode==='loss'?1:0],goal);
      if(full){
        assert.equal(results[0][2],'0–1');
        assert.ok(results.some(([side,why])=>side==='field'&&why==='tag'));
        assert.ok(results.some(([side,why])=>side==='attack'&&why==='stack'));
      }
      await p.keyboard.press('Enter');await step(240);
      const rematch=await state();
      assert.equal(rematch.phase,'aim');assert.deepEqual(rematch.score,[0,0]);
      assert.equal(rematch.stones,7);
    }
    if(mode==='duel'){
      await p.keyboard.press('Escape');
      await p.locator('#mode').selectOption('duel');
      await p.locator('#newMatch').click({force:true});await step(140);
      await p.keyboard.down('Space');await p.keyboard.down('ArrowLeft');await step(200);
      await p.keyboard.up('ArrowLeft');
      assert.ok(await p.evaluate(()=>lagori.game.rival.x<-.3&&lagori.game.aimX===0));
      await step(554);await snap('duel-throw');await p.keyboard.up('Space');
      await step(1720);await snap('duel-catch');
      for(let i=0;i<45&&!(await state()).result;i++){
        const q=await p.evaluate(()=>lagori.game.holder&&!lagori.game.weapon);
        if(q)await p.keyboard.press('Enter');
        await step(200);
      }
      await snap('duel-score');assert.deepEqual((await state()).score,[0,1]);
      await p.keyboard.press('Space');await step(88);
      await p.keyboard.down('Enter');await p.keyboard.down('KeyD');await step(220);
      await p.keyboard.up('KeyD');assert.ok(await p.evaluate(()=>lagori.game.human.x>.3&&lagori.game.aimX===0));
      await step(535);await snap('duel-orange');await p.keyboard.up('Enter');await step(1210);
      await p.keyboard.down('ShiftRight');await step(1270);
      assert.ok(await p.evaluate(()=>lagori.game.rival.z<2));
      await snap('duel-run');
      await p.keyboard.up('ShiftRight');await p.keyboard.press('Escape');
      await p.locator('#mode').selectOption('solo');
      await p.locator('#newMatch').click({force:true});await step(215);
      assert.ok((await state()).phase==='aim'&&await p.locator('#secondPlate').isHidden());
    }
    if(mode==='defense'){
      await p.keyboard.press('Escape');
      await p.locator('#first').selectOption('1');
      await p.locator('#newMatch').click({force:true});
      await step(100);
      await p.keyboard.down('d');await step(260);await p.keyboard.up('d');
      const x=await p.evaluate(()=>lagori.game.human.x);
      assert.ok(x>.5,'Catcher moves');
      await snap('keeper');
      await p.keyboard.down('a');await step(325);await p.keyboard.up('a');
      await step(1900);await snap('incoming');
      for(let i=0;i<25;i++){
        await step(120);
        if(await p.evaluate(()=>!!lagori.game.holder||!!lagori.game.result))break;
      }
      await snap('held');
      if((await state()).phase==='chase'){
        const feet=()=>p.evaluate(()=>{const h=lagori.game.holder;return [h.id,h.x,h.z]});
        const pos=await feet();
        await p.keyboard.down('a');await step(380);await p.keyboard.up('a');
        assert.deepEqual(await feet(),pos,'holder stays put');
        await p.keyboard.press('q');await step(410);await snap('pass');
        for(let i=0;i<10;i++){if((await state()).ball==='held')break;await step(110)}
        await snap('receive');
        await p.keyboard.press('Space');await step(340);await snap('tag');
        await step(620);await snap('point');
      }
    }
    if(mode==='replay'){
      await p.keyboard.down('Space');await step(775);await p.keyboard.up('Space');
      for(let i=0;i<36&&!(await state()).result;i++)await step(521,16);
      await step(670);await snap('tagged');
      const live=await state();assert.ok(live.result);
      await p.keyboard.press('r');await step(470);await snap('tv-slide');
      await step(1680);await snap('tv-contact');
      await p.keyboard.press('Space');await p.keyboard.press('c');await snap('tv-pile');
      const cursor=()=>p.evaluate(()=>Math.floor(lagori.playback.frame));
      const n=await cursor();await p.keyboard.press('ArrowRight');assert.equal(await cursor(),n+1);
      await p.keyboard.press('ArrowLeft');assert.equal(await cursor(),n);
      const box=await p.locator('#scrub').boundingBox();
      await p.mouse.click(box.x+box.width*.62,box.y+box.height*.5);
      assert.ok(await cursor()>n);
      await snap('tv-reverse');await p.keyboard.press('c');await snap('tv-match');
      await p.keyboard.press('s');await p.keyboard.press('Space');await step(440);
      assert.ok(await cursor()>n+5);
      await p.keyboard.press('c');
      const contact=await p.evaluate(()=>{
        const {tape}=lagori;
        return tape.count-1-Math.round(tape.at(tape.count-1).elapsed/LG.STEP);
      });
      await p.evaluate(frame=>lagori.playback.seek(frame),contact);
      await snap('tv-tag');
      const mark=await p.evaluate(()=>{
        const {view:v}=lagori,b=v.ball.position;
        const xy=v.project(b,b.y);
        return [xy.x/v.w,xy.y/v.h];
      });
      assert.ok(mark[0]>.38&&mark[0]<.62&&mark[1]>.28&&mark[1]<.8,'tag in frame');
      await p.keyboard.press('c');await snap('tv-tag-reverse');
      await p.keyboard.press('Space');await step(490);await snap('tv-bounce');
      await p.keyboard.press('Escape');await step(105);
      const after=await state();assert.equal(after.result,live.result);assert.deepEqual(after.score,live.score);
      assert.ok(await p.locator('#result').isVisible());
      await p.keyboard.press('Enter');await step(80);assert.equal((await state()).phase,'aim');
    }
    if(mode==='rally'){
      await p.keyboard.down('Space');await step(775);await p.keyboard.up('Space');
      await step(1010);await p.keyboard.down('e');
      let pictures=new Set();
      for(let n=0;n<95;n++){
        await step(165);
        const q=await p.evaluate(()=>{
          const g=lagori.game,p=g.human;
          return [!!g.result,g.threat?.to===p.id&&!p.brace&&!p.cool,p.action,p.carry>=0,p.jump>0];
        });
        if(q[0])break;
        if(q[1]){
          if(!pictures.has('threat')){await snap('threat');pictures.add('threat')}
          await p.keyboard.press('Space');
        }
        const frame=q[4]?'evade':q[2]||(q[3]?'carry':'');
        if(frame&&!pictures.has(frame)){pictures.add(frame);await snap(frame)}
      }
      await p.keyboard.up('e');await step(480);await snap('result');
      assert.equal((await state()).result,'stack');
      console.log(await p.evaluate(()=>lagori.game.stats));
      await p.keyboard.press('r');
      await p.evaluate(()=>{
        const {playback,tape}=lagori;
        playback.seek(tape.count-1-Math.round(tape.at(tape.count-1).elapsed/LG.STEP));
      });
      await snap('tv-stack');await p.keyboard.press('c');await snap('tv-stack-reverse');
    }
    if(mode==='performance'){
      async function bench(n) {
        console.log(await p.evaluate(n=>new Promise(done=>{
          const {view:v,game:g}=lagori;
          const a=[];let t=performance.now(),lastFrame=v.renderer.info.render.frame;
          function tick(){
            if(lastFrame===v.renderer.info.render.frame)return requestAnimationFrame(tick);
            lastFrame=v.renderer.info.render.frame;
            const now=performance.now();a.push(now-t);t=now;
            if(a.length<=n)return requestAnimationFrame(tick);
            a.shift();a.sort((a,b)=>a-b);
            done({phase:g.phase,n,tier:v.tier,fps:n*1000/a.reduce((x,y)=>x+y),median:a[Math.floor(n*.5)],p95:a[Math.floor(n*.95)],max:a[n-1],res:[v.canvas.width,v.canvas.height],draw:v.renderer.info.render});
          }
          requestAnimationFrame(tick);
        }),n));
      }
      console.log('Renderer',await p.evaluate(()=>{
        const gl=lagori.view.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
      }));
      await p.keyboard.down('c');await bench(100);await p.keyboard.up('c');
      await p.keyboard.down('Space');await p.waitForTimeout(774);await p.keyboard.up('Space');
      await p.waitForTimeout(1300);assert.equal((await state()).phase,'chase');
      await bench(120);await snap('perf');
    }
    if(mode==='motion'){
      await p.keyboard.down('Space');await step(770);await p.keyboard.up('Space');
      const probe=async()=>console.log(await p.evaluate(()=>{
        const {view:v,game:g}=lagori,a=v.actors[g.thrower.id];
        const expected=LG.release(g.thrower,true),b=v.ball.position;
        return [Math.round(g.thrower.time*1000),[b.x,b.y,b.z].map(x=>x.toFixed(3)),Math.hypot(b.x-expected.x,b.y-expected.y,b.z-expected.z).toFixed(3)]
      }));
      for(const [i,ms] of [70,85,82,45,5,6,24,120].entries()){
        await step(ms,120);await snap('wind'+i);await probe();
      }
    }
    if(mode==='smoke'){
      await p.keyboard.press('Space');await step(2650);
      await snap('miss');assert.equal((await state()).result,'miss');
      await p.keyboard.press('Enter');await step(100);
      await p.keyboard.down('Space');await step(762);await snap('charge');await p.keyboard.up('Space');
      await step(537);await snap('flight');await step(440);await snap('break');
      await step(870);await snap('chase');assert.equal((await state()).phase,'chase');
      await p.keyboard.press('Escape');await snap('pause');
      const t=(await state()).time;await step(340);assert.equal((await state()).time,t);await p.keyboard.press('Escape');
      await p.keyboard.down('w');await step(680);await p.keyboard.up('w');await snap('move');
      await p.keyboard.press('Space');await step(370);await snap('dodge');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
