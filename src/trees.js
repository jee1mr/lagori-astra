(function(L,T){
'use strict';
const {Batch,PI,TAU,clamp,mix}=L;
const {sin,cos,sqrt,pow,abs,min,max,round}=Math;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function canopy(){
  const rng=L.random(374);
  return L.canvasTexture(1024,1024,(c,w,h)=>{
    for(let type=0;type<4;type++){
      c.save();c.translate(256+(type%2)*512,256+(type>>1)*512);
      const clusters=[];
      for(let j=0;j<94;j++){
        const a=rng()*TAU,f=sqrt(rng()),r=(175+15*cos(a*5))*f;
        const x=cos(a)*r,y=sin(a)*r;
        clusters.push({x,y,s:19+rng()*20,bright:.82+.24*rng()-.0025*y-.0018*x});
      }
      clusters.sort((a,b)=>a.bright-b.bright);
      c.lineCap='round';
      for(const {x,y,s,bright} of clusters){
        const b=bright*(.64+.3*rng());
        const hue=type===2?'94,83,44':type===3?'37,56,26':'48,55,25';
        c.fillStyle='rgba('+hue+',.84)';
        c.beginPath();c.arc(x,y,s*.76,0,TAU);c.fill();
        c.strokeStyle='rgba(56,45,25,.58)';c.lineWidth=1.2;
        c.beginPath();c.moveTo(x*.57,y*.58+41);c.lineTo(x,y);c.stroke();
        for(let k=0;k<174;k++){
          const t=rng()*TAU,r0=s*sqrt(rng())*(1+.27*cos(t*5+s));
          const dx=r0*cos(t),dy=r0*sin(t);
          let tint=max(.38,b*(.69+.57*rng())-.004*(dx+dy));
          if(k>155&&rng()<.29)tint*=1.55;
          const r=round((type===3?65:type===2?99:82)*tint);
          const g=round((type===1?104:94)*tint+6),blue=round(38*tint+3);
          c.fillStyle='rgb('+r+','+g+','+blue+')';c.beginPath();
          c.ellipse(x+dx,y+dy,1.88+2.76*rng(),1.31+1.77*rng(),t+rng(),0,TAU);
          c.fill();
        }
      }
      c.restore();
    }
  });
}
function frondMap(){
  const rng=L.random(558);
  return L.canvasTexture(512,256,c=>{
    c.strokeStyle='#7f7736';c.lineWidth=5;c.beginPath();c.moveTo(0,128);c.lineTo(510,128);c.stroke();
    for(let side of [-1,1])for(let i=0;i<95;i++){
      const k=i/95,x0=512*k,y0=128;
      const x1=x0+70*(1-k)+rng()*40,y1=y0+side*(22+82*sin(k*PI)*(.62+rng()*.53))*(.97-k*.26);
      const hue=40+round(rng()*42);
      c.fillStyle='rgb('+hue+','+(hue+16)+','+round(hue*.38)+')';
      c.beginPath();c.moveTo(x0,y0);
      c.quadraticCurveTo(x0+14,(y0+y1)*.5,x1,y1);
      c.quadraticCurveTo(x0+24,(y0+y1)*.5,x0+9,y0);c.fill();
    }
  });
}
L.trees=(scene,view)=>{
  const rng=L.random(2056);
  const trunks=new Batch(),roots=new Batch(),crowns=new Batch(),palms=new Batch(),grass=new Batch();
  function leaves(x,y,z,r,h,type,brightness,azimuth=0){
    const left=(type%2)*.5+.001,bottom=type<2?.5+.001:.001;
    const end=left+.497,top=bottom+.497;
    const a=r*(.93+rng()*.23),b=h*(.88+rng()*.3),slant=(rng()-.5)*.7;
    const t=azimuth+(rng()-.5)*.94;
    function point(i,j){
      return [x+i*a*cos(t)+j*slant,y+j*b+slant*i,z-i*a*sin(t)+j*.76];
    }
    const light=brightness;
    crowns.quad(point(-1,-1),point(1,-1),point(1,1),point(-1,1),0xfffee6,
      [light*.75,light*.36,light*1.01,light*1.37],rng()<.35?[end,bottom,left,top]:[left,bottom,end,top]);
  }
  function rainTree(x,z,size,az=0){
    const h=6*size;
    const a=v(x,0,z),b=v(x+size*(rng()-.5),h*.51,z+.57*rng()),c=v(b.x+.21,h*.78,b.z-.38);
    const w=.30*size;
    trunks.beam(a,b,w,w*.63,0xc7a47b,7,1.12,true);
    trunks.beam(b,c,w*.65,w*.43,0xd3b68b,7,1.1);
    for(let j=0;j<6;j++){
      const t=TAU*(j/6)+rng()*.37;
      const d=b.clone().add(v(2.56*size*cos(t),h*(.26+.19*rng()),2*size*sin(t)));
      const e=d.clone().add(v(1.39*size*cos(t),size*(.52+1.23*rng()),1.36*size*sin(t)));
      const root=j%3?b:c;
      trunks.beam(root,d,w*.45,w*.22,0xb49170,5);
      trunks.beam(d,e,w*.22,w*.07,0x87694f,5);
      for(let u of [-1,1]){
        const limb=d.clone().add(v(1.44*size*cos(t+u*.77),size*(.83+rng()),1.67*size*sin(t+u*.77)));
        trunks.beam(d,limb,w*.165,w*.043,0x907556,4);
        leaves(limb.x,limb.y,limb.z,1.56*size,1.42*size,(rng()*4)|0,.83+.55*rng(),az);
      }
      leaves(e.x,e.y+.31,e.z,1.65*size,1.38*size,(rng()*4)|0,1.03+.62*rng(),az);
    }
    for(let k=0;k<6;k++){
      const t=TAU*k/6;
      leaves(x+1.89*size*sin(t),h+1.6*size+size*rng(),z+size*cos(t),2.62*size,1.54*size,(rng()*4)|0,1.27+.46*rng(),az);
    }
  }
  function palm(x,z,h) {
    const sx=(rng()-.52)*.36,sz=(rng()-.5)*.26,first=v(x,0,z);
    const center=first.clone();
    for(let j=0;j<8;j++){
      const p=(j+1)/8;
      const next=v(x+sx*h*sin(p*PI/2),p*h,z+sz*h*p);
      trunks.beam(center,next,.161-.07*p,.14-.06*p,0xe4d6b6,7,1.12,false,0,1);
      center.copy(next);
    }
    const scale=.66+h*.040;
    for(let i=0;i<19;i++){
      const t=i*2.4,top=i/19;
      const reach=(2.41+rng()*.59)*scale*(1-.36*top);
      const lift=(1.17+2.47*top)*scale,fall=(3.25-top*1.68)*scale;
      const start=v(),end=v();
      function pt(u,side,target){
        const d=reach*u,w=side*.57*scale;
        return target.set(center.x+cos(t)*d+sin(t)*w,center.y+lift*u-fall*u*u-.15*side,center.z+sin(t)*d-cos(t)*w).toArray();
      }
      let prev=pt(0,-1,start),prev2=pt(0,1,end);
      for(let j=1;j<=8;j++){
        const u=j/8,f=pt(u,-1,start),g=pt(u,1,end);
        palms.quad(prev,f,g,prev2,0xeafdcd,.68+top*.84,[u-.125,.01,u,.99]);prev=f;prev2=g;
      }
    }
  }
  for(let i=0;i<31;i++){
    const x=i*3.1-45;
    leaves(x,1.5+rng()*1.3,-44-11*rng(),4.1+rng()*3,3.32+2.1*rng(),3,.71+.29*rng());
  }
  for(let i=0;i<27;i++){
    const x=i*2.84-35;
    leaves(x,1.06+rng()*1.10,-17.25-rng()*2.2,2.39,1.47,(rng()*4)|0,.7+.31*rng());
  }
  for(const side of [-1,1]){
    for(let i=0;i<7;i++)rainTree(side*(17.92+3.3*rng()),i*5.1-17,.84+rng()*.85,-side*1.15);
  }
  for(const tree of [[-13.6,-20.4,.87],[-16.45,-32,1.19],[-19,-31,1.35],[6.85,-26,.82],[14.5,-19.1,1.22],
      [-31,-34,1.4],[16,-36,1.62],[7.8,-42,1.22],[-4.85,-47,.49]])rainTree(...tree);
  for(const t of [[-3.46,-32.1,6.32],[-1.25,-33,6.86],[1.26,-35,7.67],[-8.2,-34,6.57],[-20,-36,11],
      [13.2,-31,8.42],[15.2,-42,11.6],[-10,-38,10.17],[-24,-32,8]])palm(...t);
  for(let i=0;i<1200;i++){
    const s=rng()>.5?1:-1,side=rng()>.48;
    const x=side?s*(9.82+rng()*3.96):(rng()-.5)*26;
    const z=side?(rng()-.5)*25:s*(10.41+rng()*3.43);
    const tint=[0x696734,0x89864b,0xba995a,0x908037][i%4],h=.042+.127*rng();
    for(let k=0;k<3;k++){
      const a=x+rng()*.102,b=z+rng()*.099;
      grass.tri([a-.015,0,b],[a+.015,0,b],[a+(rng()-.5)*.153,h*rng()+.021,b-.017],tint,.66+rng()*.52);
    }
  }
  for(let i=0;i<21;i++){
    const x=i*3.04-30;
    leaves(x,1.1+rng()*.44,18.41+rng(),2.96,1.32,(rng()*4)|0,.69+.27*rng());
  }
  for(const x of [-23.1,-15.6,-9.4,9.6,15.4,24])rainTree(x,20.1+6*rng(),.69+.44*rng(),.54);
  for(const x of [-22,-12,-6.1,0,6,13,23])palm(x,35+rng()*4,7+rng()*5);
  trunks.bake(scene,{map:L.texture('bark',true)});
  crowns.bake(scene,{map:canopy(),alphaTest:.43,alphaToCoverage:true});
  palms.bake(scene,{map:frondMap(),alphaTest:.32,alphaToCoverage:true});
  grass.bake(scene);
};
})(LG,THREE);
