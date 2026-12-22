/* SI units. The thrower looks down -Z. Fixed ticks are independent of the camera. */
(function(root) {
'use strict';
const PI = Math.PI, TAU = PI*2, STEP=1/120, G=9.81, R=.069, H=.076;
const OPEN_RELEASE=Math.ceil(.34/STEP)*STEP;
const X=9, Z=10, LINE=6.1;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const len=(x,z)=>Math.sqrt(x*x+z*z);
const dist=(a,b)=>len(b.x-a.x,b.z-a.z);
const vec=(x=0,z=0)=>({x,z});
const center=vec();
const sides = [
  {name:'Bengaluru', code:'BLR', names:['Arjun','Kiran','Manu','Tejas','Ravi','Dev','Rohan'], numbers:[7,12,9,4,18,3,11]},
  {name:'Pune', code:'PUN', names:['Aditya','Omkar','Soham','Viraj','Nikhil','Yash','Aman'], numbers:[10,5,16,8,2,14,6]}
];
const ATT=[[0,6.4],[-4.45,5.1],[4.35,5.35],[-6.4,2.95],[6.5,2.8],[-2.8,7.6],[2.6,8.2]];
const DEF=[[0,-5.5],[-3.35,-3.1],[3.24,-3.45],[-5.92,-1.8],[6.5,-1.8],[-2.62,-7.35],[6.7,-7.5]];
const LEVELS=[
 {wind:.99, error:.54, run:4.55, react:.34, build:.68, spread:.16, aim:.18, rate:.70,evade:.31},
 {wind:.74, error:.269, run:5.10, react:.23, build:.52, spread:.11, aim:.135,rate:.84,evade:.73},
 {wind:.54, error:.13, run:5.75, react:.16, build:.39, spread:.075, aim:.095,rate:1,evade:.92}
];
function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
function player(id) {
  const team=id<7?0:1, slot=id%7;
  return {id,team,slot,name:sides[team].names[slot],num:sides[team].numbers[slot],
    x:0,z:0,vx:0,vz:0,yaw:0,stride:id*.61,speed:0,gait:0,still:0,
    jump:0,dodge:0,dashX:0,dashZ:0,cool:0,carry:-1,action:'',time:0,duration:0,
    wait:0,retry:0,alert:0,locked:false,finish:0,reach:null,brace:0};
}
function stone(i){
  return {i,r:.214-i*.015,h:H,x:0,y:(i+.5)*H,z:0,vx:0,vy:0,vz:0,
    floor:true,mode:'stack',spin:0,tilt:0,turn:0,yaw:i*2.32,owner:-1,rest:0};
}
function ball() {
  return {x:0,y:1.15,z:6,vx:0,vy:0,vz:0,bounces:0,owner:-1,mode:'held',age:0,source:-1,to:-1,spin:0};
}
function face(p,x,z,dt,rate=14) {
  if(Math.abs(x)+Math.abs(z)<.0001)return;
  const a=Math.atan2(x,z)-p.yaw;
  p.yaw+=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-dt*rate,dt*rate);
}
function act(p,what,duration,reach=null) {
  p.action=what;p.time=0;p.duration=duration;p.reach=reach;
}
function stop(p){p.vx=p.vz=p.speed=0}
function move(p,x,z,speed,dt,limit=false) {
  let d=len(x,z);
  if(p.dodge>0){x=p.dashX;z=p.dashZ;speed=6.5;d=1}
  if(p.locked){stop(p);return}
  const targetSpeed=speed*(limit?clamp((d-.065)*2.45,0,1):Math.min(d,1));
  const dvx=x/(d||1)*targetSpeed-p.vx,dvz=z/(d||1)*targetSpeed-p.vz;
  const q=Math.min(1,(p.dodge>0?82:32)*dt/(len(dvx,dvz)||1));
  p.vx+=dvx*q;p.vz+=dvz*q;
  const oldX=p.x,oldZ=p.z;
  p.x=clamp(p.x+p.vx*dt,-X+.24,X-.24);
  p.z=clamp(p.z+p.vz*dt,-Z+.25,Z-.25);
  p.speed=len(p.x-oldX,p.z-oldZ)/dt;
  if(p.speed>.1){
    p.stride+=TAU*p.speed*dt/(1.4+.275*p.speed);
    face(p,p.vx,p.vz,dt,16);
  }
}
function towards(p,t,speed,dt) {move(p,t.x-p.x,t.z-p.z,speed,dt,true)}
function jumpHeight(p){return p.jump>0?.63*Math.sin(PI*p.jump/.57):0}
function release(p,opening) {
  const sx=Math.sin(p.yaw), sz=Math.cos(p.yaw);
  return {x:p.x+sx*.47-sz*.31,y:opening?1.33:1.13,z:p.z+sz*.47+sx*.31};
}
function throwVector(from,to,speed,y) {
  const time=Math.max(.09,dist(from,to)/speed);
  return {vx:(to.x-from.x)/time,vy:(y-from.y)/time+G*time/2,vz:(to.z-from.z)/time};
}
function forecast(b,t) {
  return {x:b.x+b.vx*t,y:b.y+b.vy*t-G*t*t/2,z:b.z+b.vz*t};
}
function fly(b,dt) {
  b.age+=dt;b.x+=b.vx*dt;b.z+=b.vz*dt;
  b.y+=(b.vy-G*dt*.5)*dt;b.vy-=G*dt;
  b.spin+=len(b.vx,b.vz)*dt*3.5;
  if(b.y>R)return 0;
  const impact=-b.vy;
  b.y=R;b.contact=b.age;
  if(impact>.57){
    b.vy=impact*.56;b.bounces++;b.vx*=.79;b.vz*=.79;
    return impact;
  }
  b.vy=0;
  const friction=Math.max(0,1-3.5*dt/(len(b.vx,b.vz)||1));
  b.vx*=friction;b.vz*=friction;
  return 0;
}
// The low rope around the ground slows a loose ball.
function boundary(b){
  if(Math.abs(b.x)<=X-.13&&Math.abs(b.z)<=Z-.13)return;
  if(Math.abs(b.x)>X-.13){b.vx*=-.36;b.x=clamp(b.x,-X+.14,X-.14)}
  if(Math.abs(b.z)>Z-.13){b.vz*=-.36;b.z=clamp(b.z,-Z+.14,Z-.14)}
  b.bounces=Math.max(b.bounces,1);b.contact=b.age;
}
class Match {
  constructor(options={}){this.reset(options)}
  reset(options={}) {
    this.options={level:1,goal:5,first:0,seed:42007,duel:false,...this.options,...options};
    this.level=LEVELS[this.options.level];this.rand=random(this.options.seed);
    this.players=Array.from({length:14},(_,i)=>player(i));
    this.score=[0,0];this.attack=this.options.first;
    this.stats=[0,1].map(()=>({throws:0,breaks:0,tags:0,passes:0,catches:0,stacks:0,dodges:0}));
    this.events=[];this.turn=0;this.clock=0;this.try=1;this.batter=0;this.retired=0;
    this.input={x:0,z:0,destination:null,route:false};
    this.input2={...this.input};
    this.setup();
  }
  get side(){return this.attack===0?'attack':'field'}
  get human(){return this.players[this.control]}
  get rival(){return this.players[this.second]}
  get duel(){return this.options.duel}
  get userThrows(){return this.duel||this.attack===0}
  get userFields(){return this.duel||this.attack===1}
  get runnerInput(){return this.attack?this.input2:this.input}
  get fieldInput(){return this.attack?this.input:this.input2}
  get fielder(){return this.attack?this.human:this.rival}
  controlled(p){return p.id===this.control||p.id===this.second}
  get holder(){return this.players[this.ball.owner]}
  get thrower(){return this.players[this.attack*7+this.batter]}
  get ready(){return this.phase==='aim'&&this.userThrows}
  get live(){return this.phase==='chase'}
  get zone(){return [.65-this.level.aim,.65+this.level.aim]}
  get attacking(){return this.attackers}
  event(type,data={}) {this.events.push({type,clock:this.clock,...data})}
  phaseTo(phase){this.phase=phase;this.elapsed=0}
  select(p){
    if(!p||p.team&&!this.duel||this.controlled(p))return;
    if(p.team){this.second=p.id;this.input2.destination=null}
    else {this.control=p.id;this.input.destination=null}
    this.event('control',{id:p.id});
  }
  setup(){
    this.turn++;this.phaseTo('aim');this.result=null;this.cancel();
    this.charge=0;this.held=false;this.chargeAge=0;this.aimX=0;this.aimY=.255;
    this.attackers=[];this.defenders=[];
    this.players.forEach(p=>{
      Object.assign(p,player(p.id));
      const attacks=p.team===this.attack;
      p.role=attacks?(p.slot+7-this.batter)%7:p.slot;
      [p.x,p.z]=(attacks?ATT:DEF)[p.role];
      p.yaw=Math.atan2(-p.x,-p.z);
      (attacks?this.attackers:this.defenders).push(p);
    });
    this.attackers.sort((a,b)=>a.role-b.role);
    this.ball=ball();this.ball.owner=this.thrower.id;
    this.control=this.attack?this.defenders[0].id:this.thrower.id;
    this.second=this.duel?(this.attack?this.thrower.id:this.defenders[0].id):-1;
    this.stones=Array.from({length:7},(_,i)=>stone(i));
    this.count=7;this.broken=false;this.brokeAt=0;this.passes=0;
    this.weapon=null;this.targetId=-1;this.mark=-1;this.recovery=0;
    this.cpuThrowAt=this.userThrows?Infinity:1.45+this.rand()*.55;
    this.shot=null;this.readyUntil=0;this.lastPass=-1;this.lastTag=-1;
    this.event('set');
  }
  aim(x,y){if(this.ready){this.aimX=clamp(x,-1.7,1.7);this.aimY=clamp(y,-.7,1.55)}}
  press(team=0){
    const p=team?this.rival:this.human;
    if(!p||this.result)return;
    if(this.ready&&team===this.attack&&!this.held){this.held=true;this.chargeAge=0;return}
    if(this.live&&team!==this.attack&&this.holder===p){this.aimTag();return}
    if(this.live&&team===this.attack){
      if(p.cool>0||p.brace)return;
      // A single press during the warning commits a jump. A directional dodge is immediate.
      const t=this.threat;
      if(t&&t.to===p.id&&t.eta>.36&&len(this.runnerInput.x,this.runnerInput.z)<.2)p.brace=this.clock+t.eta-.31;
      else this.dodge(p);
      return;
    }
    if(team!==this.attack&&!this.broken&&['aim','windup','flight'].includes(this.phase))this.dodge(p);
  }
  release(team=0){
    if(this.ready&&this.held&&team===this.attack){
      this.held=false;
      this.startShot(this.charge,this.aimX,this.aimY);
    }
  }
  cancel(){
    this.held=false;this.charge=0;
    for(const i of [this.input,this.input2]){i.x=i.z=0;i.destination=null;i.route=false}
  }
  startShot(power,x,y) {
    const p=this.thrower;
    const offset=(power-.65)*.135/this.level.aim;
    // Power controls travel time and directional error outside the clean release window.
    const extra=Math.sign(offset)*Math.max(0,Math.abs(offset)-.11);
    const dx=x+offset*.49+extra*1.68;
    const speed=clamp(13.85+offset*8.25+extra*13,4.7,19);
    const o=release(p,true),v=throwVector(o,vec(dx,0),13.85,y+extra*1.52);
    const k=speed/13.85;
    this.shot={power,x,y,dx,speed,vx:v.vx*k,vy:v.vy*k,vz:v.vz*k};
    this.phaseTo('windup');
    act(p,'throw',.833);p.locked=true;
    this.event('windup',{x:p.x});
  }
  shoot(){
    const p=this.thrower,s=this.shot;
    Object.assign(this.ball,release(p,true),{age:0,bounces:0,owner:-1,mode:'break',source:p.id,vx:s.vx,vy:s.vy,vz:s.vz});
    this.stats[this.attack].throws++;
    this.phaseTo('flight');this.event('throw',{x:p.x});
  }
  hitStack(s) {
    const b=this.ball,power=len(b.vx,b.vz);
    this.broken=true;this.brokeAt=this.clock;this.stats[this.attack].breaks++;
    const first=Math.max(0,s.i-(power>11&&s.i>0?1:0));
    this.count=first;
    const lateral=clamp(b.x/(s.r+R),-1,1), dir=Math.atan2(b.vx,b.vz);
    for(let i=first;i<7;i++){
      const t=this.stones[i],near=Math.abs(i-s.i);
      const a=dir+(this.rand()-.5)*1.4+(i%2?1:-1)*(.28+.37*near)-.7*lateral;
      const speed=(.7+this.rand()*.45)*clamp(.35*power-.27*near,1.3,5.7);
      Object.assign(t,{mode:'loose',floor:false,vx:Math.sin(a)*speed,vz:Math.cos(a)*speed,
        vy:1+this.rand()*1.5,y:t.y+.006*(i-first),spin:(this.rand()-.5)*24,turn:3+this.rand()*13});
    }
    b.vx=b.vx*.65+4.5*lateral+(this.rand()-.5)*2.1;
    b.vz*=.62-.22*Math.abs(lateral);
    b.vy=clamp(-b.vy*.17+1.08*(s.i-3.86)-.66*Math.abs(lateral)+(this.rand()-.5)*.57,-2,4.3);
    b.mode='loose';b.age=0;b.contact=0;
    this.event('break',{count:this.count,x:b.x,z:b.z});
    this.phaseTo('chase');
    this.weapon=null;this.attackers.forEach(p=>{p.locked=false;p.wait=.23+this.rand()*.58});
    this.defenders.forEach(p=>{p.wait=.21+this.rand()*.26});
    this.select(this.attack?this.defenders[0]:this.thrower);
  }
  tickStones(dt){
    for(const s of this.stones){
      if(s.mode!=='loose'||s.floor)continue;
      s.y+=(s.vy-G*.5*dt)*dt;s.vy-=G*dt;s.x+=s.vx*dt;s.z+=s.vz*dt;
      s.yaw+=s.spin*dt;s.tilt+=s.turn*dt;
      const floor=H/2+(s.r-H/2)*Math.abs(Math.sin(s.tilt));
      if(s.y<floor){
        s.y=floor;
        if(s.vy<-1.3){
          this.event('stone',{x:s.x,z:s.z,force:-s.vy});
          s.vy*=-.245;s.vx*=.58;s.vz*=.58;s.spin*=.6;s.turn*=-.37;
        }else{
          s.vy=0;s.turn=0;s.spin*=.9;
          s.tilt+=Math.sin(-2*s.tilt)*.23;
          const drag=Math.max(0,1-dt*7/(len(s.vx,s.vz)||1));
          s.vx*=drag;s.vz*=drag;
          if(len(s.vx,s.vz)<.02&&Math.abs(Math.sin(s.tilt))<.09){
            s.tilt=Math.round(s.tilt/PI)*PI;s.y=H/2;s.floor=true;s.rest=this.clock;
          }
        }
      }
    }
    // Flat stones lose most of their normal speed on a glancing collision in the dirt.
    for(let i=this.count;i<7;i++){
      const a=this.stones[i];
      if(a.mode!=='loose'||a.y>.125)continue;
      for(let j=i+1;j<7;j++){
        const b=this.stones[j];
        if(b.mode!=='loose'||b.y>.125||Math.abs(a.y-b.y)>H)continue;
        const d=dist(a,b),penetration=a.r+b.r-d;
        if(penetration<=0)continue;
        const nx=d?(b.x-a.x)/d:1,nz=d?(b.z-a.z)/d:0;
        const ma=a.r*a.r,mb=b.r*b.r,share=mb/(ma+mb);
        const correction=penetration+.00001;
        a.x-=nx*correction*share;a.z-=nz*correction*share;
        b.x+=nx*correction*(1-share);b.z+=nz*correction*(1-share);
        const close=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
        if(close>.02){
          const impulse=close*1.26;
          a.vx-=nx*impulse*share;a.vz-=nz*impulse*share;
          b.vx+=nx*impulse*(1-share);b.vz+=nz*impulse*(1-share);
          a.floor=b.floor=false;
        }
      }
    }
  }
  next(){if(this.phase==='end')this.advance();else if(this.phase==='match')this.reset({...this.options,seed:this.options.seed+1})}
  finish(reason,winner=-1){
    if(this.phase==='end'||this.phase==='match')return;
    if(winner>=0)this.score[winner]++;
    const done=winner>=0&&this.score[winner]>=this.options.goal;
    const swap=['catch','tag','exhausted'].includes(reason);
    this.result={reason,winner,swap,attack:this.attack,next:swap?1-this.attack:this.attack,
      tagged:reason==='tag'?this.tagged:-1,by:reason==='tag'?this.ball.source:-1};
    this.phaseTo(done?'match':'end');this.cancel();
    this.event('result',this.result);
    // Preserve the scoring position for this tick. The ball glances off the shin
    // and rolls out after the whistle, while the score can no longer change.
    if(reason==='tag'){
      const b=this.ball,n=this.tagNormal;
      const incoming=Math.min(0,n.x*b.vx+n.z*b.vz);
      b.vx=(b.vx-1.65*incoming*n.x)*.36;
      b.vz=(b.vz-1.65*incoming*n.z)*.36;
      b.vy=1.05+Math.min(1,Math.abs(incoming)*.055);
      b.contact=b.age;
    }
    for(const p of this.players){
      p.finish=winner===p.team?1:(winner<0?0:-1);p.locked=false;
    }
  }
  miss(caught){
    if(caught&&this.ball.bounces===0){
      this.stats[1-this.attack].catches++;
      this.finish('catch');return;
    }
    if(caught||this.try>=3){
      this.retired++;
      this.finish(this.retired>=7?'exhausted':caught?'oneBounce':'retired');
    }else this.finish('miss');
  }
  advance(){
    const r=this.result;
    if(r.swap){this.attack=r.next;this.batter=this.retired=0;this.try=1}
    else if(r.reason==='miss')this.try++;
    else if(r.reason==='stack'){this.try=1;this.retired=0}
    else {this.batter=(this.batter+1)%7;this.try=1}
    this.setup();
  }
  dodge(p,sign=1) {
    if(p.locked&&this.controlled(p)&&p.team===this.attack&&(p.action==='pickup'||p.action==='stack')){
      // Abandoning a reach before contact leaves the stone where it was.
      const s=this.stones[p.pending];
      if(s?.mode==='reserved'&&s.owner===p.id){s.owner=-1;s.mode='loose'}
      p.action='';p.reach=null;p.locked=false;
    }
    if(p.cool>0||p.locked||p.action==='throw'||p.action==='fieldThrow')return;
    const input=p.team?this.input2:this.input;
    let x=input.x,z=input.z;
    const d=len(x,z);
    if(p.team===this.attack&&this.controlled(p)){
      if(input.destination&&d<.1){
        x=input.destination.x-p.x;z=input.destination.z-p.z;
      }
    }else if(!this.controlled(p)){
      const b=this.ball,w=this.weapon;
      x=-(w?w.z-this.holder.z:b.vz)*sign;
      z=(w?w.x-this.holder.x:b.vx)*sign;
    }
    if(!d&&p.team!==this.attack&&this.controlled(p)){
      const b=this.ball,lead=b.vz<-.1?clamp((p.z-b.z)/b.vz,0,.55):0;
      x=clamp(((b.owner<0?b.x+lead*b.vx:0)-p.x)*2,-1,1);z=0;
    }
    if(len(x,z)<.1){x=0;z=0}
    const norm=len(x,z)||1;
    p.dashX=x/norm;p.dashZ=z/norm;p.dodge=.32;p.jump=.57;p.cool=1.52;
    this.event('jump',{id:p.id,x:p.x,z:p.z});
  }
  keeper(dt) {
    const p=this.defenders[0],b=this.ball;
    if(this.userFields){
      const i=this.fieldInput,t=i.destination;
      let x=i.x;
      if(t&&Math.abs(x)<.02)x=clamp((t.x-p.x)*4,-1,1);
      move(p,x,0,4.85,dt);
      p.x=clamp(p.x,-2.2,2.2);p.z=DEF[0][1];p.yaw=0;
    }else if(this.phase==='flight'&&this.elapsed>.29){
      const dtHit=(p.z-b.z)/(b.vz||-1);
      move(p,clamp((b.x+b.vx*dtHit-p.x)*3,-1,1),0,3.05,dt);
      p.x=clamp(p.x,-1.85,1.85);p.yaw=0;
    }
  }
  openFlight(dt){
    const b=this.ball,impact=fly(b,dt);
    if(impact)this.event('bounce',{x:b.x,z:b.z,force:impact});
    if(Math.abs(b.z)<.32&&b.y<7*H+R&&len(b.vx,b.vz)>1.6){
      let struck=null,closest=Infinity;
      for(const s of this.stones){
        const dr=Math.max(0,len(b.x,b.z)-s.r),dy=Math.max(0,Math.abs(b.y-s.y)-H/2);
        if(dr*dr+dy*dy<R*R&&Math.abs(b.y-s.y)<closest){
          closest=Math.abs(b.y-s.y);struck=s;
        }
      }
      if(struck){this.hitStack(struck);return}
    }
    const p=this.defenders[0];
    if(Math.abs(b.z-p.z)<.55&&b.bounces<2&&Math.abs(b.x-p.x)<(p.jump>0?.99:.61)&&b.y<1.99+jumpHeight(p)){
      this.capture(p);this.miss(true);return;
    }
    if(b.z<-Z||b.age>2.3||(b.bounces>=2&&b.z<-.5)||len(b.vx,b.vz)<.5)this.miss(false);
  }
  get threat(){
    if(!this.live||!this.userThrows)return null;
    const w=this.weapon,b=this.ball;
    if(w&&!w.pass){
      const f=this.players[w.p];
      return {to:w.to,from:f,x:w.x,z:w.z,eta:w.duration-w.time+Math.max(.09,(dist(w,f)-.47)/(this.duel?14.4:12.75))};
    }
    if(b.mode==='tag'&&b.bounces===0&&b.to>=0&&b.age<b.travel){
      return {to:b.to,from:b,x:b.tx,z:b.tz,eta:b.travel-b.age};
    }
    return null;
  }
  nextStone(){
    for(let i=this.count;i<7;i++){
      const s=this.stones[i];
      if(s.mode==='loose')return s;
      if(s.mode==='reserved'&&s.owner===this.thrower.id)return s;
    }
    return null;
  }
  get objective(){
    const p=this.thrower;
    if(!this.live)return null;
    if(this.userThrows){
      if(p.carry>=0)return center;
      return this.nextStone();
    }
    return this.holder?this.players[this.targetId]||this.bestTarget(this.holder):this.ball;
  }
  rebuild(p,dt,human) {
    const current=this.stones[this.count];
    if(!current)return;
    const playerRunner=this.thrower;
    const helper=this.attackers[1];
    const helping=p===helper&&this.userThrows;
    if(p.locked){
      if(p.action==='pickup'&&p.time>=p.duration*.56&&p.carry<0){
        const s=this.stones[p.pending];
        if(s&&s.mode==='reserved'&&s.owner===p.id){
          s.mode='carried';p.carry=s.i;
          this.event('pickup',{id:p.id,x:p.x,z:p.z});
        }
      }
      if(p.action==='stack'&&p.time>=p.duration*.61&&p.carry===this.count){
        const s=this.stones[p.carry];Object.assign(s,stone(s.i));
        this.count++;p.carry=-1;this.stats[p.team].stacks++;
        this.event('stack',{id:p.id,count:this.count,x:0,z:0});
        if(this.count===7){this.finish('stack',this.attack);return}
      }
      if(p.time>=p.duration){
        if(p.action==='stack')p.retry=.45;
        p.locked=false;p.action='';p.wait=.09;p.reach=null;
      }
      return;
    }
    if(!human&&p.wait>0){move(p,0,0,0,dt);return}
    let target=null;
    if(p.carry===this.count)target=center;
    else if(p.carry<0){
      if(human)target=this.nextStone();
      // The assistant fetches the following stone. The next unclaimed stone stays yours.
      if(helping&&current.owner===playerRunner.id&&this.count<6){
        const s=this.stones[this.count+1];
        if(s.mode==='loose')target=s;
      }
      if(!this.userThrows&&p.role<3&&p.retry<=0){
        for(let n=0;n<3;n++){
          const s=this.stones[this.count+n];
          if(!s)break;
          if(s.mode==='loose'&&s.runner===p.id){target=s;break}
        }
      }
    }
    const speed=human?5.85:this.userThrows?4.55:this.level.run;
    if(human){
      const i=this.runnerInput;
      if(i.route&&len(i.x,i.z)<.1){
        const goal=this.objective;
        if(goal)towards(p,goal,speed,dt);
        else move(p,0,0,0,dt);
      }else if(i.destination){
        towards(p,i.destination,speed,dt);
        if(dist(p,i.destination)<.23)i.destination=null;
      }else move(p,i.x,i.z,speed,dt);
    }else if(p.jump>0){
      move(p,p.dashX,p.dashZ,4.2,dt);
    }else if(target){
      towards(p,target,speed*(p.carry>=0?.88:1),dt);
    }else if(p.carry>=0){
      const a=2.25*p.role+.3;
      towards(p,vec(1.52*Math.cos(a),1.52*Math.sin(a)),speed*.84,dt);
      if(p.speed<.5)face(p,-p.x,-p.z,dt);
    }else{
      const a=.8*p.role+(.43+.05*(p.role%3))*this.elapsed;
      const radius=(p.role===1?3.7:5.5)+Math.sin(a*2+p.role)*1.36;
      const v=vec(Math.sin(a)*radius,Math.cos(a)*radius*.89+.35);
      towards(p,v,speed*(.55+.12*Math.cos(2.7*a)),dt);
    }
    if(target&&p.jump<=0&&p.wait<=0&&dist(p,target)<(human?.89:.68)
      &&(p.carry>=0||target.floor)){
      p.locked=true;stop(p);
      if(human)this.runnerInput.destination=null;
      p.yaw=Math.atan2(target.x-p.x,target.z-p.z);
      if(p.carry<0){
        target.owner=p.id;target.mode='reserved';p.pending=target.i;
        act(p,'pickup',human?.43:this.userThrows?.57:this.level.build,{x:target.x,z:target.z,y:H/2});
      }else{
        act(p,'stack',human?.45:this.userThrows?.54:this.level.build,{x:0,z:0,y:(this.count+.5)*H});
      }
    }
  }
  assignRunners() {
    const free=this.attackers.slice(0,3).filter(p=>p.carry<0&&!p.locked&&p.retry<=0);
    for(let n=0;n<3;n++){
      const s=this.stones[this.count+n];
      if(!s||!free.length)break;
      if(s.mode!=='loose')continue;
      let index=free.findIndex(p=>p.id===s.runner);
      if(index<0){
        let nearest=1e4;
        free.forEach((p,i)=>{const d=dist(s,p);if(d<nearest){nearest=d;index=i}});
      }
      s.runner=free[index].id;free.splice(index,1);
    }
  }
  bestTarget(p) {
    let best=1e4,pick=null;
    for(const a of this.attackers){
      let rating=dist(p,a)+.22*dist(a,center)-(a.carry>=0?1.8:0)-(a.locked?2.8:0)+(a.jump>0?2:0);
      if(a.still>2)rating-=Math.min(9,a.still-2);
      if(a===this.thrower&&this.userThrows)rating-=2.3;
      if(a===this.thrower&&this.userThrows&&this.clock-this.brokeAt<3.3)rating-=2;
      if(rating<best){pick=a;best=rating}
    }
    return pick;
  }
  cycle(dir) {
    if(!this.live||!this.userFields||!this.holder||this.weapon)return;
    const list=this.attackers.slice().sort((a,b)=>a.x-b.x);
    const idx=list.findIndex(a=>a.id===this.targetId);
    this.targetId=list[(idx+dir+list.length)%list.length].id;
  }
  passChoice(p){
    const target=this.players[this.targetId]||this.bestTarget(p);
    let best=Infinity,pick=null;
    for(const f of this.defenders){
      if(f===p||f.dodge>0)continue;
      const cost=dist(f,target)+.23*dist(f,p)+(this.lastPass===f.id?2:0);
      if(cost<best){best=cost;pick=f}
    }
    return pick;
  }
  pass(pick){
    const p=this.holder;
    if(!p||!this.live||!this.userFields||this.weapon||pick&&(pick===p||pick.team!==p.team))return;
    this.wind(p,pick||this.passChoice(p),true);
  }
  aimTag(t){
    const p=this.holder;
    if(!p||!this.live||!this.userFields||this.weapon||t&&t.team===p.team)return;
    const target=t||this.players[this.targetId]||this.bestTarget(p);
    this.targetId=target.id;this.wind(p,target,false);
  }
  wind(p,t,pass) {
    if(!p||!t||this.weapon||this.holder!==p||!this.live)return;
    const cpu=!this.userFields,flight=dist(p,t)/(pass?16:13.25);
    // The passer leads the receiver. Fielders commit their aim shortly before release.
    const duration=(pass?.32:cpu?this.level.wind:this.duel?.48:.26);
    const lead=pass?0:clamp((flight+duration)*(cpu?.57:.73),0,.65);
    // At close range, aim at the near shin of a planted runner. A ball
    // through the gap between the shoes is a miss.
    const aim=pass?t:api.pose.tagPoint(p,t,this);
    const spread=cpu&&!pass?this.level.error*clamp(dist(p,t)/6,.36,1)/(1+.24*t.still):0;
    const x=clamp(aim.x+lead*t.vx+spread*(2*this.rand()-1),-X,X);
    const z=clamp(aim.z+lead*t.vz+spread*(2*this.rand()-1),-Z,Z);
    this.weapon={x,z,p:p.id,to:t.id,pass,duration,time:0,
      errorX:x-t.x-lead*t.vx,errorZ:z-t.z-lead*t.vz};
    if(pass){t.wait=duration+flight+.38;stop(t)}
    else if(!this.controlled(t)&&t.cool<=0&&!t.locked){
      // A quick throw on receipt of a pass leaves less time for a runner to read the wind-up.
      const rushed=this.passes&&this.clock-this.readyUntil<.61;
      const chance=this.userThrows?.82:this.level.evade*(rushed?.63:1);
      if(this.rand()<chance){
        const eta=duration+Math.max(.09,(dist(p,this.weapon)-.44)/(cpu?12.75:14.4));
        t.brace=this.clock+Math.max(.13,eta-.29+this.rand()*.098);
        t.dashSign=this.rand()>.5?1:-1;
      }
    }
    p.locked=true;stop(p);
    act(p,'fieldThrow',duration+.36);
    this.event(pass?'passAim':'target',{id:t.id,x:p.x,z:p.z});
  }
  fire(dt) {
    const w=this.weapon,p=this.players[w.p],t=this.players[w.to];
    w.time+=dt;
    if(!w.pass&&!this.userFields&&t.jump<=0){
      const remaining=w.duration-w.time;
      if(remaining>[.43,.23,.17][this.options.level]){
        const lead=clamp((remaining+dist(p,t)/12.75)*.68,0,.39);
        let dx=t.vx*lead,dz=t.vz*lead;
        if(t.carry>=0&&t.x*t.vx+t.z*t.vz<0){
          const k=clamp((len(t.x,t.z)-.77)/(len(dx,dz)||1),0,1);
          dx*=k;dz*=k;
        }
        w.x=clamp(t.x+w.errorX+dx,-X,X);w.z=clamp(t.z+w.errorZ+dz,-Z,Z);
      }
    }
    face(p,w.x-p.x,w.z-p.z,dt,20);
    if(w.time<w.duration)return;
    const o=release(p,false);
    if(w.pass){w.x=t.x;w.z=t.z}
    const speed=w.pass?16:(this.userFields?14.4:12.75);
    const v=throwVector(o,w,speed,w.pass?1.13:.277);
    Object.assign(this.ball,o,v,{age:0,contact:0,source:p.id,to:w.to,owner:-1,mode:w.pass?'pass':'tag',bounces:0,
      tx:w.x,tz:w.z,travel:Math.max(.09,dist(o,w)/speed)});
    this.weapon=null;p.locked=false;p.wait=.4;
    if(w.pass){this.passes++;this.lastPass=p.id;this.stats[p.team].passes++}
    else {this.passes=0;this.lastTag=w.to}
    this.event('throw',{x:p.x,pass:w.pass});
  }
  capture(p) {
    const b=this.ball,catching=b.mode==='pass',air=b.bounces===0;
    if(this.broken&&b.mode==='loose'&&air&&this.clock-this.brokeAt<1.25){
      this.stats[p.team].catches++;this.finish('catch');
    }
    this.readyUntil=this.clock+(!this.userFields?this.level.react+(catching?.04:.18):.09);
    p.locked=true;stop(p);
    act(p,'catch',.35,{x:b.x,y:b.y,z:b.z});
    Object.assign(b,{owner:p.id,mode:'held',vx:0,vy:0,vz:0,age:0});
    this.event('catch',{x:p.x,id:p.id,air});
    if(this.userFields)this.select(p);
    for(const a of this.attackers)a.brace=0;
    const target=this.bestTarget(p);
    this.targetId=target.id;
  }
  ballLive(dt) {
    const b=this.ball;
    if(this.holder)return;
    const start=b.mode==='tag'&&!b.bounces?{x:b.x,y:b.y,z:b.z}:null;
    const impact=fly(b,dt);
    if(start){
      let hit=null;
      for(const p of this.attackers){
        const d=dist(p,b);
        const feet=jumpHeight(p)*1.28; // Knees tuck on the way up.
        if(d<1.16&&b.y<.55+jumpHeight(p)){
          const touch=api.pose.impact(p,this,b,start);
          if(touch&&(!hit||touch.t<hit.t))hit={...touch,runner:p.id};
        }
        if(d<.63&&p.jump>0&&b.y<feet-R&&b.to===p.id&&b.bounces===0){
          this.stats[p.team].dodges++;this.event('evade',{id:p.id,x:p.x});b.to=-1;
        }
      }
      if(hit){
        Object.assign(b,{x:hit.x,y:hit.y,z:hit.z,bounces:0});
        this.event('tag',{id:hit.runner,x:b.x,z:b.z});
        this.tagged=hit.runner;this.tagNormal=hit.normal;
        this.stats[1-this.attack].tags++;
        this.finish('tag',1-this.attack);return;
      }
    }
    if(impact)this.event('bounce',{x:b.x,z:b.z,force:impact});
    boundary(b);
    for(const f of this.defenders){
      if((b.source===f.id&&b.age<.52)||b.y>1.99)continue;
      if(b.mode==='pass'&&b.age<1.42&&f.id!==b.to)continue;
      if(b.mode==='tag'&&b.age<.28&&b.bounces<1)continue;
      if(dist(f,b)>(b.mode==='pass'?.69:b.y<.58?.67:.54))continue;
      this.capture(f);return;
    }
    if(b.mode==='pass'&&b.age>1.45)b.mode='tag';
  }
  clearLane(p){
    // Runners crossing behind the intended target turn away from an oncoming low ball.
    if(this.controlled(p)||p.jump>0||p.cool>0||p.locked||p.brace)return;
    const w=this.weapon,b=this.ball;
    if(w?(w.pass||w.to===p.id):(b.mode!=='tag'||b.bounces||b.to===p.id))return;
    const o=w?this.players[w.p]:b;
    const tx=w?w.x:b.tx,tz=w?w.z:b.tz;
    const dx=tx-o.x,dz=tz-o.z;
    const eta=w?w.duration-w.time+Math.max(.09,(len(dx,dz)-.47)/12.75):b.travel-b.age;
    if(!(eta>.045&&eta<.36))return;
    const ax=p.x+p.vx*eta*.67-tx,az=p.z+p.vz*eta*.67-tz;
    if(len(ax,az)<(this.userThrows?1.12:.57))this.dodge(p,dx*az-dz*ax>0?1:-1);
  }
  defense(dt){
    const b=this.ball,h=this.holder,i=this.fieldInput;
    if(this.weapon)this.fire(dt);
    if(h&&!this.userFields&&!this.weapon&&this.clock>this.readyUntil&&this.holder){
      const t=this.bestTarget(h);this.targetId=t.id;
      const better=this.passChoice(h);
      if(this.passes<2&&better&&dist(h,t)>4.15&&dist(better,t)+1.6<dist(h,t))this.wind(h,better,true);
      else this.wind(h,t,false);
    }
    let chaser=null;
    if(!h){
      const look=forecast(b,b.y>.2?.17:.08);
      let best=Infinity;
      for(const p of this.defenders){
        const d=dist(look,p)+(b.age<.38&&b.source===p.id?4:0);
        if(d<best){chaser=p;best=d}
      }
      if(b.mode==='pass')chaser=this.players[b.to];
      if(this.userFields&&chaser&&this.clock>this.brokeAt+.25&&!i.x&&!i.z)this.select(chaser);
    }
    for(const p of this.defenders){
      if(p===h){
        if(!this.weapon&&!(p.action==='catch'&&p.time<.14)){
          const t=this.players[this.targetId]||this.bestTarget(p);
          face(p,t.x-p.x,t.z-p.z,dt);
        }
        continue;
      }
      if(p.wait>0||p.locked){stop(p);continue}
      if(this.userFields&&this.controlled(p)&&!h&&(i.x||i.z)){
        move(p,i.x,i.z,6.3,dt);
      }else if(p===chaser&&b.mode!=='pass'){
        const t=forecast(b,len(b.vx,b.vz)>4?.11:0);
        towards(p,t,this.userFields?6.15:this.level.run*1.02,dt);
      }else{
        const a=p.role*TAU/7+PI+.17*Math.sin(this.elapsed+p.role);
        const r=3.75+.49*Math.cos(p.role*4.1);
        const pos=vec(Math.sin(a)*r,Math.cos(a)*r);
        towards(p,pos,3.85,dt);
        if(p.speed<.38)face(p,-p.x,-p.z,dt);
      }
    }
  }
  separate(){
    const list=this.players;
    for(let i=0;i<list.length;i++){
      const p=list[i];
      for(let j=i+1;j<list.length;j++){
        const q=list[j],x=q.x-p.x,z=q.z-p.z,d=x*x+z*z;
        if(d>.57*.57||d<.000001||p.locked&&q.locked)continue;
        const s=Math.sqrt(d),k=(.57-s)/s,a=q.locked?1:p.locked?0:.5;
        p.x-=x*k*a;p.z-=z*k*a;q.x+=x*k*(1-a);q.z+=z*k*(1-a);
      }
      if(!p.locked&&this.count>0){
        const d=len(p.x,p.z);
        if(d<.49&&d>.0001){p.x*=.49/d;p.z*=.49/d}
      }
      p.x=clamp(p.x,-X+.19,X-.19);p.z=clamp(p.z,-Z+.19,Z-.19);
    }
  }
  tick(dt=STEP){
    this.clock+=dt;this.elapsed+=dt;
    for(const p of this.players){
      p.gait+=((p.locked?0:smooth((p.speed-.18)/2.87))-p.gait)*(1-Math.exp(-dt*18));
      p.still=this.live&&p.speed<.34&&!p.jump?p.still+dt:0;
      for(const key of ['jump','dodge','cool','wait','retry'])p[key]=Math.max(0,(p[key]||0)-dt);
      p.time+=dt;
      if(p.action&&p.time>=p.duration&&p.action!=='pickup'&&p.action!=='stack'){
        if(p.action==='throw'||p.action==='catch'&&p!==this.holder)p.locked=false;
        p.action='';p.reach=null;
      }
    }
    if(this.broken)this.tickStones(dt);
    if(this.phase==='end'||this.phase==='match'){
      const b=this.ball;
      if(!this.holder&&(b.y>R||b.vx||b.vy||b.vz)){
        const impact=fly(b,dt);
        if(impact)this.event('bounce',{x:b.x,z:b.z,force:impact});
        boundary(b);
      }
      for(const p of this.players){p.speed*=.92;p.vx*=.92;p.vz*=.92}
      return;
    }
    if(!this.broken)this.keeper(dt);
    if(this.phase==='aim'){
      if(this.held){
        this.chargeAge+=dt;
        const u=this.chargeAge*this.level.rate%2;
        this.charge=u<=1?u:2-u;
      }else if(!this.userThrows&&this.elapsed>=this.cpuThrowAt){
        const r=this.rand()-.5;
        this.startShot(.65+(this.rand()-.5)*this.level.aim*1.55,
          r*this.level.spread*(4.28+15*r*r),.18+.16*this.rand());
      }
    }else if(this.phase==='windup'){
      if(this.elapsed+1e-9>=OPEN_RELEASE)this.shoot();
    }else if(this.phase==='flight'){
      this.openFlight(dt);
    }else if(this.live){
      this.ballLive(dt);if(!this.live)return;
      if(!this.userThrows)this.assignRunners();
      for(const p of this.attackers){
        this.clearLane(p);
        if(p.brace&&this.controlled(p)&&this.threat?.to===p.id)p.brace=this.clock+this.threat.eta-.29;
        if(p.brace&&p.brace<=this.clock){
          p.brace=0;
          if(this.weapon?.to===p.id||this.ball.mode==='tag'&&this.ball.to===p.id)this.dodge(p,p.dashSign);
        }
        this.rebuild(p,dt,this.controlled(p));if(!this.live)return;
      }
      this.defense(dt);this.separate();
    }
  }
}
const api={Match,PI,TAU,STEP,OPEN_RELEASE,G,R,H,X,Z,LINE,LEVELS,sides,clamp,smooth,mix,dist,len,vec,forecast,jumpHeight,release,random};
if(typeof module!=='undefined'&&module.exports){
  module.exports=api;api.pose=require('./pose.js')(api);
}
else root.LG=api;
})(globalThis);
