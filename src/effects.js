(function(L,T){
'use strict';
const {clamp,TAU,random,forecast}=L;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// One small pool serves footsteps, loose grit and clay from the square.
function dust(scene,view) {
  const count=280,rng=random(9143),shoes=[],foot=V();
  const geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const data=new T.BufferAttribute(new Float32Array(count*3),3);
  geo.setAttribute('position',pos);geo.setAttribute('plume',data);
  const grain=L.canvasTexture(64,64,(c,w,h)=>{
    const img=c.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const j=(x+y*w)*4;
      const r=Math.hypot(x-32,y-32)/32;
      img.data[j]=img.data[j+1]=img.data[j+2]=255;
      img.data[j+3]=255*Math.pow(clamp(1-r,0,1),1.7)*(.62+.43*rng());
    }
    c.putImageData(img,0,0);
  });
  const mat=new T.ShaderMaterial({
    uniforms:{cloud:{value:grain},height:{value:720}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float height; attribute vec3 plume; varying vec2 appearance;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(height*plume.x*projectionMatrix[1][1]*.5/-mv.z,1.,174.);
        appearance=plume.yz;
      }
    `,
    fragmentShader:`
      uniform sampler2D cloud; varying vec2 appearance;
      void main(){
        float a=texture2D(cloud,gl_PointCoord).a;
        vec3 col=mix(vec3(.64,.295,.12),vec3(1.,.819,.57),appearance.y);
        gl_FragColor=vec4(col,a*appearance.x);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Points(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
  const pool=Array.from({length:count},()=>({ttl:-1}));
  let idx=0,lastTime=0;
  function puff(x,z,amount,n) {
    for(let i=0;i<n;i++){
      const grit=i%3===2,a=rng()*TAU,s=(.3+1.29*rng())*amount*(grit?1.83:1);
      const p=pool[idx++%count],life=grit?.16+.32*rng():.41+.43*rng();
      const dx=Math.cos(a),dz=Math.sin(a);
      Object.assign(p,{x:x+dx*.06,y:.036+rng()*.046,z:z+dz*.06,vx:dx*s,vz:dz*s,
        vy:(.29+rng())*amount*(grit?2.15:.67),size:grit?.031+.027*rng():(.35+.61*rng())*amount,
        opacity:grit?.92:.31+.24*rng(),warm:rng(),ttl:life,life,grit});
    }
  }
  function clear(){for(const p of pool)p.ttl=-1;shoes.length=0}
  view.onEvent=e=>{
    if(e.type==='break')puff(e.x,e.z,1.46,43);
    if(e.type==='pickup')puff(e.x,e.z,.41,5);
    if(e.type==='stone')puff(e.x,e.z,.71,11);
    if(e.type==='bounce'&&e.force>1)puff(e.x,e.z,clamp(e.force*.22,.36,.92),7);
    if(e.type==='jump')puff(e.x,e.z,.7,10);
    if(e.type==='set')clear();
  };
  return (time,g,dt)=>{
    if(g.clock<lastTime||g.clock-lastTime>.205)clear();
    lastTime=g.clock;
    for(const p of g.players){
      const k=Math.floor(p.stride/Math.PI+.11);
      if(k!==shoes[p.id]&&shoes[p.id]!=null&&p.speed>2.45&&!p.jump&&!g.result){
        const shoe=view.actors[p.id].bones[k%2?9:6];
        foot.set(0,0,.04).applyMatrix4(shoe.matrixWorld);
        puff(foot.x,foot.z,.18+p.speed*.075,p.id===g.control?6:3);
      }
      shoes[p.id]=k;
    }
    let h=0;
    for(const p of pool){
      if(p.ttl<0)continue;
      p.ttl-=dt;if(p.ttl<0)continue;
      const f=1-p.ttl/p.life;
      if(!p.grit){p.vx+=dt*(.47-3*p.vx);p.vz*=1-dt*3;p.vy*=1-dt*4}
      else p.vy-=9.81*dt;
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
      if(p.y<0){p.ttl=-1;continue}
      pos.setXYZ(h,p.x,p.y,p.z);
      data.setXYZ(h,p.size*(p.grit?1:.29+1.86*f),p.opacity*(1-f),p.warm);
      h++;
    }
    pos.needsUpdate=true;data.needsUpdate=true;
    geo.setDrawRange(0,h);mat.uniforms.height.value=view.canvas.height;
  };
}

// Reconstruct a short, tapering exposure along the current ballistic arc.
// It stops at the last contact, even when a bounce falls between two display frames.
function streak(scene,view) {
  const geo=new T.BufferGeometry(),n=15,faces=[],uv=[];
  const pts=new T.BufferAttribute(new Float32Array(2*n*3),3);
  for(let i=0;i<n;i++){
    const k=i*2;
    uv.push(0,i/(n-1),1,i/(n-1));
    if(i)faces.push(k-2,k-1,k,k-1,k+1,k);
  }
  geo.setAttribute('position',pts);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 v;
      void main(){
        float fade=pow(1.-v.y,1.7)*(1.-abs(v.x*2.-1.));
        gl_FragColor=vec4(1.,.91,.226,.62*fade);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);
  const point=V(),tangent=V(),side=V();
  return (time,g)=>{
    const b=g.ball,speed=L.len(b.vx,b.vz);
    const length=Math.min(b.age-(b.contact||0),.114);
    mesh.visible=!g.result&&b.owner<0&&speed>4&&length>.001;
    if(!mesh.visible)return;
    for(let i=0;i<n;i++){
      const u=i/(n-1),t=-length*u,c=forecast(b,t);
      point.set(c.x,Math.max(c.y,L.R),c.z);
      tangent.set(b.vx,b.vy-L.G*t,b.vz);
      side.subVectors(view.camera.position,point).cross(tangent).setLength(.058*(1-u*.88));
      pts.setXYZ(i*2,point.x-side.x,point.y-side.y,point.z-side.z);
      pts.setXYZ(i*2+1,point.x+side.x,point.y+side.y,point.z+side.z);
    }
    pts.needsUpdate=true;
  };
}
function sight(scene,view){
  const geo=new T.PlaneGeometry(.058,1);
  geo.rotateX(-Math.PI*.5);
  const mat=new T.ShaderMaterial({
    uniforms:{lengthM:{value:0},alpha:{value:0}},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 v;uniform float lengthM,alpha;
      void main(){
        float a=smoothstep(.34,.49,fract(v.y*lengthM*3.))*alpha;
        gl_FragColor=vec4(1.,.045,.015,a);
        #include <colorspace_fragment>
      }`
  });
  const beam=new T.Mesh(geo,mat);
  beam.frustumCulled=false;beam.renderOrder=2;scene.add(beam);
  return (time,g)=>{
    const t=g.threat;
    beam.visible=!!t&&!g.replay;
    if(!beam.visible)return;
    const a=t.from,len=L.dist(a,t);
    beam.position.set((a.x+t.x)*.5,.026,(a.z+t.z)*.5);
    beam.rotation.y=Math.atan2(t.x-a.x,t.z-a.z);beam.scale.z=len;
    mat.uniforms.lengthM.value=len;
    mat.uniforms.alpha.value=(t.to===g.control?.82:.47)*clamp(1.17-.53*t.eta,0,1);
  };
}
L.effects=(scene,view)=>{
  const bits=[dust(scene,view),streak(scene,view),sight(scene,view)];
  return (time,g,dt)=>bits.forEach(fn=>fn(time,g,dt));
};
})(LG,THREE);
