const test=require('node:test');
const assert=require('node:assert/strict');
const {Match, STEP, H, R, X, Z, pose}=require('../src/match.js');
const play=require('../tools/simulate.cjs');

function until(g,condition,max=20){
  for(let i=0;!condition()&&i<max/STEP;i++)g.tick();
  assert.ok(condition(),'timed out in '+g.phase+' at '+g.clock);
}
function shoot(g,power=.65,x=0,y=.255){
  g.aim(x,y);g.press();until(g,()=>g.charge>=power,2);g.release();
}
function settle(g){until(g,()=>g.result)}
function stats(g,type){return g.events.filter(e=>e.type===type)}

test('two teams, painted discs from largest to smallest, fixed throw line',()=>{
  const g=new Match();
  assert.equal(g.attackers.length,7);assert.equal(g.defenders.length,7);
  assert.equal(g.human,g.thrower);assert.equal(g.holder,g.thrower);
  assert.ok(g.thrower.z>6&&g.thrower.z<7);
  assert.equal(g.stones.length,7);
  for(let i=0;i<7;i++){
    const s=g.stones[i];
    assert.equal(s.y,H*(.5+i));assert.equal(s.x,0);assert.equal(s.z,0);
    if(i>0)assert.ok(s.r<g.stones[i-1].r);
  }
});
test('a held button gives one release, a tap misses and the retry can hit',()=>{
  const g=new Match();shoot(g,0);g.release();g.release();settle(g);
  assert.equal(g.result.reason,'miss');assert.equal(stats(g,'throw').length,1);
  g.next();assert.equal(g.try,2);assert.equal(g.thrower.name,'Arjun');
  shoot(g);until(g,()=>g.live);
  assert.equal(g.count,3);assert.equal(stats(g,'break').length,1);
  assert.equal(g.stones.filter(s=>s.mode==='loose').length,4);
  assert.equal(g.stats[0].throws,2);assert.equal(g.stats[0].breaks,1);
});
test('all three misses retire one thrower, all seven retirements switch sides without a point',()=>{
  const g=new Match();
  for(let i=0;i<21;i++){
    assert.equal(g.try,i%3+1);assert.equal(g.batter,Math.floor(i/3));
    shoot(g,0);settle(g);
    assert.equal(g.result.reason,i===20?'exhausted':i%3===2?'retired':'miss');
    g.next();
  }
  assert.deepEqual(g.score,[0,0]);assert.equal(g.attack,1);assert.equal(g.retired,0);assert.equal(g.try,1);
});
test('catch on one bounce ends just the current turn',()=>{
  const g=new Match();shoot(g,.65,.4);settle(g);
  assert.equal(g.result.reason,'oneBounce');assert.equal(g.ball.bounces,1);assert.equal(g.retired,1);
  g.next();assert.equal(g.try,1);assert.equal(g.batter,1);assert.equal(g.human.name,'Kiran');assert.equal(g.attack,0);
});
test('a clean catch switches the whole side, on a miss or on a deflection',()=>{
  for(const y of [1.5,.455]){
    const g=new Match();shoot(g,.65,0,y);settle(g);
    assert.equal(g.result.reason,'catch');assert.equal(g.ball.bounces,0);
    assert.equal(g.broken,y<1);assert.equal(g.stats[1].catches,1);
    g.next();assert.equal(g.attack,1);assert.deepEqual(g.score,[0,0]);
  }
});
test('the impact changes with release and aim, all detached stones settle',()=>{
  let first=7,last=-1;
  for(let k=0;k<11;k++){
    const g=new Match();
    const [low,high]=g.zone;
    g.startShot(low+(high-low)*k/10,0,.255);
    until(g,()=>g.broken,1);
    first=Math.min(first,g.count);last=Math.max(last,g.count);
    until(g,()=>g.stones.every(s=>s.floor),4);
    for(const s of g.stones)if(s.mode==='loose')assert.equal(s.y,H/2);
  }
  assert.equal(first,0);assert.equal(last,5);
});
test('scattered stones settle separately across 130 seeded opening throws',()=>{
  let scattered=0;
  for(let i=0;i<130;i++){
    const g=new Match({seed:42007+257*i});
    const [low,high]=g.zone;
    g.startShot(low+(high-low)*(i%13)/12,0,.255);
    until(g,()=>g.broken,1);
    until(g,()=>g.stones.every(s=>s.floor),4);
    const fallen=g.stones.filter(s=>s.mode==='loose');
    scattered+=fallen.length;
    for(const a of fallen)for(const b of fallen)if(b.i>a.i){
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)+.001>=a.r+b.r,'overlap at seed '+g.options.seed);
    }
  }
  assert.ok(scattered>400);
});
test('a scoring ball rebounds, settles and cannot tag a second runner',()=>{
  const {g}=play({seed:42007,runner:'idle'});
  assert.equal(g.result.reason,'tag');
  const contact={...g.ball};
  for(let i=0;i<12;i++)g.tick();
  assert.ok(g.ball.y>contact.y);
  assert.ok(Math.hypot(contact.x-g.ball.x,contact.z-g.ball.z)>.05);
  for(let i=0;i<5/STEP;i++)g.tick();
  assert.deepEqual(g.score,[0,1]);assert.equal(g.stats[1].tags,1);
  assert.equal(g.ball.y,R);assert.ok(Math.hypot(g.ball.vx,g.ball.vy,g.ball.vz)<.0001);
});
test('tags need a direct shin or shoe contact, a ball through the legs misses',()=>{
  for(const [height,hops,gap,point] of [[.62,0,false,false],[.243,1,false,false],[.24,0,true,false],[.24,0,false,true]]){
    const g=new Match();shoot(g);until(g,()=>g.live);
    const p=g.human;
    p.action='';p.locked=false;
    const shin=gap?p:pose.tagPoint(g.defenders[0],p,g);
    Object.assign(g.ball,{x:shin.x,y:height,z:shin.z-.18,mode:'tag',owner:-1,vx:0,vy:0,vz:13,bounces:hops,source:7,to:p.id});
    g.tick();
    assert.equal(!!g.result,point);
    assert.equal(g.score[1],Number(point));
    if(point){
      assert.equal(g.result.tagged,p.id);assert.equal(g.result.by,7);
      for(let i=0;i<100;i++)g.tick();
      assert.equal(g.score[1],1);g.next();assert.equal(g.attack,1);
    }
  }
});
test('a fielder can move before receiving, must stay planted, and can pass',()=>{
  const g=new Match({first:1,seed:42008});g.input.x=1;
  for(let i=0;i<30;i++)g.tick();
  assert.ok(g.human.x>.7);g.input.x=0;
  until(g,()=>g.live&&g.holder);
  const p=g.holder,x=p.x,z=p.z;
  g.input.x=1;g.input.z=-1;
  for(let i=0;i<57;i++)g.tick();
  assert.equal(p.x,x);assert.equal(p.z,z);
  const before=g.targetId;g.cycle(1);assert.notEqual(g.targetId,before);
  const receiver=g.passChoice(p);g.pass(receiver);
  until(g,()=>g.ball.mode==='pass');assert.equal(g.holder,undefined);
  until(g,()=>g.holder);assert.equal(g.holder.id,receiver.id);assert.equal(g.human.id,receiver.id);
  assert.equal(g.stats[0].passes,1);
});
test('same opening, different input after the break changes the point and next throw',()=>{
  const idle=play({seed:42007,runner:'idle'}),active=play({seed:42007,runner:'dodge'});
  assert.equal(idle.reason,'tag');assert.equal(active.reason,'stack');
  assert.equal(active.stats[0].stacks,4);assert.ok(active.stats[0].dodges>0);
  const g=active.g;assert.deepEqual(g.score,[1,0]);g.next();assert.equal(g.thrower.id,0);assert.equal(g.try,1);
});
test('changing the display cadence keeps the same simulation result',()=>{
  function run(rate){
    const g=new Match();g.press();
    for(let frame=0;frame<rate*10&&!g.result;frame++){
      if(frame===Math.round(rate*.8))g.release();
      for(let k=0;k<120/rate;k++)g.tick();
    }
    return [g.stats,g.count,g.result];
  }
  assert.deepEqual(run(30),run(60));assert.deepEqual(run(60),run(120));
});
test('finishing a match freezes the score, a rematch resets score, input and stats',()=>{
  const g=new Match({goal:3});
  for(let i=0;i<3;i++){
    g.finish('stack',0);
    if(i<2)g.next();
  }
  assert.equal(g.phase,'match');g.finish('tag',1);assert.deepEqual(g.score,[3,0]);
  g.next();assert.equal(g.ready,true);assert.deepEqual(g.score,[0,0]);assert.equal(g.held,false);assert.equal(g.count,7);
});
test('the opposing team finishes its rebuild if left alone',()=>{
  for(const level of [0,1,2])for(const seed of [11,42,245,15349,42834]){
    const r=play({level,first:1,seed,keeper:'idle'});
    assert.notEqual(r.reason,'timeout','seed '+seed);
    if(r.g.broken&&r.reason!=='catch')assert.equal(r.reason,'stack');
    for(const p of r.g.players)assert.ok(Math.abs(p.x)<=X&&Math.abs(p.z)<=Z);
    assert.ok(Number.isFinite(r.g.ball.y)&&r.g.ball.y>=R);
  }
});

