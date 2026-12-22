(function(L,T){
'use strict';
const {PI,TAU,Batch,clamp,mix}=L;
const {sin,cos,abs,sqrt,round,max,min}=Math;
function school(b,roof,x,z,n){
  const tile=0x913e25,plaster=0xf4ce91,pillar=0x923c26,deep=0x312623,cream=0xffddaa;
  const w=2.62*n,base=x-w/2;
  b.box(x,1.86,z-3.7,w,3.72,6.9,plaster,.79);
  b.box(x,.27,z+.73,w+.34,.54,2.04,0x82644b);
  b.box(x,.08,z+1.86,w+.56,.16,.68,0x816955);
  b.box(x,.23,z+1.69,w+.36,.21,.44,0x9e8068);
  b.box(x,3.16,z+1.43,w+.34,.45,.25,cream,.85);
  b.box(x,3.42,z+1.46,w+.4,.13,.22,pillar);
  b.box(x,.68,z-.21,w,.39,.1,pillar);
  for(let i=0;i<=n;i++){
    const p=base+i*2.62;
    b.box(p,1.83,z+1.44,.217,2.9,.24,pillar);
    b.box(p,.77,z+1.45,.33,.5,.34,cream);
    b.box(p,.59,z+1.49,.37,.122,.40,pillar);
    b.box(p,2.91,z+1.39,.37,.16,.38,cream);
    if(i===n)break;
    const d=p+1.31;
    b.box(d,1.785,z-.11,1.48,1.56,.137,deep,.36);
    b.box(d,1.86,z-.02,.043,1.58,.048,plaster,.54);
    for(let a=0;a<3;a++)b.box(d,1.25+a*.52,z,1.51,.033,.045,0x6d5739);
    b.box(d,.987,z,1.68,.13,.2,0xd7b990);
    b.box(d,.95,z+1.40,2.39,.77,.118,plaster);
    b.box(d,1.34,z+1.40,2.42,.075,.162,cream);
    b.box(d,.90,z+1.47,1.97,.022,.012,0xb88f67);
    b.box(d,2.927,z+1.56,1.91,.09,.1,0xfee0b2,.72);
  }
  const left=base-.93,right=base+w+.93,a=z+2.04,k=z-8.5,y=3.38,top=5.65;
  const e=[left,y,a],f=[right,y,a],g=[right,y,k],h=[left,y,k],i=[left+3.3,top,z-3],j=[right-3.3,top,z-3];
  roof.quad(e,f,j,i,0xfdf5e8,.94,[0,0,w*.37,2]);
  roof.quad(g,h,i,j,0xffce9b,1,[0,0,w*.37,2]);
  roof.quad(h,e,i,i,0xda7953,1.13,[0,0,3,1]);
  roof.quad(f,g,j,j,0xcb714e,.88,[0,0,3,1]);
  b.box(x,y,a,w+2,.105,.19,0x3d2925,.75);
  b.box(x,y+.072,a+.016,w+2,.061,.19,tile,1.11);
  b.beam(i,j,.101,.101,tile,7);
  for(const [a,b0] of [[i,e],[j,f],[i,h],[j,g]])b.beam(a,b0,.081,.075,tile,6);
}
function roofMap(){
  const rng=L.random(8964);
  const tex=L.canvasTexture(384,384,(ctx,w,h)=>{
    ctx.fillStyle='#7c3825';ctx.fillRect(0,0,w,h);
    for(let j=0;j<10;j++){
      for(let i=0;i<16;i++){
        const x=i*24,y=j*38.4;
        const g=ctx.createLinearGradient(x,y,x+24,y);
        const t=.73+.26*rng();
        for(const [a,k] of [[0,.63],[.2,.82],[.4,.99],[.6,1.24],[.71,1.21],[.96,.62],[1,.65]])
          g.addColorStop(a,'rgb('+round(183*t*k)+','+round(75*t*k)+','+round(46*t*k)+')');
        ctx.fillStyle=g;ctx.fillRect(x,y,24,37.6);
        ctx.fillStyle='#43190980';ctx.fillRect(x,y+34.2,24,4.2);
      }
    }
  });tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
}
function apartments(b,rng) {
  for(let i=-8;i<=7;i++){
    const x=i*7.85+2.5*rng(),z=-67-rng()*17;
    const h=1+Math.floor(rng()*4),w=6+rng()*4;
    const c=[0xdfdbbc,0xf6dec1,0xc1b79c,0xcbc1aa,0xe9be91][Math.floor(rng()*5)];
    const H=h*2.74;
    b.box(x,H*.5,z,w,H,7,c,1.21);
    b.box(x+.6,H+.68,z-1.6,2.9,1.49,3.5,c);
    b.box(x,H+.14,z,w+.21,.24,7.2,0xf4ece0);
    if(rng()<.80){
      b.beam([x-1.69,H,z],[x-1.69,H+1.22,z],.75,.72,0x383337,8,1,true);
      b.beam([x-1.69,H+1.22,z],[x-1.69,H+1.43,z],.72,.41,0x362d31,8,1,true);
    }
    for(let j=1;j<h;j++){
      const y=j*2.74+1.39;
      for(let k=0;k<3;k++)b.quad([x+w*(k*.29-.38),y-.64,z+3.53],[x+w*(k*.29-.20),y-.64,z+3.53],
        [x+w*(k*.29-.20),y+.65,z+3.53],[x+w*(k*.29-.38),y+.65,z+3.53],rng()>.4?0x4f5a60:0x928272,.65);
      b.box(x-w*.28,y-.83,z+3.92,w*.35,.25,1.02,0xe6e2d0);
      b.box(x-w*.28,y-.34,z+4.38,w*.35,.60,.10,c,1.52);
      b.box(x+w*.26,y+.73,z+3.57,w*.37,.15,.28,c);
    }
  }
}
function wire(batch,a,b,sag,r,c,count=20,onSegment){
  let p=a;
  for(let i=1;i<=count;i++){
    const t=i/count;
    const q=[mix(a[0],b[0],t),mix(a[1],b[1],t)-sag*4*t*(1-t),mix(a[2],b[2],t)];
    batch.beam(p,q,r,r,c,3);
    if(onSegment)onSegment(p,q,i);
    p=q;
  }
}
const flagColors=[0xf2b91e,0xf4522c,0x239c75,0x2086db,0xfff9e7,0xe74658];
function flags(scene,b,rng) {
  const cloth=new Batch();
  function flag(x,z,y,i,sz=1){
    const c=flagColors[i%flagColors.length],w=.82*sz,h=.61*sz;
    const start=cloth.pos.length/3;
    b.beam([x,0,z],[x,y+.12,z],.031,.022,0xc59461,6);
    b.beam([x,y+.11,z],[x,y+.2,z],.043,.024,0xc29031,5);
    for(let j=0;j<=5;j++)for(let k=0;k<=10;k++){
      const u=k/10,v=j/5,ww=.084*sin(8*u+v+i);
      const idx=cloth.add([x+u*w,y-.16*u-v*h+u*.046*sin(7*u+i+v),z+u*w*.21+ww],
        c,1+ww*2.4-.19*v);
      if(j&&k)cloth.index.push(idx-12,idx-11,idx-1,idx-11,idx,idx-1);
    }
  }
  for(let k=0;k<8;k++)flag(-11.75+k*3.14,-11.8,2.89+rng()*.31,[3,1,0,2,5,3,1,0][k]);
  for(const s of [-1,1])for(let j=0;j<5;j++)flag(s*10.73,-8+j*4.18,3.04+rng()*.2,j+(s<0?3:0),.91);
  for(let k=0;k<6;k++)flag(-10.4+k*3.7,11.88,2.99+.17*sin(k),k+3);
  for(const s of [-1,1]){
    let a=[-17.5*s,6.85,-8.6],m=[-9.4*s,6,-18.4],d=[0,6.53,-18];
    const triangle=(p,q,k)=>{
      const left=p.map((v,i)=>mix(v,q[i],.09)),right=p.map((v,i)=>mix(v,q[i],.89));
      const middle=left.map((v,i)=>(v+right[i])*.5);middle[1]-=.44+rng()*.21;middle[0]+=.076;
      cloth.tri(left,right,middle,flagColors[(k+Math.floor(rng()*4))%6],.92);
    };
    wire(b,a,m,.99,.012,0x432f20,19,triangle);
    wire(b,m,d,1.19,.012,0x432f20,17,triangle);
    for(const t of [a,m,d])b.beam([t[0],0,t[2]],t,.052,.033,0xd9c9a7,6);
  }
  const flutter=cloth.bake(scene);
  const pos=flutter.geometry.getAttribute('position'),rest=pos.array.slice();
  flutter.frustumCulled=false;
  let prev=-1;
  return time=>{
    if(time>=prev&&time-prev<1/30)return;prev=time;
    for(let i=0;i<rest.length;i+=3){
      const x=rest[i],y=rest[i+1],z=rest[i+2];
      const u=y>4?Math.max(0,1-(y%1))*.31:(i/3%11)/10;
      const v=sin(x*7+z*1.2-y+time*4.4);
      pos.array[i+2]=z+u*.123*v;
      pos.array[i+1]=y+u*.043*sin(x*8.1+time*5.7+z);
    }
    pos.needsUpdate=true;
  };
}
function boards(scene,b){
  const tex=L.canvasTexture(2048,256,(c,w,h)=>{
    const labels=['BENGALURU','ಲಗೋರಿ','PUNE','SEVEN STONES'];
    for(let j=0;j<4;j++){
      const x=j*512;
      c.fillStyle=['#17468d','#f0c155','#ae3b22','#132e42'][j];c.fillRect(x,0,512,256);
      c.fillStyle='#ffffff18';
      for(let k=0;k<16;k++){
        c.beginPath();c.moveTo(x+k*30,0);c.lineTo(x+k*30+26,0);c.lineTo(x+k*30+4,256);c.lineTo(x+k*30-10,256);c.fill();
      }
      c.fillStyle=j===1?'#532d22':'#fff8d9';c.textAlign='center';
      c.font=j===1?'bold 128px "Kannada Sangam MN",sans-serif':'italic 800 88px Game, sans-serif';
      c.fillText(labels[j],x+250,j===1?187:160,426);
      c.strokeStyle='#fff3c9ef';c.lineWidth=4;c.strokeRect(x+9,12,494,232);
    }
  });
  const boards=new Batch();
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const z=-7.63+i*3.06,x=side*10.18,j=[1,3,0,2,1,3][i];
    const uv=side<0?[j*.25+.247,.004,j*.25+.002,.996]:[j*.25+.002,.004,j*.25+.247,.996];
    boards.quad([x,.04,z-1.48],[x,.04,z+1.48],[x+side*.18,.67,z+1.48],[x+side*.18,.67,z-1.48],0xffffff,[.68,.71,.98,.96],uv);
    for(const dx of [-1.46,1.46])b.beam([x,.012,z+dx],[x+side*.18,.7,z+dx],.04,.027,0xc8bda8,4);
  }
  for(let i=0;i<3;i++){
    const x=5.9+i*3.15,j=[1,3,1][i];
    boards.quad([x-1.54,.03,-10.86],[x+1.54,.03,-10.86],[x+1.54,.67,-11.05],[x-1.54,.67,-11.05],0xffffff,[.69,.61,1,1],[j*.25+.002,.004,j*.25+.247,.996]);
  }
  for(let i=0;i<5;i++){
    const x=-5.88+i*3.07,j=[0,3,1,3,2][i];
    boards.quad([x+1.51,.03,10.84],[x-1.51,.03,10.84],[x-1.51,.63,11.04],[x+1.51,.63,11.04],
      0xffffff,[.72,.68,.98,.96],[j*.25+.002,.004,j*.25+.247,.996]);
  }
  boards.bake(scene,{map:tex});
}
L.environment=(scene,view)=>{
  const rng=L.random(7384),b=new Batch(),roofs=new Batch();
  apartments(b,rng);
  // A low verandah at one end, the gap behind the wicket opens onto the skyline.
  school(b,roofs,14.75,-27.85,8);school(b,roofs,-27.5,-28.4,7);
  const atlas=roofMap();
  roofs.bake(scene,{map:atlas});
  const gym=new Batch(),gymTiles=new Batch();
  school(gym,gymTiles,2.6,-24.1,9);
  gym.bake(scene).geometry.rotateY(PI);
  gymTiles.bake(scene,{map:atlas}).geometry.rotateY(PI);
  for(const s of [-1,1]){
    b.box(0,.71,16.2*s,38.2,1.42,.31,0xe0bf8c,1.06);
    b.box(0,1.46,16.2*s,38.2,.085,.44,0x99472b,1.1);
    b.box(s*15.7,.71,0,.26,1.42,32,0xe1c38f);
    b.box(s*15.7,1.46,0,.41,.085,32.4,0x9e4529);
    for(let k=-8;k<=8;k++)
      b.box(k*2.19,.79,16.10*s,.24,1.58,.38,0xe4bd87);
    for(let k=-7;k<=7;k++)
      b.box(s*15.64,.78,k*2.2,.40,1.56,.22,0xe4bd87);
  }
  // Utility poles with sagging spans beyond the wall.
  for(let k=-3;k<=2;k++){
    const x=k*13.8-9.6;
    b.beam([x,0,-30],[x,7.15,-30],.108,.068,0x655546,7);
    b.box(x,6.81,-30,.11,.11,1.8,0x443e37);
    for(const z of [-30.8,-30,-29.2]){
      b.beam([x,6.79,z],[x,7.01,z],.052,.036,0x352f29,5);
      wire(b,[x,7,z],[x+13.8,7,z],.67,.014,0x282622,11);
    }
  }
  const animate=flags(scene,b,rng);
  boards(scene,b);b.bake(scene);
  return animate;
};
})(LG,THREE);
