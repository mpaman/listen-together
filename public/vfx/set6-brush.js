import * as T from 'three';
import { TINT } from './arts-base.js';


export const tau = 2*Math.PI;
export const clamp = x=>Math.max(0,Math.min(1,x));
export const ramp = (t,start,span)=>clamp((t-start)/span);
export const ease = k=>k*k*(3-2*k);
export const out = k=>1-(1-k)**3;
export const env = (t,start,end,rise=.09,fall=.35)=>ramp(t,start,rise)*ramp(end-t,0,fall);
export const rand = i=>Math.abs(Math.sin(33.31*i+7.5)*8387.31)%1;
export const add = ([x,y,z],dx,dy=0,dz=0)=>[x+dx,y+dy,z+dz];
export const mix = (a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
export const polar = (p,r,a,h=0)=>add(p,r*Math.cos(a),h,r*Math.sin(a));
export const white=[2,1.87,1.83], ink=[.013,.006,.026], slate=[.29,.33,.39];
const palette={...TINT,slate:{c1:slate,c2:[1.16,1.22,1.31],lit:[.7,.75,.83]}};
const up=new T.Vector3(0,1,0);
const direction=new T.Vector3();
const pose=new T.Object3D();

// รวมชิ้นรูปทรงเดียวกันให้วาดครั้งเดียว เก็บบัฟเฟอร์เดิมแม้ย้อนเวลา
function pool(root,geometry,count,shade) {
  const tint=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('pigment',tint);
  const mat=new T.ShaderMaterial({
    transparent:true, side:T.DoubleSide, forceSinglePass:true,
    vertexShader:`attribute vec4 pigment;varying vec4 vPaint;
      void main(){vec3 n=normalize(mat3(instanceMatrix)*normal);
      float k=mix(1.,.62+.48*dot(n,normalize(vec3(.4,.87,.36))),${shade});
      vPaint=vec4(pigment.rgb*k,pigment.a);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 vPaint;void main(){gl_FragColor=vPaint;
      #include <colorspace_fragment>
    }`
  });
  const batch=new T.InstancedMesh(geometry,mat,count);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;
  batch.count=0;
  batch.renderOrder=6;
  root.add(batch);
  return {
    reset(){batch.count=0;},
    push(rgb,alpha){
      if(batch.count>=count) throw Error('จำนวนชิ้นเกินที่จองไว้');
      pose.updateMatrix();
      batch.setMatrixAt(batch.count,pose.matrix);
      tint.setXYZW(batch.count++,...rgb,clamp(alpha));
    },
    flush(){
      for(const a of [batch.instanceMatrix,tint]){
        a.clearUpdateRanges();
        if(batch.count) a.addUpdateRange(0,batch.count*a.itemSize);
        a.needsUpdate=true;
      }
      return batch.count;
    },
    dispose(){batch.dispose();geometry.dispose();mat.dispose();}
  };
}
export function brush(scene,planes=()=>[]){
  const root=new T.Group();
  scene.add(root);
  const batches={
    line:pool(root,new T.CylinderGeometry(1,1,1,5),2304,'0.0'),
    spike:pool(root,new T.ConeGeometry(1,1,6),1250,'0.24'),
    gem:pool(root,new T.OctahedronGeometry(1),650,'0.55'),
    body:pool(root,new T.IcosahedronGeometry(1,1),140,'0.72'),
    stone:pool(root,new T.BoxGeometry(),48,'0.95'),
  };
  const surfaces=planes(root);
  const B={root,
    begin(t,tint,light=false){
      B.budget=Infinity;
      const p=palette[tint];
      Object.assign(B,{t,c:p.c1,h:p.c2,lit:p.lit,light});
      for(const b of Object.values(batches)) b.reset();
      for(const m of surfaces) m.visible=false;
    },
    sheet(i,p,size,yaw,alpha){
      if(alpha<=.002) return;
      const m=surfaces[i],u=m.material.uniforms;
      m.visible=true;m.position.set(...p);m.scale.set(...size);m.rotation.y=yaw;
      u.uT.value=B.t;u.uA.value=alpha;u.uC1.value.set(...B.c);u.uC2.value.set(...B.h);
    },
    flush(){return Object.values(batches).reduce((n,b)=>n+b.flush(),0);},
    dispose(){scene.remove(root);for(const b of Object.values(batches)) b.dispose();
      for(const m of surfaces){m.material.dispose();m.geometry.dispose();}},
    solid(p,size,color,alpha=1,rotation=[0,0,0],kind='gem'){
      if(alpha<.004||size.some(v=>v<=0))return;
      pose.position.set(...p);pose.scale.set(...size);pose.rotation.set(...rotation);
      batches[kind].push(color,alpha);
    },
    line(a,b,w,color,alpha=1,point=false){
      if(alpha<.004||w<=0)return;
      direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const len=direction.length();
      if(len<.0001)return;
      pose.position.set((b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2);
      pose.scale.set(w,len,w);pose.quaternion.setFromUnitVectors(up,direction.normalize());
      batches[point?'spike':'line'].push(color,alpha);
    },
    arc(fn,w,color,alpha=1,n=32,taper=false){
      if(alpha<=.002)return;
      let prev=fn(0);
      for(let i=1;i<=n;i++){
        const v=fn(i/n);
        B.line(prev,v,w*(taper?Math.sin(Math.PI*(i-.5)/n):1),color,alpha);
        prev=v;
      }
    },
    ring(p,r,w,color,alpha=1,phase=0,span=tau){
      B.arc(k=>polar(p,r,phase+k*span),w,color,alpha,Math.max(10,Math.ceil(11*span)),span<6.2);
    },
    star(p,r,alpha=1,n=4,angle=0){
      if(alpha<=0)return;
      for(let i=0;i<n;i++){
        const a=angle+tau*i/n,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        B.line(p,add(p,dx,dy,dx*.24),r*.12,B.c,alpha,true);
        B.line(add(p,0,0,r*.065),add(p,dx*.89,dy*.89,dx*.24),r*.064,white,alpha,true);
      }
      B.solid(p,[r*.13,r*.13,r*.13],white,alpha);
    },
    burst(p,age,r,opts={}){
      const {count=60,life=.76,dir=0,stone=false,gravity=1.6}=opts;
      if(age<0||age>life)return;
      const amount=Math.min(B.budget,B.light?Math.ceil(count/2):count);
      B.budget-=amount;
      for(let i=0;i<amount;i++){
        const k=age/(life*(.53+.47*rand(i+18)));
        if(k>=1)continue;
        const a=rand(i+7)*tau,d=r*(.25+.75*rand(i));
        const path=u=>polar(add(p,dir*u*d),d*u,a,d*(u*(.22+rand(i+9)*1.6)-gravity*u*u));
        const q=path(k);
        if(q[1]<0)continue;
        const sz=(1-k)*(.011+.035*rand(i+4));
        if(stone&&!B.light)B.solid(q,[sz*3,sz*2,sz*4],slate,1-k,[k,i,a]);
        else B.line(q,path(Math.max(0,k-.096)),sz,i%3?B.c:B.h,1-k*k,true);
      }
    }
  };
  return B;
}
