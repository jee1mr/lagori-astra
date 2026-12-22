// Shared, skinned kit with one UV strip around the torso. Model space is +Y up, +Z forward.
(function(L,T){
'use strict';
const {sin,cos,abs,PI,max,min,pow}=Math;
const {smooth,mix,clamp,TAU}=L;
const vec=(...v)=>new T.Vector3(...v);
const base=[
 [0,.946,0],[0,1.16,0],[0,1.407,0],[0,1.515,.014],
 [.103,.937,0],[.103,.521,0],[.103,.09,0],
 [-.103,.937,0],[-.103,.521,0],[-.103,.09,0],
 [.195,1.407,0],[.195,1.124,0],[.195,.854,0],
 [-.195,1.407,0],[-.195,1.124,0],[-.195,.854,0]
];
L.bindPose=base;
// In wrist space, -Y points toward the fingertips and +Z out of the palm.
// Both the grasp and the visible ball must use exactly the same centre.
const ballGrip=L.ballGrip=vec(-.004,-.089,.091);
function wrapHand(vertex){
  const x=vertex.x,t=-vertex.y,z=vertex.z;
  const thumb=smooth((-x-.039)/.012)*smooth((t-.034)/.043);
  const pinky=smooth((x-.042)/.013);
  const joint=mix(.103-.021*pinky,.040,thumb);
  const flex=mix(.54-.21*pinky,.72,thumb)*smooth((t-joint+.019)/.044);
  // Rotate the phalanges around the knuckles. Blending toward a fist
  // linearly would shorten and flatten all the fingers against the ball.
  const u=t-joint,v=z-.013;
  const grip=vec(x-.009*thumb,-joint-u*cos(flex)+v*sin(flex),.013+u*sin(flex)+v*cos(flex));
  const radius=grip.sub(ballGrip).length();
  if(radius<L.R+.007)grip.setLength(L.R-.0006+max(0,radius-L.R+.008)*.51);
  return grip.add(ballGrip);
}
const skins=[0xb5744d,0x99583a,0xc88760,0xa46643,0x995b3c,0xc47e56,0xaf6a47,
             0xaf6741,0xc47d54,0x9c5c38,0xb87554,0xbd7b59,0x8f5036,0xc9895e];
const col=h=>new T.Color(h);
const cloth=[
  {base:'#1255dd',light:'#298fff',dark:'#07258a',side:'#081d54',trim:'#4aeeff',short:0x102653,stripe:0x4aeeff},
  {base:'#ef4816',light:'#ff8a25',dark:'#be250e',side:'#671f22',trim:'#ffdc65',short:0x381d31,stripe:0xffce55}
];
const bytes=s=>{
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
  const bin=atob(s),arr=new Uint8Array(bin.length);
  for(let k=0;k<bin.length;k++)arr[k]=bin.charCodeAt(k);
  return arr;
};
const i16=x=>new Int16Array(bytes(x).buffer),u16=x=>new Uint16Array(bytes(x).buffer);
const cache=new Map();
let skinMap;
function bodyParts(hi,person,skin){
  if(!skinMap){
    L.maps.people=L.parts.image;skinMap=L.texture("people");skinMap.colorSpace=T.SRGBColorSpace;
    skinMap.anisotropy=4;
  }
  const pack=L.parts[hi?'high':'low'];
  const which=[0,1,2,1,0,2,1,1,2,0,1,0,2,0][person.id];
  const info=[pack.heads[which],pack.hands,pack.shoes];
  const headSkin=skin.clone().multiplyScalar(1.12);
  const dyes=[headSkin,col(0x44312a),col(0xfbf4ea),col(0x403630),col(0x382820),
    col(0xfff5e4),col(0xfaf7ec),col(0x493028)];
  const pos=[],uv=[],idx=[],color=[],normal=[],joints=[],weights=[],delta=[];
  for(const source of info){
    const a=i16(source.p),n=new Int8Array(bytes(source.n).buffer),t=u16(source.u),c=bytes(source.c),f=u16(source.i);
    const morph=source.d?i16(source.d):null;
    const offset=pos.length/3;
    for(let i=0;i<a.length/3;i++){
      const k=i*5,mat=c[k+3],b=c[k+4],origin=base[b];
      const scale=b===3?1.025:1;
      const fit=hi&&b===15?wrapHand(vec().fromArray(a,i*3).divideScalar(30000)).toArray():null;
      const dye=dyes[mat]||dyes[0];
      for(let j=0;j<3;j++){
        let v=a[3*i+j]/30000;
        if(b===3&&j===1&&v<-.01)v*=1.22;
        pos.push(origin[j]+v*scale+(morph?.[i*3+j]||0)*.105/30000);
        delta.push(fit?fit[j]-v-(morph?.[3*i+j]||0)*.105/30000:0);
        normal.push(n[3*i+j]/127);
      }
      const shade=mat===0?(b===3?1.0:1.17):mat===3?1.22:1;
      color.push(dye.r*(c[k]/255)**2*shade,dye.g*(c[k+1]/255)**2*shade,dye.b*(c[k+2]/255)**2*shade);
      uv.push(t[i*2]/65535,t[i*2+1]/65535);
      joints.push(b,0,0,0);weights.push(1,0,0,0);
    }
    for(const k of f)idx.push(offset+k);
  }
  const geo=geometry(pos,color,uv,joints,weights,idx);
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  if(hi){
    geo.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)];
    const bent=new T.BufferGeometry();
    bent.setIndex(geo.index);
    bent.setAttribute('position',new T.Float32BufferAttribute(pos.map((p,i)=>p+delta[i]),3));
    bent.computeVertexNormals();
    const dn=bent.getAttribute('normal').array;
    for(let i=0;i<dn.length;i++)dn[i]=joints[4*Math.floor(i/3)]===15?dn[i]-normal[i]:0;
    geo.morphAttributes.normal=[bent.getAttribute('normal')];
    geo.morphTargetsRelative=true;
  }
  const mat=new T.MeshPhongMaterial({map:skinMap,vertexColors:true,alphaTest:.28,side:T.DoubleSide,
    shininess:17,specular:0x161414});
  return [geo,mat];
}
function geometry(position,colors,uv,indices,weights,tri){
  const g=new T.BufferGeometry();
  for(const [label,arr,n] of [['position',position,3],['color',colors,3],['uv',uv,2],
    ['skinIndex',indices,4],['skinWeight',weights,4]]){
    g.setAttribute(label,label==='skinIndex'?new T.Uint16BufferAttribute(arr,n):new T.Float32BufferAttribute(arr,n));
  }
  g.setIndex(tri);g.computeBoundingSphere();return g;
}
function shirt(person,hi){
  const c=cloth[person.team],canvas=document.createElement('canvas');
  const W=hi?1024:512,H=W/2;
  canvas.width=W;canvas.height=H;
  const t=canvas.getContext('2d');
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=hi?8:2;
  function paint(){
    const rng=L.random(6340+person.team);
    t.setTransform(W/1024,0,0,W/1024,0,0);
    let grad=t.createLinearGradient(0,0,0,512);
    [[0,c.light],[.28,c.base],[.7,c.base],[1,c.dark]].forEach(([v,k])=>grad.addColorStop(v,k));
    t.fillStyle=grad;t.fillRect(0,0,1024,512);
    const path=(color,points,width=0)=>{
      t.beginPath();
      for(let i=0;i<points.length;i+=2){
        if(i===0)t.moveTo(points[i],points[i+1]);
        else t.lineTo(points[i],points[i+1]);
      }
      if(width){t.strokeStyle=color;t.lineWidth=width;t.stroke()}
      else{t.fillStyle=color;t.fill()}
    };
    const text=(v,x,y,font,max=272,fill='#fff9ec')=>{
      t.font=font;t.textAlign='center';t.fillStyle=fill;t.fillText(v,x,y,max);
    };
    for(const x of [256,768]){
      for(const s of [-1,1]){
        t.save();t.translate(x,0);t.scale(s,1);
        for(let i=0;i<17;i++){
          const y=155+i*23;
          t.globalAlpha=.04+.10*(i/17);
          path(i%2?'white':c.dark,[0,y,128,y-61,165,y-35,256,y-94,256,y-76,166,y-15,128,y-39,0,y+19]);
        }
        t.globalAlpha=1;
        path(c.dark,[161,0,256,0,256,512,200,512,166,410,217,229]);
        path(c.side,[256,80,256,512,232,512,185,420,239,225]);
        path(c.trim,[192,315,172,404,201,512,207,512,180,402]);
        path('#ffffffd8',[242,12,85,14,161,62,202,53,238,170,222,60]);
        path(c.trim,[102,14,182,77,201,68,212,139,192,87,176,95,63,14]);
        path(c.dark,[28,0,174,0,222,15,186,54,153,53]);
        path('#ffffff5c',[92,4,154,82,178,130],1.5);
        t.restore();
      }
    }
    for(let y=8;y<498;y+=6){
      const a=Math.max(0,(y-305)/180);
      for(let x=0;x<1024;x+=6){
        t.fillStyle='rgba(4,20,57,'+((.04+.15*a)*(.35+rng()*.65))+')';
        t.fillRect(x+((y/6|0)%2)*3,y,2.4,1.7);
      }
    }
    // Back number, a second layer of ink, and two small crest marks.
    const name=person.name.toUpperCase(),team=L.sides[person.team].name.toUpperCase();
    t.shadowColor='#06142777';t.shadowOffsetY=2;t.shadowBlur=2;
    text(name.split('').join(' '),768,134,'700 44px Score, sans-serif',233);
    t.save();t.translate(768,0);t.scale(1.27,1);
    t.font='700 247px Score, sans-serif';t.lineWidth=5;t.strokeStyle=c.dark;
    t.strokeText(''+person.num,0,337,186);text(''+person.num,0,337,'700 247px Score, sans-serif',186);
    t.restore();
    text(team.split('').join(' '),768,391,'700 21px Barlow, sans-serif',262,c.trim);
    text(team,256,228,'italic 800 56px Game, sans-serif',304);
    text(''+person.num,256,329,'700 104px Score, sans-serif',135);
    path('#fff9ef',[305,108,341,108,341,132,323,145,305,132]);
    text(team[0],323,133,'italic 800 28px Game, sans-serif',23,c.dark);
    path('#fff9ef',[158,124,172,109,201,109,184,118,200,118,174,129]);
    t.shadowColor='transparent';
    for(let i=0;i<48000;i++){
      const x=rng()*1024,y=rng()*512;
      t.fillStyle=i%2?'#ffffff11':'#05112c15';t.fillRect(x,y,1.35,1.8);
    }
    t.fillStyle='white';t.fillRect(0,0,16,16);
    tex.needsUpdate=true;
  }
  paint();
  if(!document.fonts.check('700 44px Score'))document.fonts.ready.then(paint);
  return tex;
}
function bodyGeometry(person,hi,skin){
  const P=[],I=[],C=[],W=[],B=[],U=[];
  const side=cloth[person.team],team=col(side.base),blue=col(side.dark),accent=col(side.stripe),
    pants=col(side.short),white=col(0xfff9f1),sole=col(0xdce4f3);
  const count=hi?32:14;
  // Each row of a surface is an ellipse. Duplicate the texture seam, then smooth across it.
  const seams=[];
  function rings(rows,n,make){
    const start=P.length/3;
    for(let i=0;i<rows;i++){
      for(let j=0;j<=n;j++){
        const u=j/n,a=u*TAU-PI*.5;
        const [x,y,z,color,k,b=0,w=0,shade=1,uv]=make(i,a,u);
        P.push(x,y,z);C.push(color.r*shade,color.g*shade,color.b*shade);
        U.push(...(uv||[.006,.989]));B.push(k,b,0,0);W.push(1-w,w,0,0);
        if(i&&j){
          const v=start+i*(n+1)+j;
          I.push(v-n-2,v-n-1,v-1, v-n-1,v,v-1);
        }
      }
      seams.push([start+i*(n+1),start+i*(n+1)+n]);
    }
  }
  // Fitted cloth. Phase-shift the folds over the waist with tension around the shoulders.
  const rows=hi?43:16;
  rings(rows,hi?64:26,(i,a,u)=>{
    const v=i/(rows-1),theta=a;
    const x=sin(theta),z=cos(theta);
    const w=.184-.013*sin(v*PI*1.45)+.033*smooth((v-.40)*2.1)-.139*smooth((v-.87)/.13)+.037*pow(1-v,5);
    const d=.129-.023*sin(PI*v*1.65)-.080*smooth((v-.82)/.185)+.037*pow(1-v,5);
    const fold=sin(a*7+v*8)+.55*sin(a*14+v*14)+.28*sin(a*22+v*7);
    const wrinkles=(.0034*fold+.0031*sin(v*51+3*x+4*z+.5*sin(a*4)))*(.44+.6*cos(PI*v*.76));
    const hem=.008*sin(4*a+.5)*Math.pow(1-v,5)+.005*sin(9*a)*(1-v)*.37;
    const y=.894+.613*v+hem-.022*x*x*v*v-.026*Math.max(z,0)*smooth((v-.9)*10);
    const k=y>1.16?1:0,t=k?smooth((y-1.16)/.247):smooth((y-.95)/.21);
    let shade=1.00+.031*fold-.09*x*x-.11*pow(v,7)+(.038*sin(50*v+3*x+3*z)+.055*cos(22*a+5*v))*(1-v);
    if(i===0)shade*=.66;
    const X=x*(w+wrinkles),Z=z*(d+wrinkles)+.014*v-.01*sin(v*PI);
    return [X,y,Z,white,k,k+1,t,shade,[u,v]];
  });
  function strip(origin,rows,n=count){
    rings(rows.length,n,(i,a,u)=>{
      const [y,wx,wz,k,color,shade=1,shift=0,px=0,other=0,weight=0,waves=0]=rows[i];
      const wrinkle=waves*(.65*sin(a*7+.03*y)+.4*cos(a*5+23*y));
      return [origin+px+sin(a)*(wx+wrinkle),y,shift+cos(a)*(wz+wrinkle),
        color,k,other,weight,shade*(.97+.03*cos(3*a+y*17))];
    });
  }
  strip(0,[[1.438,.071,.061,2,skin,.55,.013],[1.497,.065,.066,2,skin,.69,.013,0,3,.4],
    [1.545,.059,.059,3,skin,.85,.02],[1.59,.061,.063,3,skin,.69,.032]]);
  rings(5,count,(i,a)=>{
    const r=[.104,.102,.093,.083,.071][i];
    const v=cos(a);
    return [sin(a)*r,1.488+i*.006-.043*max(0,v)**2,.013+v*r*.91,
      i===2?accent:blue,2,3,.03,.88+.04*i];
  });
  // Separate shorts legs overlap at the gusset. The waistband stays on the pelvis.
  strip(0,[[.857,.181,.109,0,pants,.83],[.902,.189,.126,0,pants,.69],
    [.94,.181,.12,0,pants,.65],[.968,.17,.113,0,pants,.82]]);
  for(const s of [1,-1]){
    const thigh=s>0?4:7,calf=thigh+1,foot=thigh+2;
    const arm=s>0?10:13,fore=arm+1,hand=arm+2;
    const x=.103*s,q=.195*s;
    // Calf taper, patella and quadriceps.
    strip(x,[
      [.074,.037,.043,foot,skin,.62],[.113,.036,.039,calf,skin,.73,0,0,foot,.4],
      [.195,.036,.042,calf,skin,.86,-.006],[.27,.045,.051,calf,skin,.91,-.011],
      [.35,.054,.064,calf,skin,.93,-.014],[.389,.054,.061,calf,skin,.96,-.013],
      [.45,.046,.049,calf,skin,.91,-.001],[.492,.048,.053,calf,skin,1,.003,0,thigh,.16],
      [.526,.055,.066,calf,skin,.99,.011,0,thigh,.55],
      [.557,.056,.064,thigh,skin,.9,.005,0,calf,.17],
      [.61,.066,.069,thigh,skin,.94,.009],[.666,.075,.078,thigh,skin,.85,.012],
      [.727,.083,.093,thigh,skin,.64,.002],[.79,.082,.095,thigh,skin,.56]],hi?22:10);
    strip(x,[
      [.055,.038,.045,foot,white,.73],[.128,.038,.044,calf,white,.82,-.003,0,foot,.19],
      [.164,.037,.044,calf,white,.94,-.006],[.185,.039,.045,calf,white,.91,-.006],
      [.192,.039,.045,calf,team,.95,-.007],[.199,.04,.046,calf,white,.99,-.007],
      [.206,.04,.046,calf,team,.92,-.007],[.214,.04,.047,calf,white,.97,-.007],
      [.219,.04,.047,calf,white,.92,-.007],[.22,.036,.041,calf,white,.77,-.007]],hi?20:9);
    const shorts=[
      [.636,.091,.104,.70,0],[.645,.103,.118,.88,0],[.657,.105,.119,1,0],
      [.665,.104,.118,.89,0],[.736,.11,.122,1,0],[.806,.111,.124,.86,.03],
      [.879,.099,.126,.74,.61],[.921,.086,.113,.76,.96],[.946,.068,.092,.71,1]];
    rings(shorts.length,hi?30:14,(i,a,u)=>{
      const [y,w,d,shade,weight]=shorts[i],u0=abs(cos(a)),o=.004*sin(a*5+16*y)+.003*cos(a*9-9*y);
      const outer=s*sin(a)>.72;
      const tint=outer&&cos(a)>.14&&cos(a)<.33?accent:outer?team:i===2?blue:pants;
      return [x+sin(a)*(w+o),y+.003*cos(4*a),cos(a)*(d+o)+.009,tint,thigh,0,weight,shade];
    });
    // Lower arms blend on either side of the elbow. A terry band follows the wrist.
    strip(q,[
      [.838,.019,.013,hand,skin,.93],[.855,.022,.016,hand,skin,.92],
      [.879,.031,.032,fore,skin,.9,0,0,hand,.06],[.904,.034,.035,fore,skin,.96],
      [.942,.039,.039,fore,skin,.95],[1.016,.046,.047,fore,skin,.97],
      [1.064,.047,.048,fore,skin,.96,-.004],[1.093,.041,.043,fore,skin,.9,-.003,0,arm,.11],
      [1.124,.041,.047,arm,skin,.9,-.007,0,fore,.55],[1.162,.044,.046,arm,skin,.98,-.004,0,fore,.08],
      [1.196,.05,.052,arm,skin,.94],[1.252,.056,.061,arm,skin,.78,.003],
      [1.309,.058,.063,arm,skin,.6],[1.37,.057,.054,arm,skin,.51]],hi?22:10);
    if(s<0||person.slot%2===1)strip(q,[
      [.853,.015,.013,fore,white,.63],[.852,.031,.032,fore,white,.80],
      [.856,.034,.035,fore,white,.94],[.867,.035,.036,fore,white,.92],
      [.896,.038,.039,fore,white,.94],[.901,.038,.039,fore,blue,.88],
      [.908,.039,.04,fore,white,.95],[.916,.04,.041,fore,white,.84],[.919,.037,.037,fore,white,.64]],hi?18:9);
    // Raglan sleeves. Blend the shoulder seam into the upper spine as the arm rises.
    strip(q,[
      [1.205,.058,.068,arm,blue,.67],[1.21,.071,.077,arm,blue,.91],
      [1.222,.072,.078,arm,accent,1],[1.229,.071,.078,arm,blue,.96],
      [1.244,.073,.079,arm,team,.86,0,0,2,0,.004],
      [1.273,.076,.08,arm,team,.92,.003,0,2,0,.003],
      [1.317,.078,.087,arm,team,.93,0,0,2,.02,.004],
      [1.385,.084,.096,arm,team,.96,0,-s*.009,2,.18,.002],
      [1.423,.081,.093,arm,team,1,.006,-s*.019,2,.48],
      [1.451,.073,.086,arm,blue,1,.012,-s*.04,2,.76],
      [1.472,.043,.066,2,team,1,.015,-s*.074],
      [1.479,.02,.045,2,blue,.98,.016,-s*.106]],hi?28:13);
  }
  const g=geometry(P,C,U,B,W,I);g.computeVertexNormals();
  const n=g.getAttribute('normal');
  for(const [a,b] of seams){
    const avg=vec().fromBufferAttribute(n,a).add(vec().fromBufferAttribute(n,b)).normalize();
    for(const k of [a,b])n.setXYZ(k,avg.x,avg.y,avg.z);
  }
  return [g,new T.MeshPhongMaterial({map:shirt(person,hi),vertexColors:true,shininess:8,specular:0x0b0b0b,side:T.DoubleSide})];
}
L.kit=function(person,hi){
  const key=person.id+(hi?'hi':'lo');
  if(!cache.has(key)){
    const skin=col(skins[person.id]);
    const model=[bodyGeometry(person,hi,skin),bodyParts(hi,person,skin)];
    for(const [,material] of model)material.onBeforeCompile=L.shadeKit;
    cache.set(key,model);
  }
  return cache.get(key);
};
})(LG,THREE);
