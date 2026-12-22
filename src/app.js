(function(L){
'use strict';
const {Match,View,sides,clamp,dist,STEP}=L;
const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches;
const keys=new Set(),pitch=$('pitch');
const hud={};
for(const el of document.querySelectorAll('[id]'))hud[el.id]=el;
if(!hud.retry.hidden)return;
hud.status.textContent='Starting the match';
const game=new Match(),sound=new L.Audio();
const tape=new L.Tape();
let view;
try {view=new View(pitch,game)}
catch(error){console.error(error);hud.status.textContent='Could not start 3D. Enable WebGL and reload.';hud.retry.hidden=false;return}
let paused=false,last=performance.now(),debt=0,now=0;
let pointer=null,joystick=null,routeTouch=null,joyX=0,joyZ=0,announced=0,announcement='';
let currentResult=null;
const playback=new L.Playback(hud,view,tape,exitReplay);
const pads=new L.Pads(controller,()=>{
  if(!paused&&!game.result&&(game.live||!game.ready||game.held))pause('menu');
  else game.cancel();
});
function menuPad(k){
  const items=Array.from(hud.panel.querySelectorAll('select,input,summary,button')).filter(x=>x.getClientRects().length);
  const current=document.activeElement,index=items.indexOf(current);
  if(k===1||k===9){pause(false);return}
  if(k===3){hud.rules.click();return}
  if(k===12||k===13){
    const i=(index+items.length+(k===12?-1:1))%items.length;
    items[i].focus();items[i].scrollIntoView({block:'nearest'});return;
  }
  if(k===0&&(current.tagName==='BUTTON'||current.tagName==='SUMMARY')){current.click();return}
  if(k!==14&&k!==15)return;
  const dir=k===14?-1:1;
  if(current.tagName==='SELECT'){
    current.selectedIndex=clamp(current.selectedIndex+dir,0,current.options.length-1);
    current.dispatchEvent(new Event('change'));
  }else if(current===hud.volume){
    current.value=clamp(+current.value+dir*5,0,100);current.dispatchEvent(new Event('input'));
  }
}
function controller(team,k,on){
  if(!on){
    if(k===0&&!paused&&!playback.active)game.release(team);
    return;
  }
  sound.begin();
  if(playback.active){
    if(k===1||k===9)exitReplay();
    else if(k===0)playback.toggle();
    else if(k===2)playback.changeSpeed();
    else if(k===3)playback.angle();
    else if(k===14||k===15)playback.skip(k===14?-1:1);
    return;
  }
  if(paused){menuPad(k);return}
  if(k===9){pause('menu');return}
  if(k===8){mute();return}
  if(game.result){
    if(k===0)next();else if(k===3)replay();
    return;
  }
  if(k===3)pause('help');
  else if(k===0)game.press(team);
  else if(team!==game.attack){
    if(k===1)game.pass();
    if(k===4||k===14)game.cycle(-1);
    if(k===5||k===15)game.cycle(1);
  }else if(k===1)game.aim(0,.255);
}
function replay(){
  if(paused||!game.result||tape.count<2)return;
  resetInput();sound.pause(true);playback.begin();
  last=performance.now();debt=0;
}
function exitReplay(){
  playback.end();resetInput();view.update(game,0);ui();sound.pause(false);
  pitch.focus({preventScroll:true});last=performance.now();debt=0;
}
function buttonAction(fn){return e=>{e.currentTarget.blur();fn(e)}}
function replace(id,v){if(hud[id]._last!==v){hud[id].innerHTML=v;hud[id]._last=v}}
function write(id,v){if(hud[id].textContent!==String(v))hud[id].textContent=v}
function key(k){return '<kbd>'+k+'</kbd>'}
function at(id,visible,p,y,offset=0,anchor=true){
  const o=hud[id];o.hidden=!visible;if(!visible)return;
  const u=view.project(p,y);
  o.style.transform='translate3d('+u.x.toFixed(2)+'px,'+(u.y+offset).toFixed(2)+'px,0)'+(anchor?' translate(-50%,-100%)':'');
}
function say(v,duration=1){announcement=v;announced=game.clock+duration}
function events(){
  for(const e of game.events){
    sound.play(e,game);
    view.onEvent(e);
    if(e.type==='break')say(game.duel?sides[game.attack].name.toUpperCase()+' REBUILD':game.attack?'FIELD THE BALL':'REBUILD!',.90);
    if(e.type==='evade'&&game.controlled(game.players[e.id]))say('NICE DODGE',.76);
    if(e.type==='stack'&&e.count<7&&game.controlled(game.players[e.id]))say('+1 STONE',.58);
    if(e.type==='set'){announced=0;tape.reset()}
  }
  game.events.length=0;
}
function renderResult(){
  const g=game,r=g.result,done=g.phase==='match';
  $('result').hidden=!r;
  hud.replay.hidden=!r||tape.count<2;
  if(!r){currentResult=null;return}
  if(r===currentResult)return;currentResult=r;
  const team=sides[r.next].name;
  const descriptions={
    miss:['Missed','Try again. '+(3-g.try)+(g.try===2?' throw left.':' throws left.')],
    retired:['Next player',g.thrower.name+' used all three throws.'],
    oneBounce:['Caught on one bounce','Next up for '+team+' · '+sides[g.attack].names[(g.batter+1)%7]],
    exhausted:['Side change','All seven throwers are out. '+team+' throw next.'],
    catch:['Clean catch','Caught before the bounce. '+team+' take over.'],
    stack:['Lagori!','All seven back up. '+team+' throw again.'],
    tag:['Tagged!',g.players[r.by]?.name+' hit '+g.players[r.tagged]?.name+' below the knee. '+team+' throw next.']
  };
  const [title,line]=descriptions[r.reason];
  write('winner',done?'Final score  '+g.score[0]+' – '+g.score[1]:r.winner>=0?team+'  +1':r.swap?'Side change':team);
  write('outcome',done?team+' win':title);
  hud.result.classList.toggle('final',done);
  hud.reason.hidden=done;hud.summary.hidden=!done;
  if(done){
    const a=g.stats[0],b=g.stats[1];
    const rows=[['Stacks hit',a.breaks+' / '+a.throws,b.breaks+' / '+b.throws],
      ['Stones placed',a.stacks,b.stacks],['Tags',a.tags,b.tags],['Clean catches',a.catches,b.catches],
      ['Passes',a.passes,b.passes],['Dodges',a.dodges,b.dodges]];
    replace('breakdown',rows.map(([title,l,r])=>'<tr><td>'+l+'</td><th scope="row">'+title+'</th><td>'+r+'</td></tr>').join(''));
  }else write('reason',line);
  write('next',done?'Play again':r.swap?(g.duel?'Switch sides':r.next===0?'Attack':'Defend'):r.reason==='miss'?'Try again':'Next throw');
}
function splitGuide(g){
  for(let i=0;i<2;i++){
    const p=i?g.rival:g.human,attacking=i===g.attack;
    const using=pads.slots[i].active,id=i?'2':'';
    const move=using?'Stick':i?'Arrows':'WASD',act=using?'A':i?'Enter':'Space';
    const pass=using?'B':i?'/':'Q',run=using?'X':i?'R Shift':'E';
    const hold=g.live&&g.holder===p;
    const job=attacking?(g.live?'Rebuild':'Throw'):(hold?'Ball in hand':g.live?'Field':'Catch');
    write('role'+id,'P'+(i+1)+' · '+job);
    replace('name'+id,'<small>'+String(p.num).padStart(2,'0')+'</small>'+p.name);
    let hint=key(move)+(attacking?' Aim':' Move')+' '+key(act)+(attacking?' Throw':' Dive');
    if(g.live&&attacking)hint=key(run)+' Run '+key(act)+' Dodge';
    if(g.live&&!attacking)hint=hold?key(pass)+' Pass '+key(act)+' Tag':key(move)+' Chase';
    replace('tries'+id,hint);
  }
  const act=pads.slots[g.attack].active?'A':g.attack?'Enter':'Space';
  const tip=g.live?(g.threat?.to===g.thrower.id?key(act)+' Dodge!':g.holder?'Target · <b>'+g.players[g.targetId].name+'</b>':'Stack · '+g.count+' of 7'):
    g.ready?'Hold '+key(act)+' · Release in <b>green</b>':'Throw '+g.try+' of 3';
  replace('prompt',tip);
}
function ui(){
  const g=game,p=g.duel?g.thrower:g.human,b=g.ball;
  const attack=g.attack===0,live=g.live,aim=g.ready,throwing=aim||g.phase==='windup'&&g.userThrows;
  const run=live&&g.userThrows,field=live&&g.userFields,hasBall=field&&!!g.holder;
  write('a',g.score[0]);write('b',g.score[1]);write('goal','First to '+g.options.goal);
  hud.home.classList.toggle('attacking',attack);hud.away.classList.toggle('attacking',!attack);
  renderResult();
  hud.bottom.hidden=!!g.result;hud.progress.hidden=!live;
  hud.touchButtons.hidden=!!g.result||g.duel;hud.pass.hidden=!hasBall;hud.run.hidden=!run;
  hud.secondPlate.hidden=!g.duel;hud.shortcuts.hidden=g.duel;
  hud.act.hidden=!!g.result||attack&&!aim&&!live||field&&!hasBall;
  write('act',aim?'Throw':run?'Dodge':hasBall?'Tag':'Dive');
  if(live){
    write('built',g.count+' / 7');
    replace('bars',Array.from({length:7},(_,i)=>'<i class="'+(i<g.count?'up':'')+'"></i>').join(''));
  }
  const threat=g.threat,opponent=g.players[threat?.to];
  const alert=!!threat,me=opponent===p;
  hud.playerMark.firstElementChild.textContent=g.duel?'P1':'YOU';
  const clear=view.showMarkers;
  at('playerMark',clear&&(live||!attack)&&!g.result&&opponent!==g.human,g.human,1.90+L.jumpHeight(g.human),-2);
  at('otherMark',clear&&g.duel&&(live||attack)&&!g.result&&opponent!==g.rival,g.rival,1.90+(g.rival?L.jumpHeight(g.rival):0),-2);
  at('danger',alert,opponent,2.06+(alert?L.jumpHeight(opponent):0),-8);
  if(alert)hud.danger.firstElementChild.textContent=me?p.brace||p.jump?'JUMP':p.cool>0?'MOVE':'DODGE':'TARGET';
  const o=g.objective;
  at('objective',clear&&run&&o,o,.25+(p.carry>=0?g.count*L.H:0),-8);
  if(run&&o)hud.objective.firstElementChild.textContent=p.carry>=0?'STACK':'PICK UP';
  const ball=view.ball.position;
  at('ballMark',clear&&(live||!attack&&g.phase==='flight'),ball,ball.y,0,false);
  at('aim',aim,{x:g.aimX,z:0},g.aimY,0,false);
  hud.notice.hidden=announced<=g.clock||!!g.result;
  write('notice',announcement);
  hud.power.hidden=!throwing;
  if(throwing){
    const n=g.charge*100;
    const [left,right]=g.zone;
    hud.fill.style.width=n+'%';hud.needle.style.left=n+'%';hud.zone.style.left=left*100+'%';hud.zone.style.width=(right-left)*100+'%';
    write('percent',Math.round(n)+'%');
  }
  if(g.duel){splitGuide(g);return}
  let role='',extra='',tip='',actions='';
  if(aim||throwing){
    role='Your throw';
    extra=[0,1,2].map((n)=>'<svg style="opacity:'+(n+1<g.try?.27:1)+'"><use href="#ballIcon"/></svg>').join('')+'<span>Throw '+g.try+' of 3</span>';
    tip=g.held?'Release in the <b>green zone</b>':touch?'Hold <b>Throw</b> · Release in green':'Hold '+key('Space')+' · Release in <b>green</b>';
    actions='<div>'+key('←')+key('↑')+key('↓')+key('→')+' Aim</div><div>'+key('H')+' How to play</div>';
  }else if(run){
    role='Rebuild';extra=p.brace?'Jump set':p.cool>.02?'Dodge in '+p.cool.toFixed(1)+'s':'Dodge ready';
    tip=me?(p.brace||p.jump?'Jumping!':p.cool>0?'Move out of the way!':(touch?'Tap <b>Dodge</b>':key('Space')+' Jump the throw!')):
      !o?'Teammate stacking · Keep moving':g.input.route?p.carry>=0?'Returning to the <b>square</b>':'Going for the <b>stone</b>':
      (touch?'Hold <b>Run</b>':'Hold '+key('E'))+(p.carry>=0?' to <b>stack</b>':' to <b>pick up</b>');
    actions='<div>'+key('WASD')+' Move</div><div>'+key('Space')+' Dodge</div>';
  }else if(field){
    role=hasBall?'Ball in hand':'Fielding';
    extra=hasBall?'Target · '+g.players[g.targetId]?.name:'Chasing the ball';
    tip=hasBall?(touch?'Tap a runner to tag':key('Space')+' Throw at <b>'+g.players[g.targetId]?.name+'</b>'):'Intercept the <b>ball</b>';
    actions=hasBall?'<div>'+key('A')+key('D')+' Target</div><div>'+key('Q')+' Pass</div>':'<div>'+key('WASD')+' Move</div>';
  }else if(!attack){
    role='Catch the throw';extra='Pune  ·  Throw '+g.try+' of 3';
    tip=touch?'Drag to move · Tap Dive':key('A')+key('D')+' Move your catcher';
    actions='<div>'+key('Space')+' Dive</div>';
  }else role='Your throw';
  if(pads.slots[0].active){
    if(throwing){
      tip='Hold '+key('A')+' · Release in <b>green</b>';
      actions='<div>'+key('Stick')+' Aim</div><div>'+key('Y')+' How to play</div>';
    }else if(run){
      tip=me?key('A')+' Dodge!':'Hold '+key('X')+' to '+(p.carry>=0?'stack':'pick up');
      actions='<div>'+key('Stick')+' Move</div><div>'+key('A')+' Dodge</div>';
    }else if(hasBall){
      tip=key('A')+' Tag <b>'+g.players[g.targetId]?.name+'</b>';
      actions='<div>'+key('LB')+key('RB')+' Target</div><div>'+key('B')+' Pass</div>';
    }else if(!attack){
      tip=key('Stick')+(live?' Intercept the ball':' Move your catcher');
      actions=live?'':'<div>'+key('A')+' Dive</div>';
    }
  }
  write('role',role);
  replace('name','<small>'+String(p.num).padStart(2,'0')+'</small>'+p.name);
  replace('tries',extra);replace('shortcuts',actions);replace('prompt',tip);
}
function resetInput(){
  keys.clear();pointer=null;joystick=null;routeTouch=null;joyX=joyZ=0;hud.stick.hidden=true;game.cancel();
}
function pause(page){
  paused=!!page;hud.overlay.hidden=!paused;
  resetInput();sound.pause(paused);
  if(page){
    const help=page==='help';write('panelTitle',help?'How to play':'Paused');
    hud.instructions.hidden=!help;hud.options.hidden=help;
    write('rules',help?'Settings':'How to play');
    hud.panel.scrollTop=0;
    hud.resume.focus({preventScroll:true});
  }else pitch.focus({preventScroll:true});
  debt=0;last=performance.now();
}
function next(){resetInput();game.next();events();ui()}
function refreshAudio(){
  hud.volume.value=Math.round(sound.volume*100);
  hud.sound.querySelector('use').setAttribute('href',sound.muted?'#quietIcon':'#soundIcon');
  hud.sound.title=sound.muted?'Unmute (M)':'Mute (M)';
  hud.sound.setAttribute('aria-label',hud.sound.title);
}
function mute(){sound.begin();sound.toggle();refreshAudio()}
refreshAudio();
async function full(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await hud.game.requestFullscreen();
  }catch{say('FULL SCREEN UNAVAILABLE',1)}
}
hud.full.hidden=!document.fullscreenEnabled;
hud.sound.onclick=buttonAction(mute);hud.full.onclick=buttonAction(full);
hud.pause.onclick=buttonAction(()=>pause('menu'));hud.help.onclick=buttonAction(()=>pause('help'));
hud.close.onclick=hud.resume.onclick=buttonAction(()=>pause(false));
hud.rules.onclick=buttonAction(()=>pause(hud.instructions.hidden?'help':'menu'));
hud.mode.onchange=()=>{hud.duelHelp.hidden=hud.mode.value!=='duel'};
hud.newMatch.onclick=buttonAction(()=>{
  game.reset({goal:+hud.length.value,level:+hud.difficulty.value,first:+hud.first.value,duel:hud.mode.value==='duel',seed:game.options.seed+1});
  sound.begin();pause(false);events();ui();
});
hud.volume.oninput=()=>{sound.begin();sound.setVolume(+hud.volume.value/100);refreshAudio()};
hud.graphics.onchange=()=>{
  view.quality(hud.graphics.value);view.update(game,0);
  try{localStorage.setItem('lagori-astra.graphics',view.mode)}catch{}
};
try{
  const mode=localStorage.getItem('lagori-astra.graphics');
  if(mode==='high'||mode==='smooth'){hud.graphics.value=mode;view.quality(mode)}
}catch{}
hud.next.onclick=buttonAction(next);hud.pass.onclick=buttonAction(()=>game.pass());
hud.replay.onclick=buttonAction(replay);
function down(e){
  const c=e.code;
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(playback.active){playback.key(e);return}
  if(c==='Escape'||c==='KeyP'||c==='KeyH'){
    e.preventDefault();if(!e.repeat)pause(paused?false:c==='KeyH'?'help':'menu');return;
  }
  if(paused)return;
  if((c==='Space'||c==='Enter')&&e.target.tagName==='BUTTON')return;
  if(!['Space','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyS','KeyW','KeyQ','KeyE','KeyM','KeyF','KeyR','KeyC','ShiftRight','Slash'].includes(c))return;
  e.preventDefault();if(e.repeat)return;
  pads.slots[game.duel&&(c.startsWith('Arrow')||['Enter','ShiftRight','Slash'].includes(c))?1:0].active=false;
  keys.add(c);sound.begin();
  if(c==='KeyM'){mute();return}
  if(c==='KeyF'){full();return}
  if(game.result){if(c==='Enter'||c==='Space')next();else if(c==='KeyR')replay();return}
  if(c==='Space')game.press(0);
  if(c==='Enter'&&game.duel)game.press(1);
  if(c==='KeyQ'&&game.attack||c==='Slash'&&game.duel&&!game.attack)game.pass();
  if(c==='KeyC')game.aim(0,.255);
  if(game.duel&&(c.startsWith('Arrow')?1:0)===game.attack)return;
  if(c==='ArrowLeft'||c==='KeyA')game.cycle(-1);
  if(c==='ArrowRight'||c==='KeyD')game.cycle(1);
}
addEventListener('keydown',down);
addEventListener('keyup',e=>{
  const held=keys.delete(e.code);
  if(e.code==='Space'&&held&&!paused)game.release();
  if(game.duel&&e.code==='Enter'&&held&&!paused)game.release(1);
});
const pressed=(a,b)=>Number(keys.has(a)||!game.duel&&keys.has(b));
function process(dt){
  const [pad,other]=pads.slots;
  let x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+joyX+pad.x;
  let z=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')+joyZ+pad.z;
  if(game.duel){
    const i=game.input2,stationary=!game.attack&&game.live&&game.holder;
    i.x=stationary?0:pressed('ArrowRight')-pressed('ArrowLeft')+other.x;
    i.z=stationary?0:pressed('ArrowDown')-pressed('ArrowUp')+other.z;
    i.route=keys.has('ShiftRight')||other.run;
  }
  if(game.attack&&game.live&&game.holder)x=z=0;
  game.input.route=keys.has('KeyE')||routeTouch!==null||pad.run;
  if(x||z||game.input.route)game.input.destination=null;
  game.input.x=x;game.input.z=z;
  const aim=game.runnerInput;
  if(game.ready&&(aim.x||aim.z))game.aim(game.aimX+aim.x*dt*.68,game.aimY-aim.z*dt*.62);
  game.tick(dt);
  tape.push(game);
  events();
}
function pick(x,y){
  const g=game,p=g.human;
  let min=Infinity,best;
  for(const q of g.players){
    if(q===p)continue;
    const v=view.project(q,.78);
    const d=Math.hypot(v.x-x,v.y-y);
    if(d<min){best=q;min=d}
  }
  if(best&&min<Math.max(38,view.h*.065)){
    if(best.team===0)g.pass(best);else g.aimTag(best);
  }else g.aimTag();
}
function startPointer(e){
  if(paused||game.result||playback.active)return;
  if(e.button===2&&e.currentTarget===pitch){
    e.preventDefault();sound.begin();pads.slots[0].active=false;
    if(!game.attack&&game.live||game.attack&&!game.live)game.press();
    else if(game.attack&&game.live&&game.holder)game.pass();
    return;
  }
  if(e.button!==0)return;
  pads.slots[0].active=false;
  e.preventDefault();sound.begin();e.currentTarget.setPointerCapture(e.pointerId);
  if(game.ready&&!game.attack||e.currentTarget===hud.act){
    if(pointer)return;
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,ax:game.aimX,ay:game.aimY};
    game.press();
  }else if(game.live&&game.attack&&game.holder){
    pick(e.clientX,e.clientY);
  }else if(game.live||game.attack){
    joystick={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(game.live&&!game.attack){
      const o=game.objective,proj=o&&view.project(o,.42);
      const near=o&&Math.hypot(proj.x-e.clientX,proj.y-e.clientY)<65;
      game.input.destination=near?o:view.pointerToGround(e.clientX,e.clientY);
    }else if(!game.live)game.input.destination=view.pointerToGround(e.clientX,e.clientY);
  }
}
function dragPointer(e){
  if(pointer?.id===e.pointerId&&game.ready){
    const scale=Math.min(view.h,view.w)*.42;
    game.aim(pointer.ax+(e.clientX-pointer.x)/scale,pointer.ay-(e.clientY-pointer.y)/scale);
  }
  if(joystick?.id!==e.pointerId)return;
  const x=e.clientX-joystick.x,y=e.clientY-joystick.y;
  if(Math.hypot(x,y)>12||joystick.drag){
    joystick.drag=true;
    const scale=Math.max(38,Math.hypot(x,y));
    joyX=x/scale;joyZ=y/scale;
    Object.assign(hud.stick.style,{left:joystick.x+'px',top:joystick.y+'px'});
    hud.stick.hidden=false;hud.stick.firstElementChild.style.transform='translate('+joyX*36+'px,'+joyZ*36+'px)';
  }
}
function endPointer(e){
  if(pointer?.id===e.pointerId){
    pointer=null;
    if(e.type==='pointerup')game.release();else game.cancel();
  }
  if(joystick?.id===e.pointerId){
    joystick=null;joyX=joyZ=0;hud.stick.hidden=true;
    if(e.type==='pointercancel')game.input.destination=null;
  }
}
hud.run.onpointerdown=e=>{
  if(e.button!==0||paused||game.result)return;
  e.preventDefault();hud.run.setPointerCapture(e.pointerId);routeTouch=e.pointerId;
};
hud.run.onpointercancel=hud.run.onlostpointercapture=hud.run.onpointerup=e=>{
  if(routeTouch===e.pointerId)routeTouch=null;
};
for(const el of [pitch,hud.act]){
  el.onpointerdown=startPointer;el.onpointermove=dragPointer;
  el.onpointercancel=el.onpointerup=el.onlostpointercapture=endPointer;
  el.oncontextmenu=e=>e.preventDefault();
}
addEventListener('blur',()=>{
  if(playback.active){if(playback.playing)playback.toggle();return}
  if(paused)return;
  if(game.live||game.held||game.attack&&!game.result||['windup','flight'].includes(game.phase))pause('menu');
  else resetInput();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!game.result&&(game.live||game.attack||game.held))pause('menu')});
