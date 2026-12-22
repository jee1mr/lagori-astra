(function(L) {
'use strict';
const {clamp,TAU,random,dist}=L;

// Remove encoder padding so a contact and the transient in its recording coincide.
function trim(ctx,buffer){
  if(buffer.duration>1)return buffer;
  const a=buffer.getChannelData(0);
  let start=0;
  while(start<a.length&&Math.abs(a[start])<.019)start++;
  start=Math.max(0,start-70);
  if(start>=a.length)return buffer;
  const output=ctx.createBuffer(1,a.length-start,buffer.sampleRate);
  output.getChannelData(0).set(a.subarray(start));
  return output;
}
function stadium(ctx,buffer){
  const a=buffer.getChannelData(0),overlap=Math.floor(buffer.sampleRate*.83);
  const length=a.length-overlap;
  const out=ctx.createBuffer(2,length,buffer.sampleRate);
  for(let i=0;i<2;i++){
    const d=out.getChannelData(i);
    for(let j=0;j<length;j++){
      const k=(j+i*Math.floor(length*.418))%length;
      const theta=Math.min(1,k/overlap)*Math.PI/2;
      d[j]=k<overlap?Math.cos(theta)*a[length+k]+Math.sin(theta)*a[k]:a[k];
    }
  }
  return out;
}
function synth(ctx,duration,fn) {
  const a=ctx.createBuffer(1,Math.ceil(duration*ctx.sampleRate),ctx.sampleRate);
  const d=a.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=fn(i/ctx.sampleRate);
  return a;
}
function impacts(ctx,bank){
  const rand=random(1359),noise=()=>rand()*2-1;
  // A very brief contact impulse, followed by decaying inharmonic partials of a slab.
  for(let i=0;i<4;i++){
    const f=425+73*i;
    let grit=0;
    bank['clack'+i]=synth(ctx,.235,t=>{
      grit+=.48*(noise()-grit);
      return (.72*grit*Math.exp(-160*t)
        +.32*Math.sin(TAU*f*t)*Math.exp(-42*t)
        +.21*Math.sin(TAU*1.71*f*t+.9)*Math.exp(-36*t)
        +.19*Math.sin(TAU*3.09*f*t+.6)*Math.exp(-63*t)
        +.12*Math.sin(TAU*5.47*f*t)*Math.exp(-41*t));
    });
  }
  bank.palm=synth(ctx,.18,t=>(.64*Math.sin(TAU*(112*t+.73*(1-Math.exp(-147*t))))+
    .22*noise()*Math.exp(-100*t))*Math.exp(-48*t));
  let smear=0;
  bank.scuff=synth(ctx,.22,t=>{
    smear+=.23*(noise()-smear);
    return (.08*noise()+smear)*Math.exp(-24*t)*Math.min(t*175,1);
  });
  bank.note=synth(ctx,.32,t=>.6*(Math.sin(TAU*392*t)+.25*Math.sin(TAU*786*t))*
    Math.exp(-17*t)*Math.min(t*193,1));
  bank.signal=synth(ctx,.17,t=>(Math.sin(TAU*(242*t+298*t*t))+.42*Math.sin(TAU*506*t))*
    Math.min(t*161,1)*Math.exp(-20*t)*.49);
}
class CourtAudio {
  constructor(){
    this.muted=false;this.volume=.55;this.paused=false;this.bank={};this.failed=false;
    this.rand=random(158);this.steps=[];this.sources=new Set();this.lastFoot=0;
    try{
      const prefs=JSON.parse(localStorage.getItem('lagori-astra.audio'));
      if(prefs&&typeof prefs.volume==='number'){
        this.volume=clamp(prefs.volume,0,1);this.muted=!!prefs.muted;
      }
    }catch{}
  }
  begin(){
    if(this.failed)return;
    if(!this.ctx){
      const Ctx=window.AudioContext||window.webkitAudioContext;
      try{
        const c=this.ctx=new Ctx({latencyHint:'interactive'});
        const out=this.output=c.createGain(),limit=c.createDynamicsCompressor();
        limit.threshold.value=-10;limit.ratio.value=6;limit.knee.value=10;
        limit.attack.value=.002;limit.release.value=.14;
        this.bus=c.createGain();
        this.bus.connect(limit);limit.connect(out);out.connect(c.destination);
        // A soft reflection from the perimeter wall.
        const delay=c.createDelay(.2),wet=c.createGain(),air=c.createBiquadFilter();
        delay.delayTime.value=.083;wet.gain.value=.108;air.frequency.value=2250;
        this.bus.connect(delay);delay.connect(air);air.connect(wet);wet.connect(limit);
        out.gain.value=0;this.level();
        impacts(c,this.bank);
        this.ready=Promise.all(Object.entries(L.samples).map(async([name,src])=>{
          const bytes=Uint8Array.from(atob(src),ch=>ch.charCodeAt(0));
          try{
            const clip=await c.decodeAudioData(bytes.buffer);
            if(name==='stands'){
              this.bank.stands=stadium(c,clip);
              this.playClip('stands',.16,0,.96,0,true);
            }else this.bank[name]=trim(c,clip);
          }catch{console.warn('Could not decode '+name)}
        }));
      }catch{this.failed=true;this.ctx=null;return}
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  level(){
    if(this.output)this.output.gain.setTargetAtTime(this.muted||this.paused?0:this.volume,this.ctx.currentTime,.019);
  }
  save(){
    try{localStorage.setItem('lagori-astra.audio',JSON.stringify({muted:this.muted,volume:this.volume}))}catch{}
  }
  setVolume(v){
    this.volume=clamp(v,0,1);this.muted=this.volume===0;this.level();this.save();
  }
  toggle(){
    this.muted=!this.muted;
    if(!this.muted&&!this.volume)this.volume=.55;
    this.level();this.save();
  }
  pause(on){this.paused=on;this.level()}
  playClip(name,gain,x=0,rate=1,delay=0,loop=false){
    const clip=this.bank[name],c=this.ctx;
    if(!c||!clip||(!loop&&(this.muted||this.paused||gain<.005)))return;
    const node=c.createBufferSource(),vol=c.createGain();
    node.buffer=clip;node.playbackRate.value=rate;node.loop=loop;
    vol.gain.value=gain;
    node.connect(vol);
    if(x&&c.createStereoPanner){
      const pan=c.createStereoPanner();
      pan.pan.value=clamp(x/9,-.81,.81);
      vol.connect(pan);pan.connect(this.bus);
    }else vol.connect(this.bus);
    if(!loop){
      const rec={node,vol};this.sources.add(rec);
      node.onended=()=>this.sources.delete(rec);
    }
    node.start(c.currentTime+delay);
  }
  reset(){
    if(!this.ctx)return;
    for(const {node,vol} of this.sources){
      vol.gain.setTargetAtTime(0,this.ctx.currentTime,.04);
      node.stop(this.ctx.currentTime+.22);
    }
    this.steps.length=0;this.lastFoot=-1;
  }
  footprint(g){
    if(!this.ctx||this.muted||g.result||this.paused)return;
    for(const p of g.players){
      const count=Math.floor(p.stride/Math.PI+.11),prev=this.steps[p.id];
      this.steps[p.id]=count;
      if(prev==null||count===prev||p.jump>0||p.speed<1.6)continue;
      const main=g.controlled(p);
      if(!main&&(g.clock-this.lastFoot<.075||dist(p,g.human)>7.2))continue;
      if(!main)this.lastFoot=g.clock;
      const gain=(main?.29:.107)*Math.min(1,p.speed/4.3);
      this.playClip('foot'+(1+Math.floor(this.rand()*3)),gain,p.x,.79+this.rand()*.32);
      this.playClip('scuff',gain*.57,p.x,.67+.53*this.rand(),.018);
    }
  }
  play(e,g){
    if(!this.ctx)return;
    if(e.type==='set'){this.reset();return}
    if(this.paused||this.muted)return;
    const r=()=>.91+this.rand()*.18;
    const play=(name,vol,rate=1,t=0,x=e.x||0)=>this.playClip(name,vol,x,rate,t);
    const clack=(vol,t=0)=>play('clack'+Math.floor(this.rand()*4),vol,r(),t);
    switch(e.type){
      case 'windup':
        play('foot2',.34,.92,.115);play('scuff',.34,.81,.118);play('swish',.39,.83,.233);
        break;
      case 'throw':
        if(g.live)play('swish',e.pass?.14:.21,r()*1.24);
        play('palm',e.pass?.17:.3,1.34*r());break;
      case 'break':
        play('half',.68,.81);play('palm',.46,.75);clack(.72);
        for(let i=0;i<Math.min(5,7-e.count);i++)clack(.42-.04*i,.024+i*.031*this.rand()+.014*i);
        play('scuff',.35,.7,.04);play('roar',.23,1.09,.16);
        break;
      case 'stone':clack(clamp(e.force*.056,.09,.27));play('scuff',.18,r());break;
      case 'bounce':play(e.force>2.4?'bounce':e.force>1.25?'half':'skip',clamp(e.force*.13,.057,.59),.88*r());break;
      case 'pickup':play('scuff',.3,.73);clack(.13);break;
      case 'stack':clack(.58);clack(.24,.036);play('note',.125,.8+e.count*.11,.055);break;
      case 'catch':play('palm',.54,r());play('half',.28,1.2*r());break;
      case 'evade':if(g.controlled(g.players[e.id]))play('swish',.3,1.32);break;
      case 'tag':play('palm',.64,.73);play('bounce',.49,.74);break;
      case 'jump':
        if(g.controlled(g.players[e.id]))play('breath'+(1+Math.floor(this.rand()*2)),.21,1.12*r());
        play('foot1',.27,r());play('scuff',.31,.76);play('foot3',.32,.76,.57);
        break;
      case 'target':
        if(g.userThrows&&e.id===g.thrower.id){play('signal',.24,1);play('signal',.19,1.31,.118)}
        break;
      case 'result':
        if(e.winner>=0||e.reason==='catch'){
          play('roar',e.winner===0?.47:.29,r(),.105);play('applause',g.phase==='match'?.47:.26,.94*r(),.23);
          if(e.winner===0){
            [.75,1,1.25,1.5].forEach((v,i)=>play('note',.26,v,.055+i*.075));
          }
        }else play('note',.115,.59);
        break;
    }
  }
}
L.Audio=CourtAudio;
})(LG);
