// Record a bounded window of the simulation, independent of rendering or display refresh.
(function(root){
'use strict';
const L=typeof module!=='undefined'&&module.exports?require('./match.js'):root.LG;
const fields=['phase','elapsed','turn','clock','attack','batter','control','count','shot',
  'held','charge','chargeAge','aimX','aimY','brokeAt','broken','targetId','result','options','second'];
function empty(){
  return Object.assign(Object.create(L.Match.prototype),{
    players:Array.from({length:14},()=>({})),stones:Array.from({length:7},()=>({})),
    attackers:[],defenders:[],ball:{},events:[],replay:true
  });
}
class Tape {
  constructor(seconds=18){
    this.size=Math.max(2,Math.round(seconds/L.STEP));this.ring=[];
    this.reset();
  }
  reset(){this.length=0;this.next=0;this.start=0}
  push(g){
    if(g.phase==='aim'&&!g.held){this.reset();return}
    if(g.result&&g.elapsed>.61)return;
    const frame=this.ring[this.next]||(this.ring[this.next]=empty());
    for(const k of fields)frame[k]=g[k];
    // Reach and result records are immutable once created. Aiming continues to change in flight.
    frame.weapon=g.weapon?{...g.weapon}:null;
    Object.assign(frame.ball,g.ball);
    for(let i=0;i<g.players.length;i++)Object.assign(frame.players[i],g.players[i]);
    for(let i=0;i<7;i++){
      Object.assign(frame.stones[i],g.stones[i]);
      frame.attackers[i]=frame.players[g.attackers[i].id];
      frame.defenders[i]=frame.players[g.defenders[i].id];
    }
    frame.events.length=0;
    for(const e of g.events)frame.events.push(e);
    this.next=(this.next+1)%this.size;this.length=Math.min(this.size,this.length+1);
    if(g.phase==='windup'&&g.elapsed<=L.STEP)this.start=Math.max(0,this.length-1-42);
    else if(this.length===this.size)this.start=Math.max(0,this.start-1);
  }
  get count(){return this.length-this.start}
  at(t){
    if(!this.count)return;
    const i=L.clamp(Math.floor(t),0,this.count-1);
    return this.ring[(this.next+this.size-this.length+this.start+i)%this.size];
  }
}
if(typeof module!=='undefined'&&module.exports)module.exports=Tape;
else L.Tape=Tape;
})(globalThis);