test('the replay ring is bounded, preserves contacts and never modifies the live match',()=>{
  const Tape=require('../src/replay.js');
  const g=new Match(),tape=new Tape(2);
  g.press();
  for(let i=0;i<2/STEP;i++){
    if(i===93)g.release();g.tick();tape.push(g);g.events.length=0;
  }
  const impact=Array.from({length:tape.count},(_,i)=>tape.at(i)).find(f=>f.events.some(e=>e.type==='break'));
  assert.ok(impact);assert.equal(impact.count,3);assert.equal(impact.phase,'chase');
  assert.equal(impact.human,impact.thrower);assert.notEqual(impact.human,g.human);
  assert.notEqual(impact.ball,g.ball);assert.notEqual(impact.stones[4],g.stones[4]);
  const live=g.human.x;impact.human.x+=7;assert.equal(g.human.x,live);
  for(let i=0;i<3/STEP;i++){g.tick();tape.push(g);g.events.length=0}
  assert.equal(tape.count,240);assert.ok(tape.at(0).clock<tape.at(239).clock);
  tape.reset();assert.equal(tape.at(0),undefined);
});

test('local duel works both ways and only the thrower can release the ball',()=>{
  for(const first of [0,1]){
    const g=new Match({first,duel:true});
    assert.ok(g.ready);assert.equal(g.rival.team,1);assert.equal(g.human.team,0);
    g.press(1-first);assert.equal(g.held,false);
    g.press(first);until(g,()=>g.charge>=.65);
    g.release(1-first);assert.equal(g.held,true);
    g.release(first);until(g,()=>g.live&&g.holder);
    assert.equal(g.holder,g.fielder);
    g.press(1-first);assert.ok(g.weapon);
    until(g,()=>g.result);
    assert.equal(g.result.reason,'tag');assert.equal(g.result.winner,1-first);
    g.next();assert.equal(g.attack,1-first);assert.ok(g.ready);
  }
});
test('a fielder cannot pass to a runner, tag a teammate, or pass to himself',()=>{
  const g=new Match({first:1});until(g,()=>g.live&&g.holder);
  g.pass(g.thrower);g.aimTag(g.defenders[4]);g.pass(g.holder);
  assert.equal(g.weapon,null);
  g.pass();assert.equal(g.weapon.pass,true);
});
test('cancelling during a charge clears inputs and cannot throw on release',()=>{
  const g=new Match();g.input.route=true;g.press();until(g,()=>g.charge>.6);
  g.cancel();g.release();assert.ok(g.ready);assert.equal(g.input.route,false);
  assert.equal(g.stats[0].throws,0);
});