addEventListener('resize',()=>{
  view.resize();
  if(playback.active)playback.draw(true);
  else {view.update(game,0);ui()}
});
let applyDetail;
function step(time) {
  if(!document.hidden)pads.poll(game.duel);
  if(playback.active){
    playback.update(clamp((time-last)/1000,0,.08));last=time;
    requestAnimationFrame(step);return;
  }
  // Texture uploads can take a frame. Never do one during a timed action.
  if(applyDetail&&(game.ready&&!game.held||game.result||paused)){
    applyDetail();
    applyDetail=null;
  }
  const quiet=(game.result&&game.elapsed>2.75)||(game.ready&&!game.held&&!keys.size&&game.elapsed>3&&!pads.slots.some(s=>s.x||s.z));
  if(!paused&&quiet&&time-last<1000/(game.result?16:30)-1){
    requestAnimationFrame(step);return;
  }
  const dt=Math.max(0,Math.min(.075,(time-last)/1000));
  last=time;
  if(!paused){
    view.pace(!quiet);
    const speed=game.broken&&game.clock-game.brokeAt<.32?.55:1;
    debt+=dt*speed;
    while(debt>=STEP){process(STEP);debt-=STEP}
    sound.footprint(game);view.update(game,dt*speed);ui();
  }
  requestAnimationFrame(step);
}
const local=location.protocol==='file:';
if(local&&L.preview){
  const base=Promise.all(L.assetLoads);
  L.assetLoads.push(Promise.all([base,L.loadDetail()]).then(([,apply])=>apply?.()));
}
Promise.all([document.fonts.ready,...L.assetLoads]).then(()=>{
  events();view.update(game,0);ui();hud.loader.hidden=true;
  last=performance.now();requestAnimationFrame(step);
  if(!local&&L.preview)L.loadDetail().then(apply=>{applyDetail=apply});
});
if(location.search.includes('test=1'))window.lagori={game,view,sound,ui,pause,playback,tape};
})(LG);
