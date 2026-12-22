// Merge static architecture, vegetation and spectator meshes into a handful of draws.
(function(L,T){
'use strict';
const {sin,cos,PI,abs}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const vec=v=>Array.isArray(v)?V(...v):v;
const colors=new Map();
function color(n){
  if(n?.isColor)return n;
  if(Array.isArray(n))return new T.Color(n[0],n[1],n[2]);
  if(!colors.has(n))colors.set(n,new T.Color(n));
  return colors.get(n);
}
const sun=V(-16.8,12,-9.5).normalize(),fill=V(6.8,4.1,2.1).normalize();
function shade(n){
  return (.36+.096*n.y+Math.max(0,sun.dot(n))*.86+Math.max(0,fill.dot(n))*.33);
}
class Batch {
  constructor(){this.pos=[];this.colors=[];this.uv=[];this.index=[]}
  add(p,c,s=1,u=0,v=0){
    const base=color(c);
    if(Array.isArray(p))this.pos.push(...p);else this.pos.push(p.x,p.y,p.z);
    this.colors.push(base.r*s,base.g*s,base.b*s);this.uv.push(u,v);
    return this.pos.length/3-1;
  }
  quad(a,b,c,d,tint,light=1,uv=[0,0,1,1]){
    const [x,y,u,v]=uv;
    const s=Array.isArray(light)?light:[light,light,light,light];
    const i=this.add(a,tint,s[0],x,y);
    this.add(b,tint,s[1],u,y);this.add(c,tint,s[2],u,v);this.add(d,tint,s[3],x,v);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  tri(a,b,c,tint,s=1){
    const i=this.add(a,tint,s);this.add(b,tint,s);this.add(c,tint,s);
    this.index.push(i,i+1,i+2);
  }
  box(x,y,z,w,h,d,c,s=1){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    const a=[l,b,f],e=[r,b,f],u=[r,t,f],v=[l,t,f],p=[l,b,k],q=[r,b,k],j=[r,t,k],o=[l,t,k];
    this.quad(a,e,u,v,c,[.45*s,.45*s,.53*s,.53*s]);
    this.quad(q,p,o,j,c,.82*s);
    this.quad(e,q,j,u,c,.66*s);
    this.quad(p,a,v,o,c,1.02*s);
    this.quad(v,u,j,o,c,1.14*s);
    this.quad(a,p,q,e,c,.32*s);
  }
  beam(from,to,r1,r2,tint,n=6,light=1,cap=false,start=0,end=1){
    const a=vec(from),b=vec(to);
    const axis=b.clone().sub(a).normalize();
    const u=V().crossVectors(axis,abs(axis.y)>.92?V(1):V(0,1)).normalize();
    const v=V().crossVectors(axis,u).normalize();
    const idx=this.pos.length/3;
    for(let i=0;i<=n;i++){
      const phi=2*PI*i/n;
      const dir=u.clone().multiplyScalar(cos(phi)).addScaledVector(v,sin(phi));
      const s=light*shade(dir);
      this.add(a.clone().addScaledVector(dir,r1),tint,.84*s,i/n,start);
      this.add(b.clone().addScaledVector(dir,r2),tint,s,i/n,end);
      if(i<n){
        const k=idx+i*2;
        this.index.push(k,k+2,k+1,k+2,k+3,k+1);
      }
    }
    if(cap)for(let i=1;i<n-1;i++){
      this.index.push(idx+1,idx+i*2+1,idx+i*2+3,idx,idx+i*2+2,idx+i*2);
    }
  }
  bake(scene,params={}){
    if(!this.pos.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    if(params.map)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.index);geo.computeBoundingSphere();
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...params});
    const mesh=new T.Mesh(geo,mat);
    mesh.matrixAutoUpdate=false;scene.add(mesh);return mesh;
  }
}
L.Batch=Batch;L.shade=shade;
})(LG,THREE);
