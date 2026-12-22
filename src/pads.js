// Standard Gamepad API layout. Keep hardware slots fixed if the other pad disconnects.
(function(L){
'use strict';
const clip=v=>Math.max(-1,Math.min(1,v));
function axis(v){
  const a=Math.abs(v);
  return a<.19?0:Math.sign(v)*Math.min(1,(a-.19)/.75);
}
class Pads{
  constructor(onPress,onDisconnect){
    this.onPress=onPress;this.onDisconnect=onDisconnect;
    this.slots=[0,1].map(()=>({index:-1,x:0,z:0,buttons:[],active:false,run:false}));
  }
  poll(two){
    if(!navigator.getGamepads)return;
    let all;
    try{all=navigator.getGamepads()}catch{return}
    for(let i=0;i<2;i++){
      const slot=this.slots[i];
      if(slot.index!==-1&&!all[slot.index]?.connected){
        const used=slot.active;
        slot.index=-1;slot.x=slot.z=0;slot.run=slot.active=false;slot.buttons=[];
        if(used&&(!i||two))this.onDisconnect();
      }
    }
    for(const p of all){
      if(!p?.connected||p.mapping!=='standard')continue;
      let i=this.slots.findIndex(s=>s.index===p.index);
      if(i<0)i=this.slots.findIndex(s=>s.index===-1);
      if(i<0)continue;
      const s=this.slots[i];s.index=p.index;
      const held=k=>!!p.buttons[k]?.pressed;
      const x=clip(axis(p.axes[0]||0)+Number(held(15))-Number(held(14)));
      const z=clip(axis(p.axes[1]||0)+Number(held(13))-Number(held(12)));
      s.x=x;s.z=z;
      s.run=held(2)||held(7);
      if(x||z||s.run)s.active=true;
      for(const k of [9,8,0,1,2,3,4,5,12,13,14,15]){
        const on=held(k);
        if(on!==!!s.buttons[k]){
          if(on)s.active=true;
          s.buttons[k]=on;
          if(i===0||two)this.onPress(i,k,on);
        }
      }
    }
  }
}
L.Pads=Pads;
})(LG);
