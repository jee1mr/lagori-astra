(function(L,T){
'use strict';
const {X,Z,LINE,clamp,random,PI,TAU}=L;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const textures=new Map();
L.assetLoads=[];
L.texture=(key,repeat=false,linear=false)=>{
  if(textures.has(key))return textures.get(key);
  let ready;
  const promise=new Promise(resolve=>{ready=resolve});
  L.assetLoads.push(promise);
  const tex=new T.TextureLoader().load(L.maps[key],ready,undefined,()=>{console.warn('Missing material',key);ready()});
  if(!linear)tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=key==='ground'?8:4;
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  textures.set(key,tex);
  return tex;
};
// A slow connection should never delay the first throw for the last two
// texture levels. Keep the playable maps if this optional request fails.
L.loadDetail=async function(){
  const script=document.createElement('script');
  const loaded=new Promise(resolve=>{
    script.onload=()=>resolve(true);
    script.onerror=()=>resolve(false);
  });
  script.src='assets/detail.js';
  script.fetchPriority='low';
  document.head.append(script);
  const ok=await loaded;
  script.remove();
  if(!ok||L.preview)return;
  try {
    const maps=await Promise.all(['ground','people'].map(async key=>{
      const image=new Image();
      image.src=L.maps[key];
      await image.decode();
      return [textures.get(key),image];
    }));
    return ()=>{
      for(const [tex,image] of maps){
        tex.dispose();
        tex.image=image;
        tex.needsUpdate=true;
      }
    };
  }catch{return}
};
L.canvasTexture=(w,h,draw)=>{
  const el=document.createElement('canvas');
  el.width=w;el.height=h;draw(el.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
};
// Project a single soft canopy pattern along the same light ray on players and earth.
function shadeMap(){
  const rand=L.random(2156),n=768;
  const mask=document.createElement('canvas');mask.width=mask.height=n;
  const c=mask.getContext('2d');
  c.translate(n*.5,n*.5);c.scale(n/28,n/28);
  const blob=(x,z,w,h,v)=>{
    c.beginPath();c.ellipse(x,z,w,h,.38+rand()*.81,0,TAU);
    c.fillStyle='rgba(0,0,0,'+v+')';c.fill();
  };
  function crown(x,z,r){
    for(let k=0;k<56;k++){
      const a=TAU*rand(),d=Math.sqrt(rand())*r;
      const cx=x+Math.cos(a)*d*1.12,cz=z+Math.sin(a)*d*.81+d*Math.cos(a)*.24;
      blob(cx,cz,.75,.61,.18);
      for(let j=0;j<32;j++){
        const u=rand()*TAU,v=rand()*.9;
        blob(cx+Math.sin(u)*v,cz+Math.cos(u)*v,.044+rand()*.17,.06+.23*rand(),.56);
      }
    }
  }
  crown(-10.59,-3.96,3.81);crown(-9.9,5.26,3.83);
  crown(-7.96,-10.36,3.47);crown(-.92,-12.2,3.94);
  crown(6.02,-11.4,4.09);crown(11.75,-7.36,3.02);
  crown(-3.8,10.07,3.27);crown(10.77,7.53,3.71);
  return L.canvasTexture(n,n,ctx=>{
    ctx.filter='blur(1.8px)';ctx.drawImage(mask,0,0);
  });
}
L.shadeKit=(shader)=>{
  shader.uniforms.canopy={value:L.canopy};
  shader.vertexShader='varying vec2 patchUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 world=(modelMatrix*vec4(transformed,1.)).xyz;
    patchUV=.5+(world.xz+vec2(1.4,.792)*world.y)*vec2(.0357143,-.0357143);`);
  shader.fragmentShader='varying vec2 patchUV;uniform sampler2D canopy;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 normW=inverseTransformDirection(normal,viewMatrix);
    float sun=max(dot(normW,vec3(-.738,.528,-.418)),0.);
    float sheen=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.9);
    outgoingLight+=vec3(.233,.171,.094)*sun*sheen;
    outgoingLight*=1.-texture2D(canopy,patchUV).a*vec3(.408,.339,.231);
    #include <opaque_fragment>`);
};
function clay(scene,stadium){
  const surface=L.texture('ground'),detail=L.texture('tiny',true,true);
  const m=new T.MeshLambertMaterial({map:surface});
  const groundShader=grit=>shader=>{
    shader.uniforms.canopy={value:L.canopy};
    shader.fragmentShader='uniform sampler2D canopy;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float shade=texture2D(canopy,vMapUv).a;
      outgoingLight*=1.-vec3(.52,.456,.35)*shade;
      #include <opaque_fragment>`);
    if(!grit)return;
    shader.uniforms.detailTex={value:detail};
    shader.fragmentShader='uniform sampler2D detailTex;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 gCoord=vMapUv*10.65;
      float grit=texture2D(detailTex,gCoord).r;
      float mineral=texture2D(detailTex,gCoord*vec2(2.73,2.72)).r;
      float luma=(grit-0.342)*1.76+(mineral-0.342)*.80;
      diffuseColor.rgb*=1.+luma;
    `);
  };
  m.onBeforeCompile=groundShader(true);
  // Share the baked surface at the seam between in-bounds clay and the apron.
  const pitch=new T.PlaneGeometry(20.04,21.20);
  const uv=pitch.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(uv.getX(i)-.5)*20.04/28,.5+(uv.getY(i)-.5)*21.20/28);
  const ground=new T.Mesh(pitch,m);
  ground.rotation.x=-PI/2;ground.receiveShadow=true;scene.add(ground);
  const apron=new T.Mesh(new T.PlaneGeometry(28,28),new T.MeshLambertMaterial({map:surface}));
  apron.material.onBeforeCompile=groundShader(false);
  apron.material.customProgramCacheKey=()=>'apron';
  apron.rotation.x=-PI/2;stadium.add(apron);
  const surroundings=new T.PlaneGeometry(190,190),uvs=surroundings.attributes.uv;
  for(let i=0;i<uvs.count;i++)uvs.setXY(i,uvs.getX(i)*11,uvs.getY(i)*11);
  const surrounding=new T.Mesh(surroundings,new T.MeshLambertMaterial({color:0xa98f6a,map:detail}));
  surrounding.rotation.x=-PI/2;surrounding.position.y=-.011;stadium.add(surrounding);
}
function sky(scene) {
  const skyMap=L.texture('sky');
  const mat=new T.ShaderMaterial({
    uniforms:{clouds:{value:skyMap}},side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(direction);
        vec2 uv=vec2(fract(atan(d.z,d.x)*.15915494+.52),.502+asin(d.y)*.52);
        vec3 sky=texture2D(clouds,uv).rgb;
        float fog=exp(-max(0.,d.y)*10.7);
        vec3 air=mix(vec3(.51,.72,.94),vec3(1.,.843,.59),fog*.83);
        vec3 c=mix(sky*vec3(1.18,1.21,1.12),air,.17+.39*fog);
        float dist=distance(d,normalize(vec3(-.85,.37,-1.)));
        c+=vec3(.50,.27,.11)*exp(-dist*3.6);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.SphereGeometry(118,48,24),mat);
  mesh.renderOrder=-20;mesh.frustumCulled=false;scene.add(mesh);
}
function contactShadows(scene,view){
  const tex=L.canvasTexture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    for(const [stop,alpha] of [[0,1],[.19,.88],[.48,.50],[.72,.16],[1,0]])g.addColorStop(stop,'rgba(255,255,255,'+alpha+')');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const geo=new T.PlaneGeometry(2,2);geo.rotateX(-PI/2);
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:T.NormalBlending,color:0xffffff});
  mat.fog=false;
  // Per-instance darkness times the radial falloff, independent of framebuffer alpha.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',
      'gl_FragColor=vec4(.070,.037,.025,gl_FragColor.a*(1.-vColor.r)*.78);');
  };
  const count=14*3+1+7;
  const mesh=new T.InstancedMesh(geo,mat,count);
  mesh.frustumCulled=false;mesh.renderOrder=1;scene.add(mesh);
  const transform=new T.Object3D(),color=new T.Color(),point=V();
  let ix=0;
  function shade(x,z,w,h,a,rot=0){
    if(a<.015)return;
    transform.position.set(x,.004,z);transform.rotation.y=rot;transform.scale.set(w,1,h);
    transform.updateMatrix();mesh.setMatrixAt(ix,transform.matrix);
    color.setRGB(1-a*.84,1-a*.92,1-a*.94);mesh.setColorAt(ix++,color);
  }
  return g=>{
    ix=0;
    for(let i=0;i<14;i++){
      const p=g.players[i],rig=view.actors[i];
      shade(p.x,p.z,.63,.53,.24*(1-L.jumpHeight(p)));
      for(const k of [6,9]){
        point.set(0,-.075,.029).applyMatrix4(rig.bones[k].matrixWorld);
        shade(point.x,point.z,.14,.253,.77*clamp(1-(point.y-.005)*5,0,1),p.yaw);
      }
    }
    for(const stone of g.stones)if(stone.mode!=='carried'&&stone.y<.2){
      shade(stone.x,stone.z,stone.r*1.73,stone.r*1.73,.85*clamp(1-stone.y*4,0,1));
    }
    const b=view.ball.position;
    shade(b.x,b.z,.144+.044*b.y,.144+.044*b.y,.84/(1+b.y*2.2));
    mesh.count=ix;mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  };
}
// A separate image for objects beyond the ropes leaves the pitch and athletes at full resolution.
function backdrop(scene,stadium,view) {
  const rt=new T.WebGLRenderTarget(1,1);
  const uniforms={imageMap:{value:rt.texture},delta:{value:new T.Vector2()},lowShot:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:true,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      varying vec2 coord; uniform vec2 delta; uniform float lowShot; uniform sampler2D imageMap;
      void main(){
        vec2 d=delta*lowShot;
        vec3 rgb=texture2D(imageMap,coord).rgb;
        if(lowShot>.01){
        rgb*=.24;
        rgb+=texture2D(imageMap,coord+vec2( d.x, d.y*.54)).rgb*.19;
        rgb+=texture2D(imageMap,coord+vec2(-d.x,-d.y*.54)).rgb*.19;
        rgb+=texture2D(imageMap,coord+vec2( d.x*.54,-d.y)).rgb*.19;
        rgb+=texture2D(imageMap,coord+vec2(-d.x*.54, d.y)).rgb*.19;
        }
        float light=pow(max(0.,1.-distance(coord,vec2(.13,.91))),3.);
        float edge=smoothstep(.43,.70,distance(vec2(.5),coord));
        rgb=rgb*vec3(.92,.949,1.)*(1.-edge*.19);
        rgb+=lowShot*(vec3(.011,.008,.004)+vec3(.105,.066,.027)*light);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.renderOrder=200;quad.frustumCulled=false;scene.add(quad);
  const last=new T.Matrix4(),vp=new T.Matrix4();
  let prev=-100;
  return time=>{
    const {renderer:r,canvas,camera:cam}=view;
    const scale=[.73,.68,.61][view.tier],w=Math.ceil(canvas.width*scale),h=Math.ceil(canvas.height*scale);
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    if(rt.width!==w||rt.height!==h){
      rt.setSize(w,h);prev=-100;
      const amount=clamp(canvas.height*.00172,1.14,3.2);
      uniforms.delta.value.set(amount/canvas.width,amount/canvas.height);
    }
    if(time>=prev&&time-prev<1/24&&vp.equals(last))return;
    last.copy(vp);prev=time;
    uniforms.lowShot.value=1-L.smooth((cam.position.y-1.9)/6.4);
    r.setRenderTarget(rt);r.render(stadium,cam);r.setRenderTarget(null);
  };
}
L.buildField=(scene,view)=>{
  const stadium=new T.Scene();
  for(const light of scene.children)if(light.isLight){
    const copy=light.clone();copy.castShadow=false;stadium.add(copy);
  }
  stadium.background=new T.Color(0xc0d4df);
  scene.fog=new T.FogExp2(0xffdfbd,.010);
  stadium.fog=new T.FogExp2(0xfce2c5,.014);
  L.canopy=shadeMap();
  sky(stadium);clay(scene,stadium);
  const shade=contactShadows(scene,view);
  const features=[L.environment,L.trees,L.crowd].map(fn=>fn(stadium,view)).filter(Boolean);
  features.push(L.effects(scene,view),backdrop(scene,stadium,view));
  return {tick(time,g,dt){
    shade(g);for(const fn of features)fn(time,g,dt);
  }};
};
})(LG,THREE);
