(function(L,T){
'use strict';
const {PI,TAU,clamp,mix}=L;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {cos,sin,atan2,abs,min,max}=Math;
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
function figure(p){
  const j=p.j.map(v=>V(...v));
  return {j,p:new Int16Array(bytes(p.p).buffer),n:new Int8Array(bytes(p.n).buffer),
    c:bytes(p.c),b:bytes(p.b),w:bytes(p.w),u:new Uint16Array(bytes(p.u).buffer),i:new Uint16Array(bytes(p.index).buffer),palette:p.palette};
}
const tops=[0xfeba3b,0xe2cfbb,0x51b0c4,0xe85235,0x2c445e,0x256598,0xbb464b,0xe3d599,0xeeeeec,0x9d535c,0x334359,0xee7a40,0x905c91,0x459275,0xf4e6ce];
const complexion=[0xc98459,0xb27652,0xbc7347,0x9a6244,0xb67450,0xce8b65,0x8f5339];
function spectator(group,model,x,z,elev,mode,rng,side,cluster){
  const {p,n,c,u,b,w,i,j,palette}=model;
  const rand=a=>a[Math.floor(rng()*a.length)];
  const skin=rand(complexion),shirt=rng()<.33?cluster:rand(tops);
  const dressing={cloth:shirt,hair:0x392b27,hairAlt:0x3b2d2b,curl:0x342927,shoe:rand([0xf1dbb4,0xa29276,0x534545]),
    skin,eye:0xebe3d5,denim:rand([0x2e3b4e,0x464147,0x3d5971,0x283345,0x453635,0x3b3934,0xe4dac3]),hem:0xfad69f,
    pallu:rand(tops),blouse:rand(tops),brass:0xffc172,bag:0x643726,pack:0x2d3244};
  const shades=palette.map(s=>new T.Color(dressing[s]||0x8a6350));
  const rootYaw=Math.atan2(-x,-z)+.56*(rng()-.5),size=.88+.16*rng();
  const q=y=>new T.Quaternion().setFromAxisAngle(V(0,1,0),y);
  const global=q(rootYaw),bend=.08+.24*rng();
  const rotations=j.map(()=>global.clone());
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(mode===0?.11*rng():bend,rootYaw,0,'YXZ'));
  for(const k of [1,2,3,4,5,6,14])rotations[k]=tilt;
  rotations[5]=q(rootYaw+.44*(rng()-.5));
  const dest=j.map(()=>V());
  const direction=(bone,child,x,y,z)=>{
    const a=j[child].clone().sub(j[bone]).normalize();
    const target=V(x,y,z).normalize();
    rotations[bone]=new T.Quaternion().setFromUnitVectors(a,target).premultiply(global);
  };
  const style=rng();
  for(const s of [1,-1]){
    const a=s>0?7:15,l=a+3;
    if(mode===1){
      // Front row cross-legged in the dust.
      direction(l,l+1,.43*s,.296,.72);direction(l+1,l+2,-.94*s,-.33,.41);
      direction(a,a+1,.23*s,-.81,.53);direction(a+1,a+2,-.13*s,-.81,.56);
    }else if(mode===2){
      direction(l,l+1,.14*s,-.19,1);direction(l+1,l+2,.13*s,-1,.19);
      direction(a,a+1,.202*s,-.81,.29);direction(a+1,a+2,-.22*s,-.59,.62);
    }else if(style<.24){
      direction(a,a+1,.57*s,-.88,.13);direction(a+1,a+2,-.5*s,-.55,.43);
    }else if(style<.46){
      direction(a,a+1,.12*s,-1,.06);direction(a+1,a+2,-.88*s,.48,.46);
    }else if(style<.59){
      direction(a,a+1,.22*s,-.68,.48);direction(a+1,a+2,-.61*s,.75,.28);
    }else if(style<.65&&s<0){
      direction(a,a+1,-.66,.66,.39);direction(a+1,a+2,.83,.68,-.21);
    }else{
      direction(a,a+1,.193*s,-1,.08);direction(a+1,a+2,-.07*s,-1,.22);
    }
    rotations[a+2]=rotations[a+1];
    if(mode!==0){
      rotations[l+2]=new T.Quaternion().setFromEuler(new T.Euler(-.22,rootYaw+.62*s,.09*s,'YXZ'));
      rotations[l+3]=rotations[l+2];
    }
  }
  dest[0].set(x,elev+(mode===1?.176:mode===2?.584:j[0].y)*size,z);
  for(let a=1;a<j.length;a++){
    const par=L.crowdData.parents[a];
    dest[a].copy(j[a]).sub(j[par]).applyQuaternion(rotations[par]).multiplyScalar(size).add(dest[par]);
  }
  const matrices=j.map((pt,k)=>{
    const origin=pt.clone().applyQuaternion(rotations[k]).multiplyScalar(-size).add(dest[k]);
    return new T.Matrix4().compose(origin,rotations[k],V(size,size,size));
  });
  const n0=group.pos.length/3,phase=rng()*TAU;
  const tmp=V(),pt=V(),normal=V(),tn=V();
  const shade=.84+rng()*.35;
  for(let a=0;a<p.length/3;a++){
    pt.set(0,0,0);normal.set(0,0,0);
    for(let k=0;k<4;k++){
      const bone=b[a*4+k],wt=w[a*4+k]/255;
      if(wt<.0001)continue;
      tmp.fromArray(p,3*a).divideScalar(15000).applyMatrix4(matrices[bone]);
      tn.fromArray(n,3*a).divideScalar(127).applyQuaternion(rotations[bone]);
      pt.addScaledVector(tmp,wt);normal.addScaledVector(tn,wt);
    }
    const light=L.shade(normal.normalize())*shade;
    const dye=shades[c[a*4+3]];
    const occlusion=min(1,.44+pt.y*1.8);
    const y=clamp((pt.y-elev-.28)/1.4,0,1);
    const shadeR=light*occlusion*(c[a*4]/255)**2;
    group.add(pt,[dye.r*shadeR,dye.g*shadeR,dye.b*shadeR],1,u[2*a]/65535,u[2*a+1]/65535);
    group.wave.push(phase,y,side);
  }
  for(let k=0;k<i.length;k+=3){
    if(palette[c[4*i[k]+3]]==='hairAlt')continue;
    group.index.push(n0+i[k],n0+i[k+1],n0+i[k+2]);
  }
}
L.crowd=(scene,view)=>{
  const all=L.crowdData.people.map(figure);
  const rng=L.random(7112);
  L.maps.people=L.parts.image;
  const tex=L.texture('people');
  const clock={value:0},cheer={value:0};
  const bench=new L.Batch();
  const shadows=new L.Batch();
  const stamp=L.canvasTexture(96,96,c=>{
    const grad=c.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'#241310ac');grad.addColorStop(.5,'#30142072');grad.addColorStop(1,'#23182000');
    c.fillStyle=grad;c.fillRect(0,0,96,96);
  });
  const watch=(group,xx,z,kind,indices,cluster,side,offset=0)=>{
    const x=side?z*side:xx;
    z=side?xx:z;
    spectator(group,all[indices[Math.floor(rng()*indices.length)]],x,z,offset,kind,rng,side,cluster);
    const w=kind===1?.62:.47;
    shadows.quad([x-w,.007,z+.31],[x+w,.007,z+.32],[x+w+.43,.007,z-.27],[x-w+.43,.007,z-.27],0xffffff);
  };
  const groups=[];
  const build=()=>{
    const group=new L.Batch();group.wave=[];groups.push(group);return group;
  };
  const seats=build(),standing=build();
  for(let i=0;i<29;i++){
    if([6,13,24].includes(i))continue;
    const x=-10.32+i*.74+rng()*.105,z=-11.12-.21*rng();
    const cluster=i<13?0x1664aa:0xeb462a;
    if(i<20)watch(seats,x,z,1,[1,3,6,7,8],cluster,0);
    if(i>=20||i<8||i>11&&i<18||rng()<.43)
      watch(standing,x+.28,z-.87-rng()*.24,0,[0,1,1,2,3,4,5,7,9,11],cluster,0);
  }
  for(const side of [-1,1]){
    const group=build();
    bench.box(side*11.31,.225,-.19,.71,.46,18.8,0x765843);
    bench.box(side*11.31,.449,-.19,.76,.061,18.84,0xbab49c);
    for(let i=0;i<25;i++){
      const z=-9+i*.74+(rng()-.5)*.162,cluster=side<0?0x0568bb:0xef5520;
      if(i!==4&&i!==18)watch(group,z,11.26,2,[1,3,4,6,7,8],cluster,side);
      if(i%4!==3)watch(group,z+.28,12.09+rng()*.4,0,[0,1,2,3,4,5,7,8,9,11],cluster,side);
    }
  }
  const back=build();
  for(let i=0;i<25;i++){
    if([4,13,19].includes(i))continue;
    const x=-9.36+i*.76,z=11.86+.26*rng();
    watch(back,x,z,i<3||i>21?1:0,[0,1,1,2,3,7,8,9,10],i>14?0x1664aa:0xeb462a,0);
  }
  bench.bake(scene);
  shadows.bake(scene,{map:stamp,transparent:true,depthWrite:false});
  for(const group of groups){
    const mesh=group.bake(scene,{map:tex,alphaTest:.29});
    mesh.geometry.setAttribute('crowd',new T.Float32BufferAttribute(group.wave,3));
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.time=clock;shader.uniforms.cheer=cheer;
      shader.vertexShader='attribute vec3 crowd;uniform float time;uniform float cheer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float wave=sin(time*(1.25+crowd.x*.085)+crowd.x);
        float clap=sin(time*12.+crowd.x);
        transformed.x+=wave*.034*crowd.y;
        transformed.y+=crowd.y*(.012*wave+cheer*.077*(1.+clap));
        transformed.z+=crowd.y*(.019*wave+cheer*.033*clap);
      `);
    };
  }
  return (time,g)=>{
    clock.value=time;
    cheer.value=(g.result&&g.result.winner>=0)?L.smooth(g.elapsed*3)*(1-L.smooth((g.elapsed-1)*.55)):g.broken?max(0,.49-(g.clock-g.brokeAt)):0;
  };
};
})(LG,THREE);
