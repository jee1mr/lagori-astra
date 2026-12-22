(function(L,T){
'use strict';
const {sides,clamp,mix,smooth,vec,dist,H,R,TAU}=L;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const matte=(color)=>new T.MeshLambertMaterial({color});
const basic=(color)=>new T.MeshBasicMaterial({color});
const colors=[0xb23e2f,0xf3bc4c,0x24618a,0xf49439,0x0c7885,0xe94d32,0xffde81];

class View {
  constructor(canvas,game) {
    this.canvas=canvas;this.mode='auto';this.tier=0;
    this.frameTimes=[];this.fast=0;this.lastFrame=0;this.lastShadow=-1;
    const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    r.outputColorSpace=T.SRGBColorSpace;
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(36,1,.045,180);
    this.scene.add(new T.HemisphereLight(0xf0f5ff,0xffd8b8,1.40));
    const fill=new T.DirectionalLight(0xfff0df,1.16);
    fill.position.set(6.8,4.1,2.1);this.scene.add(fill);
    const light=this.light=new T.DirectionalLight(0xffedd3,3.02);
    light.position.set(-16.8,12,-9.5);light.castShadow=true;
    light.shadow.mapSize.setScalar(2048);
    Object.assign(light.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.2,far:45});
    light.shadow.normalBias=.014;light.shadow.bias=-.00014;
    this.scene.add(light);
    this.field=L.buildField(this.scene,this);
    this.actors=game.players.map(p=>L.makePlayer(this.scene,p));
    this.stones=game.stones.map(s=>L.makeStone(s));
    this.ball=L.makeBall();this.scene.add(this.ball,...this.stones);
    this.ring=this.makeRing(.45,0x5cd5ff);
    this.orangeRing=this.makeRing(.45,0xff8a3c);
    this.target=this.makeRing(.36,0xffeb66);
    this.warn=this.makeRing(.48,0xff5833);
    this.ray=new T.Raycaster();this.flat=new T.Plane(V(0,1),0);
    this.cameraTarget=V();this.time=0;this.zoom=0;this.follow=V();this.cameraTurn=-1;
    this.resize();
  }
  mesh(geo,mat,casts=true){
    const m=new T.Mesh(geo,mat);
    m.castShadow=casts;m.receiveShadow=true;this.scene.add(m);return m;
  }
  makeRing(r,color){
    const m=this.mesh(new T.RingGeometry(r-.045,r,48),basic(color),false);
    m.rotation.x=-Math.PI/2;return m;
  }
  resize(){
    this.w=this.canvas.clientWidth||innerWidth;this.h=this.canvas.clientHeight||innerHeight;
    const factor=[1,.87,.735][this.tier],pixels=[2090000,1215000,753000][this.tier];
    this.renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio,1.5)*factor,Math.sqrt(pixels/(this.w*this.h))));
    this.renderer.setSize(this.w,this.h,false);
    this.camera.aspect=this.w/this.h;this.camera.updateProjectionMatrix();
    const shadow=this.light.shadow,side=[2048,1536,1024][this.tier];
    if(shadow.mapSize.x!==side){
      shadow.mapSize.setScalar(side);
      if(shadow.map){shadow.map.dispose();shadow.map=null}
    }
    this.renderer.shadowMap.needsUpdate=true;
  }
  quality(mode,tier=0){
    this.mode=mode;
    this.tier=mode==='auto'?tier:mode==='smooth'?2:0;
    this.frameTimes.length=0;this.fast=0;this.lastFrame=0;
    this.resize();
  }
  pace(active){
    // Use wall time. A slow frame must never make the power meter or physics depend on monitor refresh.
    if(this.mode!=='auto'||!active){this.lastFrame=0;return}
    const now=performance.now(),ms=now-this.lastFrame;
    this.lastFrame=now;
    if(ms>220||ms<4)return;
    const a=this.frameTimes;a.push(ms);
    if(a.length<40)return;
    a.sort((x,y)=>x-y);
    const median=a[19],slow=a[34];a.length=0;
    if((median>26.5||slow>41)&&this.tier<2)this.quality('auto',this.tier+1);
    else if(median<18.5&&slow<21&&this.tier>0){
      if(++this.fast>=10)this.quality('auto',this.tier-1);
    }else this.fast=0;
  }
  project(p,y){
    const v=V(p.x,y??p.y??0,p.z).project(this.camera);
    return {x:(v.x*.5+.5)*this.w,y:(.5-v.y*.5)*this.h,visible:Math.abs(v.z)<1};
  }
  pointerToGround(x,y){
    this.ray.setFromCamera({x:x/this.w*2-1,y:1-y/this.h*2},this.camera);
    const hit=this.ray.ray.intersectPlane(this.flat,V());
    if(hit)return vec(clamp(hit.x,-8.7,8.7),clamp(hit.z,-9.7,9.7));
    return vec(0,-9);
  }
  setReplayFinish(frame){
    this.replayFinish=null;
    if(!frame.result||frame.result.winner<0)return;
    const tag=frame.result.reason==='tag';
    const {x,z}=tag?frame.ball:vec();
    // Choose the smallest pan that can see the scoring action. Penalise a
    // foreground runner more than someone standing right beside the stack.
    const choose=(angle,rise,radius)=>{
      let best=Infinity,eye;
      for(let i=-9;i<=9;i++){
        const a=angle+i*.147,dx=Math.sin(a),dz=Math.cos(a);
        const cx=x+dx*radius,cz=z+dz*radius;
        let cost=i*i*.012+Math.max(0,Math.abs(cx)-9.8,Math.abs(cz)-10.5)*3;
        for(const p of frame.players){
          const px=p.x-x,pz=p.z-z;
          const along=dx*px+dz*pz,across=Math.abs(dz*px-dx*pz);
          if(along<=0||along>=radius||along*rise/radius>1.65)continue;
          const margin=p.id===frame.result.tagged?.18:Math.min(.87,.39+.12*along);
          cost+=Math.max(0,margin-across)*5;
        }
        if(cost<best){best=cost;eye=V(cx,(tag?.72:.65)+rise,cz)}
      }
      return eye;
    };
    this.replayFinish={x,z,clock:frame.clock,tag,side:choose(.99,2.65,6.95),reverse:choose(-2.52,1.25,5.36)};
  }
  replayCamera(g,eye,look,fov){
    if(this.replayAngle===2)return fov;
    const side=this.replayAngle===0;
    const t=g.broken?g.clock-g.brokeAt:-1;
    const contact=g.broken?1:g.phase==='flight'||g.result?smooth(g.ball.age/.49):0;
    const open=smooth((t-.19)/.98);
    if(side){
      eye.set(7.35,1.66,1.87+.61*contact);
      look.set(0,mix(.90,.54,contact),mix(3.4,.18,contact));
      fov=mix(36,20.8,contact);
    }else{
      eye.set(2.32,1.07,-2.28);
      look.set(.02,.54,.81);
      fov=34;
    }
    if(open){
      const p=g.thrower,h=g.holder||g.ball;
      const x=.28*p.x+.26*h.x,z=.33*p.z+.24*h.z;
      eye.lerp(side?V(8.82+.42*x,4.12,5.98+.52*z):V(-5.97+x*.3,2.54,-6.17+z*.26),open);
      look.lerp(V(x,.58,z),open);
      fov=mix(fov,side?38:36,open);
    }
    const end=this.replayFinish;
    if(end&&open){
      const lead=clamp((end.clock-g.brokeAt)*.59,.39,1.37);
      const zoom=open*smooth(1-(end.clock-g.clock-.08)/lead);
      const focus=V(end.x,end.tag?.72:.65,end.z);
      eye.lerp(side?end.side:end.reverse,zoom);
      look.lerp(focus,zoom);
      fov=mix(fov,side?26:27.5,zoom);
    }
    const narrow=smooth((1.4-this.camera.aspect)/1.02);
    eye.sub(look).multiplyScalar(1+.58*narrow).add(look);
    return fov+16*narrow;
  }
  updateCamera(g,dt){
    const cam=this.camera,aspect=cam.aspect;
    const narrow=smooth((1.19-aspect)/.70);
    const eye=V(mix(1.22,1.29,narrow),mix(1.57,1.74,narrow),mix(8.69,10.9,narrow));
    const look=V(mix(.025,-.54,narrow),mix(.53,.47,narrow),0);
    const p=g.duel?g.thrower:g.human,b=g.ball;
    const fieldView=!g.userThrows;
    if(this.cameraTurn!==g.turn||!dt){
      this.follow.set(p.x,0,p.z);this.cameraTurn=g.turn;this.zoom=0;
    }
    this.zoom+=((g.held||g.phase==='windup'?1:0)-this.zoom)*(1-Math.exp(-6*dt));
    let fov=35+5*narrow-this.zoom*1.27;
    if(fieldView){
      eye.set(0,6.8,13.3);look.set(0,.30,.1);fov=43;
    }
    let t=g.broken?smooth((g.clock-g.brokeAt-.068)/.75):0;
    if(fieldView)t=.58+.42*t;
    const wide=1+.69*smooth((1.4-aspect)/.98);
    const followRate=1-Math.exp(-(fieldView?5.5:9)*dt);
    this.follow.lerp(V(p.x,0,p.z),followRate);
    const cx=(fieldView||g.duel?.115:.23)*this.follow.x+narrow*.27*this.follow.x;
    const cz=(fieldView||g.duel?.17:.32)*this.follow.z;
    const chase=V(cx,10.15*wide,12.25*wide+cz);
    const focus=V(cx,.22,cz-.42);
    if(fieldView&&!g.broken){focus.z=-.55;chase.x=0}
    eye.lerp(chase,t);look.lerp(focus,t);
    fov=mix(fov,g.duel?56:52,t);
    if(g.replay)fov=this.replayCamera(g,eye,look,fov);
    this.cameraTarget.copy(look);
    cam.position.copy(eye);cam.fov=fov;cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
  update(g,dt){
    this.time=g.replay?g.clock:this.time+dt;
    this.updateCamera(g,dt);

    this.actors.forEach((a,i)=>a.update(g.players[i],g,this.time,dt));
    const b=g.ball,main=g.human;
    const holder=this.actors[b.owner];
    if(holder)holder.hand.getWorldPosition(this.ball.position);
    else this.ball.position.set(b.x,b.y,b.z);
    this.ball.rotation.set(b.spin+.43,1.38,b.spin*.18+.44);
    g.stones.forEach((s,i)=>{
      const m=this.stones[i];
      if(s.mode==='carried')this.actors[s.owner].grip.getWorldPosition(m.position);
      else m.position.set(s.x,s.y,s.z);
      m.rotation.set(s.tilt,s.yaw,0,'YXZ');
    });
    // Let the moment of impact read before displaying the chase markers.
    this.showMarkers=!g.result&&!g.replay&&(!g.live||!g.userThrows||g.clock-g.brokeAt>.26);
    this.ring.visible=this.showMarkers&&(g.live||!!g.attack);
    this.ring.position.set(main.x,.016,main.z);
    this.orangeRing.visible=this.showMarkers&&g.duel&&(g.live||!g.attack);
    if(g.duel)this.orangeRing.position.set(g.rival.x,.016,g.rival.z);
    const o=g.objective;
    this.target.visible=!!(this.showMarkers&&g.live&&g.userThrows&&o);
    if(o)this.target.position.set(o.x,.018,o.z);
    const q=g.players[g.userFields&&g.holder?g.targetId:g.threat?.to];
    this.warn.visible=!!(this.showMarkers&&g.live&&q);
    if(q)this.warn.position.set(q.x,.02,q.z);
    for(const a of this.actors)a.g.updateMatrixWorld(true);
    this.field.tick(this.time,g,dt);
    this.renderer.shadowMap.autoUpdate=false;
    if(!this.tier||this.tier===1&&g.live||this.time-this.lastShadow>1/31||!dt){
      this.renderer.shadowMap.needsUpdate=true;this.lastShadow=this.time;
    }
    this.renderer.render(this.scene,this.camera);
  }
}
L.View=View;
})(LG,THREE);
