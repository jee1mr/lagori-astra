(function(L){
'use strict';
const speeds=[.5,1,.25],cameras=['Sideline','Stones','Match'];
const stamp=value=>Math.max(0,value*L.STEP).toFixed(2)+'s';
class Playback {
  constructor(hud,view,tape,exit){
    this.view=view;this.hud=hud;this.tape=tape;this.exit=exit;
    this.active=false;this.camera=0;this.speed=0;this.frame=0;this.playing=false;
    const button=(el,fn)=>el.onclick=()=>{el.blur();fn()};
    button(hud.exitReplay,exit);
    button(hud.playClip,()=>this.toggle());
    button(hud.slower,()=>this.changeSpeed());
    button(hud.angle,()=>this.angle());
    button(hud.stepLeft,()=>this.skip(-1));
    button(hud.stepRight,()=>this.skip(1));
    hud.scrub.oninput=()=>this.seek(+hud.scrub.value);
  }
  begin(){
    if(this.tape.count<2)return;
    const h=this.hud;
    this.active=true;this.frame=0;this.playing=true;this.last=-1;
    h.hud.hidden=h.result.hidden=true;h.tv.hidden=false;
    h.scrub.max=this.tape.count-1;
    // The closing camera uses the contact frame, even if playback is scrubbed
    // backwards from a later bounce. The regular match camera stays wide.
    const last=this.tape.at(this.tape.count-1);
    const contact=this.tape.at(this.tape.count-1-Math.round(last.elapsed/L.STEP));
    this.view.setReplayFinish(contact);
    this.view.onEvent({type:'set'});this.view.replayAngle=this.camera;
    this.draw(true);
  }
  end(){
    this.active=false;this.playing=false;
    this.hud.hud.hidden=this.hud.result.hidden=false;this.hud.tv.hidden=true;
    this.view.replayAngle=0;
    this.view.replayFinish=null;
    this.view.onEvent({type:'set'});
  }
  toggle(){
    if(this.frame>=this.tape.count-1){this.frame=0;this.last=-1}
    this.playing=!this.playing;this.hud.playClip.textContent=this.playing?'Pause':'Play';
  }
  changeSpeed(){
    this.speed=(this.speed+1)%speeds.length;
    this.hud.slower.textContent=speeds[this.speed]+'×';
  }
  angle(){
    this.camera=(this.camera+1)%cameras.length;
    this.view.replayAngle=this.camera;this.draw(true);
  }
  skip(delta){this.seek(Math.floor(this.frame)+delta)}
  seek(t){
    this.playing=false;this.frame=L.clamp(t,0,this.tape.count-1);this.draw(true);
  }
  update(dt){
    if(!this.playing)return;
    this.frame=Math.min(this.frame+dt*speeds[this.speed]/L.STEP,this.tape.count-1);
    if(this.frame===this.tape.count-1)this.playing=false;
    this.draw(false);
  }
  draw(scrub){
    const i=Math.floor(this.frame),g=this.tape.at(i),h=this.hud;
    const cut=scrub||i<this.last||i-this.last>12;
    if(!cut&&i===this.last)return;
    if(cut)this.view.onEvent({type:'set'});
    else for(let n=this.last+1;n<=i;n++){
      for(const e of this.tape.at(n).events)this.view.onEvent(e);
    }
    this.view.update(g,cut?0:(i-this.last)*L.STEP);
    this.last=i;
    h.scrub.value=i;
    h.scrub.style.setProperty('--at',(i*100/(this.tape.count-1))+'%');
    h.stamp.textContent=stamp(i)+' / '+stamp(this.tape.count-1);
    h.playClip.textContent=this.playing?'Pause':this.frame===this.tape.count-1?'Restart':'Play';
    h.angle.textContent=cameras[this.camera];h.slower.textContent=speeds[this.speed]+'×';
  }
  key(e){
    const c=e.code;
    if(c==='Escape'||c==='KeyR'){e.preventDefault();if(!e.repeat)this.exit();return}
    if(c==='Enter'&&e.target.tagName==='BUTTON')return;
    if(!['Space','KeyC','KeyS','ArrowRight','ArrowLeft','Enter'].includes(c))return;
    e.preventDefault();
    if(c==='ArrowLeft'||c==='ArrowRight')this.skip((c==='ArrowLeft'?-1:1)*(e.shiftKey?12:1));
    else if(!e.repeat){
      if(c==='KeyC')this.angle();
      else if(c==='KeyS')this.changeSpeed();
      else this.toggle();
    }
  }
}
L.Playback=Playback;
})(LG);
