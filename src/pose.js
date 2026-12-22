// Joint positions for the mesh and for a live ball use the same sampled pose.
// Only a runner close to an incoming tag needs solving between display frames.
(function(create){
  if(typeof module!=='undefined'&&module.exports){
    module.exports=L=>create(L,require('../vendor/three.min.js'),require('../assets/motion.js').clips);
  }else LG.pose=create(LG,THREE,LG.clips);
})(function(L,T,tracks){
'use strict';
const {clamp,mix,smooth,PI,TAU,jumpHeight}=L;
const {sin,cos,max,min,abs,atan2,hypot}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Q=()=>new T.Quaternion();
const angles=new T.Euler();
const ease=(a,b,t)=>smooth((t-a)/(b-a));
const euler=(x,y,z=0)=>Q().setFromEuler(angles.set(x,y,z,'YXZ'));
const clips={};
for(const [key,s] of Object.entries(tracks)){
  const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  clips[key]=new Int16Array(bytes.buffer);
}
// Hips, hips L/R, knees, ankles, toes, shoulders, elbows, wrists, neck and head.
function sample(name,t,loop=false) {
  const v=clips[name],n=v.length/51;
  const frame=loop?(t%1)*n:clamp(t,0,n-1.00001);
  const index=Math.floor(frame),f=frame-index;
  const a=51*index,b=51*((index+1)%n);
  const read=k=>mix(v[a+k],v[b+k],f)*.0001;
  const p=[];
  for(let k=0;k<51;k+=3)p.push(V(read(k),read(k+1),read(k+2)));
  return p;
}
function blend(q,clip,w){
  if(w<=0)return;
  for(let i=0;i<q.length;i++)q[i].lerp(clip[i],w);
}
function local(p,point,scale) {
  const x=point.x-p.x,z=point.z-p.z;
  return V(x*cos(p.yaw)-z*sin(p.yaw),point.y||0,z*cos(p.yaw)+x*sin(p.yaw)).divideScalar(scale);
}
function twoLink(a,hint,end,l1,l2){
  // Constrain the wrist/ankle to a sphere and retain the captured plane of the elbow/knee.
  const axis=end.clone().sub(a);
  const len=axis.length()||.0001;axis.multiplyScalar(1/len);
  const d=clamp(len,abs(l1-l2)+.006,l1+l2-.0003);
  const along=(l1*l1-l2*l2+d*d)/(2*d);
  const bend=hint.clone().sub(a);
  bend.addScaledVector(axis,-axis.dot(bend));
  if(bend.lengthSq()<.000002)bend.set(0,0,1).addScaledVector(axis,-axis.z);
  bend.setLength(Math.sqrt(max(0,l1*l1-along*along)));
  end.copy(a).addScaledVector(axis,d);
  return a.clone().addScaledVector(axis,along).add(bend);
}
function idle(p,g,tm,serve,charge,keeper,breath){
  const defend=p.team!==g.attack;
  const engaged=g.held?clamp(g.chargeAge*1.8,0,1):['windup','flight'].includes(g.phase)?1:0;
  const crouch=[1.39,.69,.96,1.08,.71,.34,.49][p.role];
  const readiness=(defend?crouch+.27*engaged:.28)+.092*sin(tm*2+p.id*2.6);
  const shift=serve?.012*breath:.042*sin(1.73*p.id+tm*1.92)+[0,.064,-.072,.053,-.038,.066,-.078][p.role];
  const bend=serve?.048+charge*.044:.106*readiness;
  const z=serve?-.045-.04*charge:-.06*readiness;
  const pelvisY=.923-bend+.006*breath;
  const lean=serve?.046+.049*charge:.215*readiness;
  const twist=serve?-.21-.34*charge:.10*sin(1.7*p.id+tm*.75)+.103*sin(2*p.role);
  const q=[V(shift,pelvisY,z)];
  for(let s=1;s>=-1;s-=2){
    const i=s>0?0:1;
    const x=serve?.195*s:(.16+.118*crouch)*s-shift;
    const st=serve?.235*s:(keeper?.049:.14*sin(p.role*1.24))*s;
    q[1+i]=V(s*.106,0,-.06*s*twist);
    q[3+i]=V(s*.175,.5-pelvisY,st*.56+.14);
    q[5+i]=V(x,.09-pelvisY,st-z);
    q[7+i]=V(x+s*.026,.032-pelvisY,st-z+.14);
    q[9+i]=V(.195*cos(twist)*s,.458+.015*sin(p.id)*s,lean-.195*sin(twist)*s);
    const swing=.037*sin(tm*1.62+p.id+s*2.1);
    q[11+i]=V(s*(.29+.035*readiness),.216,.045+.139*readiness+swing);
    q[13+i]=V(s*(.27+.053*readiness),-.035+swing,.14+.23*readiness+st*.54);
    if(keeper){
      q[11+i]=V(.32*s,.179,.26);
      q[13+i]=V((.192+.036*breath)*s,-.041,.495+.042*engaged);
    }else if(defend&&p.role<5){
      const ready=(p.role===1&&s>0)||(p.role===2&&s<0)||(p.role===3&&s>0);
      q[13+i].x*=ready?.62:1;
      q[13+i].y+=ready?.143+engaged*.15:0;
      q[13+i].z+=ready?.16:.012;
    }else if(p.role===6||p.role===5&&s<0){
      q[11+i]=V(.42*s,.24,-.059);
      q[13+i]=V(.205*s,.063,.103);
    }
    if(serve){
      if(i===0){
        q[11]=V(.317,.202,.12+.08*charge);
        q[13]=V(.201,.205+.105*charge,.365+.052*charge);
      }
    }
  }
  q.push(V(0,.52,lean),V(0,.61,lean+.044));
  return q;
}
const height=[1,.98,1.03,.975,1.012,.959,1.008,1.022,.99,.979,1.03,.967,1.014,.994];
function body(p,game,charge=0){
  const running=p.gait,stature=height[p.id],time=game.clock;
  const b=game.ball,opening=p===game.thrower;
  const before=!game.broken&&!game.result;
  const serve=before&&opening;
  const keeper=before&&p===game.defenders[0];
  const isThrow=p.action==='throw'||p.action==='fieldThrow';
  const batting=p.action==='throw';
  const prep=p.action==='fieldThrow';
  const reach=p.action==='pickup'||p.action==='stack';
  const catchBall=p.action==='catch';
  const closing=p.team!==game.attack&&b.owner===-1&&!game.result&&b.y<2.14&&
    (b.source!==p.id||b.age>.5)&&!isThrow;
  const gap=closing?L.dist(p,b):10;
  const take=catchBall&&p.reach?1-ease(.014,.31,p.time):closing?1-ease(.59,1.77,gap):0;
  const contact=catchBall?p.reach:b;
  const scoop=take?take*(1-ease(.17,1.1,contact.y)):0;
  const ballInHand=b.owner===p.id;
  const t=p.time;
  const end=p.duration;
  const releaseAt=batting?L.OPEN_RELEASE:end-.36;
  const relative=t-releaseAt;
  const pass=prep&&((game.weapon?.pass&&ballInHand)||(b.mode==='pass'&&b.source===p.id));
  const finish=p.finish!==0?ease(0,.46,game.elapsed):0;
  const breath=sin(time*2.76+p.id*.96);
  const dive=p.jump>0&&p.team!==game.attack;
  const q=idle(p,game,time,serve,charge,keeper,breath);
  if(running>.001){
    const phase=(p.stride/TAU)%1;
    const run=sample('run'+(p.id%2),phase,true);
    for(let i=0;i<2;i++){
      const speed=clamp(p.speed/3.55,.63,1.22);
      run[5+i].z*=speed;run[7+i].z*=speed;
      run[3+i].z*=.91+.09*speed;
      run[13+i].y+=.06*speed;
      run[9+i].z+=.047*speed;
    }
    blend(q,run,running);
  }
  let stroke=0,grasp=0;
  if(isThrow){
    const f=pass?29:25;
    const moment=relative<0?f+relative/releaseAt*(pass?22:21):f+relative*64;
    const pose=sample(pass?'pass':'throw',moment);
    const stationary=prep?.16:.84;
    pose[0].z*=stationary;pose[0].x*=stationary;
    const follow=ease(-.06,.16,relative);
    pose[9].z+=.14*follow;pose[10].z+=.14*follow;
    // The planted foot stays just behind the chalk during the opening step.
    for(let j=0;j<2;j++){
      pose[5+j].x*=.77;pose[5+j].x+=(j?-.067:.067);
      if(prep){
        for(const i of [3,5,7])pose[i+j].lerp(q[i+j],.82);
      }
    }
    stroke=ease(0,Math.min(.155,.48*releaseAt),t)*(1-ease(end-.16,end,t));
    blend(q,pose,stroke);
  }
  if(reach||scoop>.001){
    const ratio=clamp(t/end,0,1),peak=p.action==='pickup'?.56:.61;
    const u=reach?(ratio<peak?ratio/peak:(1-ratio)/(1-peak)):scoop;
    if(reach)grasp=ease(.04,.97,u);
    const sampleTime=mix(7,33,u);
    const pose=sample('pick',sampleTime);
    const extend=ease(.24,.99,u);
    const point=reach?p.reach:contact;
    const forward=point?local(p,point,stature).z:.5;
    pose[0].y=max(.382+Math.min(.22,point.y*.49),pose[0].y);
    pose[0].z+=extend*clamp(forward-.58,-.14,.28);
    for(let j=0;j<2;j++){
      pose[9+j].z+=extend*.135;pose[9+j].y-=extend*.116;
      pose[3+j].x*=.65;pose[3+j].z+=.094;
      pose[5+j].z=.14*(j?-1:1)-pose[0].z;
      pose[5+j].y=.094-pose[0].y;
      pose[7+j]=pose[5+j].clone().add(V(.03*(j?-1:1),-.059,.128));
    }
    blend(q,pose,ease(0,.23,u));
  }
  const jump=p.jump>0?sin(PI*p.jump/.57):0;
  if(jump>0){
    q[0].y-=(dive?.153:.09)*jump;
    for(let j=0;j<2;j++){
      const s=j?-1:1;
      q[3+j].lerp(V(s*.183,-.229,.29),jump);
      q[5+j].lerp(V(s*.207,-.56,s*.171-.05),jump);
      q[11+j].lerp(V(.382*s,.353,.06),jump);
      q[13+j].lerp(V(.525*s,.446,.213),jump);
      if(dive){
        const dir=p.dashX||0;
        q[9+j].x-=dir*.237*jump;q[9+j].y+=dir*s*.109*jump;
        q[13+j].lerp(V(-dir*.585+.113*s,.22,.415),jump);
      }
    }
  }
  const reaction=(p.id*5%7)*.044;
  const celebrate=p.finish===1?ease(reaction,.41+reaction,game.elapsed):0;
  if(celebrate>0){
    const beat=sin(8.2*game.elapsed+p.id);
    const style=(p.id+game.turn)%4;
    q[0].y+=(.019+.022*beat)*celebrate;
    for(let j=0;j<2;j++){
      const s=j?-1:1;
      if(style===j||ballInHand&&j===1)continue;
      const pump=style===2&&j===0;
      q[11+j].lerp(V(.365*s,pump?.34:.623,.005),celebrate);
      q[13+j].lerp(V(.29*s+beat*.055,(pump?.59:.9)+beat*.044,.12),celebrate);
    }
  }else if(game.result?.tagged===p.id){
    const recoil=Math.sin(PI*clamp(game.elapsed/.47,0,1));
    q[0].y-=.064*recoil;
    for(let j=0;j<2;j++){
      q[9+j].z+=.12*recoil;
      q[13+j].x+=(j?-.13:.13)*recoil;
    }
  }
  const pelvis=q[0];
  const hipYaw=atan2(q[2].z-q[1].z,q[1].x-q[2].x);
  const hipQ=euler(.04,hipYaw);
  return {q,hipQ,stature,pelvis,serve,opening,finish,celebrate,breath,dive,running,ballInHand,
    isThrow,batting,prep,reach,stroke,relative,grasp,scoop,take,contact};
}
function leg(q,hipQ,j){
  const s=j?-1:1,pelvis=q[0];
  const hip=pelvis.clone().add(V(.103*s,-.009,0).applyQuaternion(hipQ));
  const ankle=pelvis.clone().add(q[5+j]),toe=q[7+j].clone().sub(q[5+j]);
  const planted=1-ease(.115,.19,ankle.y);
  ankle.y=max(.09,ankle.y);
  const knee=twoLink(hip,pelvis.clone().add(q[3+j]),ankle,.416,.431);
  const flex=clamp(-atan2(toe.y,toe.z)-.42,-.43,1.41)*(1-planted);
  const footQ=euler(flex,s*.10+clamp(atan2(toe.x,max(.044,toe.z)),-.75,.75)*.7);
  const foot=ankle.clone();foot.y=max(.09+.119*max(0,sin(flex)),foot.y);
  return {hip,knee,ankle,foot,footQ};
}
function shins(p,game) {
  const {q,hipQ,stature}=body(p,game);
  const root=V(p.x,jumpHeight(p),p.z);
  const rot=euler(0,p.yaw);
  const world=v=>v.multiplyScalar(stature).applyQuaternion(rot).add(root);
  return [0,1].map(j=>{
    const {knee,ankle,foot,footQ}=leg(q,hipQ,j);
    const toe=V(0,-.033,.14).applyQuaternion(footQ).add(foot);
    return {knee:world(knee),ankle:world(ankle),toe:world(toe)};
  });
}
function tagPoint(from,p,game){
  if(p.speed>.5||p.jump>0)return p;
  const legs=shins(p,game);
  const a=legs[0].ankle.lerp(legs[0].knee,.43);
  const b=legs[1].ankle.lerp(legs[1].knee,.43);
  return L.dist(from,a)<L.dist(from,b)?a:b;
}
// Check the flight segment against both moving calf and shoe capsules. Only
// the part below the knee is eligible. Return the first point of impact.
function impact(p,game,b,start) {
  const legs=shins(p,game);
  const here=V(),near=V(),axis=V();
  let closest=null;
  for(const {knee,ankle,toe} of legs){
    for(const end of [knee,toe]){
      axis.subVectors(end,ankle);
      const length2=axis.lengthSq(),radius=L.R+(end===toe?.052:.053)*height[p.id];
      function gap(u){
        here.lerpVectors(start,b,u);
        if(here.y>knee.y+.01)return 1;
        const t=clamp(near.subVectors(here,ankle).dot(axis)/length2,0,end===toe?1:.935);
        near.copy(ankle).addScaledVector(axis,t);
        return here.distanceToSquared(near)-radius*radius;
      }
      // A tick is less than one ball diameter. Four samples catch a graze
      // between ticks, then bisection resolves the contact to within 2 mm.
      for(let i=0;i<=4;i++){
        let hi=i*.25,lo=max(0,hi-.25);
        if(gap(hi)>0)continue;
        for(let n=0;n<5;n++){
          const m=(hi+lo)/2;
          if(gap(m)>0)lo=m;else hi=m;
        }
        gap(hi);
        if(!closest||hi<closest.t){
          const normal=here.clone().sub(near).normalize();
          closest={x:here.x,y:here.y,z:here.z,normal,t:hi};
        }
        break;
      }
    }
  }
  return closest;
}
return {body,leg,height,local,twoLink,shins,tagPoint,impact};
});
