(function(L,T){
'use strict';
const {PI,TAU,random,clamp,dist}=L;
const {sin,cos,abs,min,max,hypot}=Math;
function surface(w,h){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;return el.getContext('2d');
}
function texture(el,repeat=false){
  const tex=new T.CanvasTexture(el.canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  if(repeat)tex.wrapS=T.RepeatWrapping;
  return tex;
}
L.makeBall=function(){
  const rng=random(245);
  const w=768,h=384,c=surface(w,h);
  const data=c.createImageData(w,h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h;
    const q=(v-.5)*PI-1.03*cos(2*TAU*u+.7);
    const f=abs(q)/(.86+abs(sin(2*TAU*u+.7))*.91);
    const fuzz=(rng()+rng()+rng()-1.5)*23;
    const wear=.25*sin(u*6*PI+v*41)+.25*sin(u*24*PI-v*62)+.23*cos(v*61)+.10*sin(18*TAU*u+v*158);
    const colour=f<.042?[247,246,218]:f<.061?[141,147,41]:[206+wear*21,237+wear*9,19+wear*14];
    for(let k=0;k<3;k++)data.data[4*(i+j*w)+k]=colour[k]+fuzz;
    data.data[4*(i+j*w)+3]=255;
  }
  c.putImageData(data,0,0);
  c.globalAlpha=.32;c.lineWidth=1;
  for(let k=0;k<12700;k++){
    const x=rng()*w,y=rng()*h;
    c.strokeStyle=rng()<.5?'#ffff9d':'#8da809';
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rng()*6-3,y+rng()*4-2);c.stroke();
  }
  const map=texture(c,true);
  const mat=new T.MeshPhongMaterial({map,specular:0x171408,shininess:17,bumpMap:map,bumpScale:.003,emissive:0x262a01});
  const m=new T.Mesh(new T.SphereGeometry(L.R,42,30),mat);
  m.castShadow=m.receiveShadow=true;
  return m;
};
const dyes=[[169,47,29],[245,183,62],[35,97,133],[247,119,42],[19,132,128],[208,50,29],[255,214,105]];
L.makeStone=function(s){
  const rng=random(665+s.i*93),w=512,h=128,c=surface(w,h);
  const pix=c.createImageData(w,h),paint=dyes[s.i];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const grain=rng()+rng()+rng()-1.5,u=i*TAU/w;
    const v=j/h;
    const stratum=sin(22*v+2*cos(u)+.6*sin(u*9)+.1*sin(u*31));
    const dirt=sin(v*103+cos(7*u))+sin(u*19+4*v)+sin(8*v+u*6);
    const wear=grain+.28*dirt+.05*stratum;
    const worn=wear>1.57||abs(v-.5)>.454+grain*.067;
    const color=worn?[180,147,109]:paint;
    const energy=grain*32+stratum*5+3*dirt+((j<8)?8:0);
    for(let k=0;k<3;k++)pix.data[4*(i+j*w)+k]=color[k]+energy;
    pix.data[4*(i+j*w)+3]=255;
  }
  c.putImageData(pix,0,0);
  const mat=new T.MeshPhongMaterial({map:texture(c,true),vertexColors:true,specular:0x100f0c,shininess:4});
  const pos=[],uv=[],idx=[],C=[];
  const n=44;
  const rows=[[.005,-.5,.54],[.82,-.49,.53],[.942,-.47,.60],[.993,-.37,.75],[1,.3,.99],[.978,.43,1.04],[.907,.50,1.08],[.52,.51,1],[.001,.51,1]];
  const crags=Array.from({length:n},()=>rng()-.5);
  for(let k=0;k<rows.length;k++){
    const [frac,level,tint]=rows[k];
    for(let i=0;i<=n;i++){
      const a=TAU*i/n,ar=a+s.i*4.2,rough=crags[i%n];
      const f=s.r*frac*(1+.022*sin(ar*4)+.012*sin(a*5)+.015*cos(ar*8)+.022*rough);
      const y=s.h*(level+(.028*sin(ar*4)+.009*cos(a*12)+.046*rough)*frac);
      pos.push(sin(a)*f,y,cos(a)*f);
      const v=k<3?.04:(k===3?.21:k===4?.82:k===5?.98:1.0-frac*.59);
      uv.push(i/n,v);const sh=tint*(.976+.04*rng());C.push(sh,sh,sh);
      if(i&&k){const l=k*(n+1)+i;idx.push(l-n-2,l-n-1,l-1,l-n-1,l,l-1)}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;return m;
};
})(LG,THREE);
