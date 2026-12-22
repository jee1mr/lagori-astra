(function(L,T){
'use strict';
const {clamp,smooth,jumpHeight}=L;
const {sin,cos,max,atan2}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Q=()=>new T.Quaternion();
const down=V(0,-1),mat=new T.Matrix4(),angles=new T.Euler();
const ease=(a,b,t)=>smooth((t-a)/(b-a));
const basis=(x,y,z)=>Q().setFromRotationMatrix(mat.makeBasis(x,y,z));
const euler=(x,y,z=0)=>Q().setFromEuler(angles.set(x,y,z,'YXZ'));
function link(bone,a,b){
  bone.position.copy(a);
  bone.quaternion.setFromUnitVectors(down,b.clone().sub(a).normalize());
}
function handQ(dir,palm){
  const y=dir.clone().normalize().negate();
  const x=V().crossVectors(y,palm).normalize();
  return basis(x,y,V().crossVectors(x,y));
}
const {body,leg,height,local,twoLink}=L.pose;
// Draw the ball beside the ear, lead with the elbow, then roll over the ball.
// Keep the shoulder on the captured torso and solve the last stretch against
// the same release point and simulation tick as the ballistic trajectory.
const releaseGrip=handQ(V(.23,.54,.82),V(.12,-.79,.57));
function openingArm(p,charge,shoulder,elbow,wrist,orientation,stature){
  const t=p.action==='throw'?p.time:0;
  const draw=ease(0,.143,t),lead=ease(.134,.302,t);
  const upper=V(-.87,-.42+.46*charge,-.24-.24*charge)
    .lerp(V(-.83,.115,-.54),draw).lerp(V(-.93,.105,.345),lead);
  const fore=V(.025-.12*charge,.96,-.23-.13*charge)
    .lerp(V(-.04,.84,-.54),draw).lerp(V(-.09,.76,-.65),lead)
    .lerp(V(-.02,1,.16),ease(.217,.313,t));
  const palm=V(.78,.31,.73).lerp(V(.42,-.11,1),lead);
  const guide=upper.setLength(.283).add(shoulder);
  const reach=fore.setLength(.27).add(guide);
  const grip=handQ(reach.clone().sub(guide),palm);
  const dt=t-L.OPEN_RELEASE;
  if(dt>-.063){
    const snap=clamp(1+dt/.063,0,1);
    const out=clamp(dt/.075,0,1),extend=out*(2-out);
    const release=local(p,L.release(p,true),stature).sub(L.ballGrip.clone().applyQuaternion(releaseGrip));
    guide.lerp(V(-.27,-.044,.101).add(shoulder),smooth(snap));
    guide.addScaledVector(V(.14,-.08,.16),extend);
    reach.lerp(release,snap*snap).addScaledVector(V(.146,-.194,.296),extend);
    grip.slerp(releaseGrip,smooth(snap)).slerp(handQ(V(.46,-.58,.76),V(.23,-.75,-.6)),extend);
  }
  const weight=1-ease(.414,.576,t);
  elbow.lerp(guide,weight);wrist.lerp(reach,weight);orientation.slerp(grip,weight);
  return 1-ease(0,.051,dt);
}
function buildRig(scene,person) {
  const g=new T.Group();
  const bones=L.bindPose.map((a,i)=>{
    const b=new T.Bone();b.position.fromArray(a);b.name='joint'+i;g.add(b);return b;
  });
  const right=bones[15],hand=new T.Object3D();
  hand.name='ball socket';hand.position.copy(L.ballGrip);right.add(hand);
  const grip=new T.Object3D();
  grip.name='stone socket';grip.position.set(0,-.11,.063);right.add(grip);
  g.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(bones);
  const sets={};let active;
  function detail(high){
    const key=high?'high':'low';
    if(active===key)return;
    if(!sets[key]){
      sets[key]=L.kit(person,high).map(([geo,material])=>{
        const mesh=new T.SkinnedMesh(geo,material);
        mesh.bind(skeleton,new T.Matrix4());
        mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;
      });
    }
    if(active)sets[active].forEach(m=>m.visible=false);
    active=key;sets[key].forEach(m=>m.visible=true);
  }
  detail(false);
  if(person.id===0)detail(true);
  scene.add(g);
  const stature=height[person.id];
  g.scale.setScalar(stature);
  let charge=0,carry=0,lastTurn=-1,look=0;
  function update(p,game,time,dt) {
    if(game.replay)dt=.46;
    if(lastTurn!==game.turn){charge=carry=0;look=0;lastTurn=game.turn}
    const held=(game.held||p.action==='throw'&&p.time<.16)&&p===game.thrower,carrying=p.carry>=0;
    charge+=((held?clamp(game.chargeAge*2.8,0,1):0)-charge)*(1-Math.exp(-dt*12));
    carry+=((carrying?1:0)-carry)*(1-Math.exp(-dt*23));
    const {q,hipQ,pelvis,serve,opening,finish,celebrate,breath,dive,running,ballInHand,
      batting,prep,reach,stroke,relative,grasp,scoop,take,contact}=body(p,game,charge);
    const isClose=opening&&(game.userThrows||game.replay)&&(!game.broken||game.clock-game.brokeAt<.72);
    detail(isClose);
    g.position.set(p.x,jumpHeight(p)*(dive?.39:1),p.z);g.rotation.y=p.yaw;
    const across=q[9].clone().sub(q[10]).normalize();
    const spine=q[9].clone().add(q[10]).normalize();
    if(p.finish===-1)spine.z+=finish*.15;
    const fwd=V().crossVectors(across,spine).normalize();
    const chestQ=basis(across,V().crossVectors(fwd,across).normalize(),fwd);
    const backQ=hipQ.clone().slerp(chestQ,.56);
    const chest=pelvis.clone().addScaledVector(spine.normalize(),.461);
    bones[0].position.copy(pelvis);bones[0].quaternion.copy(hipQ);
    bones[1].position.copy(pelvis).lerp(chest,.464);bones[1].quaternion.copy(backQ);
    bones[2].position.copy(chest);bones[2].quaternion.copy(chestQ);
    bones[3].position.copy(chest).add(V(0,.108,.014).applyQuaternion(chestQ));
    const focus=game.players[game.ball.owner]||game.ball;
    const x=focus.x-p.x,z=focus.z-p.z;
    const turn=atan2(x*cos(p.yaw)-z*sin(p.yaw),x*sin(p.yaw)+z*cos(p.yaw));
    const yaw=serve?-.022+.27*game.aimX:!p.finish&&focus!==p?clamp(turn,-.88,.88):.125*sin(p.id+time*.63);
    look+=((yaw-look)*(1-Math.exp(-14*dt)));
    bones[3].quaternion.copy(euler(.095+.117*Number(serve)+.58*grasp-.45*celebrate+.35*Number(p.finish===-1)*finish+.022*breath,look,-.027*sin(time*1.9+p.id)));
    for(let j=0;j<2;j++){
      const s=j?-1:1,thigh=4+j*3,arm=10+j*3;
      const {hip,knee,ankle,foot,footQ}=leg(q,hipQ,j);
      link(bones[thigh],hip,knee);link(bones[thigh+1],knee,ankle);
      const shoe=bones[thigh+2];
      shoe.position.copy(foot);shoe.quaternion.copy(footQ);
      const shoulder=chest.clone().addScaledVector(across,.195*s);
      const elbowHint=q[11+j].clone().add(pelvis);
      let wrist=q[13+j].clone().add(pelvis);
      const armDir=wrist.clone().sub(elbowHint).normalize();
      let orientation=handQ(armDir,V(-s,-.15,.02));
      let closed=.062+running*.34;
      const holdStyle=handQ(V(.15,.85,-.06),V(.68,.26,.77));
      if(take&&contact){
        const tip=local(p,contact,stature);
        tip.y-=g.position.y/stature;
        const cup=handQ(V(s*.08,.05-.50*scoop,1),V(-s,.63,.12));
        orientation.slerp(cup,take);
        tip.sub(hand.position.clone().applyQuaternion(orientation));
        tip.y=max(.059,tip.y);wrist.lerp(tip,take);
      }
      if(j){
        if(batting||serve&&ballInHand){
          closed=openingArm(p,charge,shoulder,elbowHint,wrist,orientation,stature);
        }
        if((ballInHand&&!serve&&!prep)||prep&&stroke<1&&relative<0){
          const relax=V(-.29,1.089,.282);
          wrist.lerp(relax,(1-stroke)*(1-take));
          orientation.slerp(holdStyle,(1-stroke)*(1-take));
          closed=1;
        }
        if(prep){
          const windGrip=handQ(V(.07,1,-.05),V(.78,0,.72));
          const releaseGrip=handQ(V(.14,.96,.18),V(.11,-.12,1));
          const snap=ease(-.061,.015,relative);
          windGrip.slerp(releaseGrip,snap);
          const lift=1-ease(.018,.11,relative);
          orientation.slerp(windGrip,lift);
          const socket=local(p,L.release(p,false),stature);
          const correction=socket.sub(hand.position.clone().applyQuaternion(orientation));
          const w=ease(-.095,-.008,relative)*(1-ease(.006,.098,relative));
          wrist.lerp(correction,w);
          closed=lift;
        }
        if(carry>0||reach){
          // Set the slab down from above so the wrist clears the lower stones.
          const flat=handQ(V(.1,-.13,.98),V(.16,-1,-.15));
          orientation.slerp(flat,Math.max(grasp,carry));closed*=.3;
          const carryPoint=V(-.246,1.04,.304);
          wrist.lerp(carryPoint,carry*(1-grasp));
          if(reach&&p.reach){
            const grab=local(p,p.reach,stature).sub(grip.position.clone().applyQuaternion(orientation));
            grab.y=Math.max(.068,grab.y);
            wrist.lerp(grab,grasp);
          }
        }
      }
      const elbow=twoLink(shoulder,elbowHint,wrist,.283,.27);
      link(bones[arm],shoulder,elbow);
      // Transport the sleeve's frame around the elbow without adding a twist
      // when the forearm crosses vertical.
      const fore=bones[arm+1];
      fore.position.copy(elbow);
      fore.quaternion.setFromUnitVectors(elbow.clone().sub(shoulder).normalize(),
        wrist.clone().sub(elbow).normalize()).multiply(bones[arm].quaternion);
      bones[arm+2].position.copy(wrist);bones[arm+2].quaternion.copy(orientation);
      const influences=sets[active][1].morphTargetInfluences;
      if(j&&influences)influences[0]=closed;
    }
  }
  return {g,hand,grip,bones,update,sets};
}
L.makePlayer=buildRig;
})(LG,THREE);
