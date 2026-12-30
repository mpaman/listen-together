import * as T from 'three';
import { HEAD } from '/vfx/art-shaders.js';
import { tau,brush as make } from '/vfx/set6-brush.js';
export * from '/vfx/set6-brush.js';
const sheets={
  gate:`vec2 q=(vUv-.5)*2.;float d=length(q);
    float a=atan(q.y,q.x);float rim=d+.045*sin(13.*a+uT)+.028*sin(22.*a+uT*4.);
    if(rim>1.)discard;
    vec2 uv=q*(1.25-d*.63)+vec2(.04*sin(q.y*14.+uT*3.),uT*.055);
    float grid=mod(floor(uv.x*8.)+floor(uv.y*11.),2.);
    float shard=ln(cr(uv*4.+uT*.05),.08)*smoothstep(.37,.92,d);
    vec3 c=vec3(.034,.012,.12)+uC1*(grid*.11+shard*.42+ln(rim-.81,.17)*.75);
    c+=uC2*ln(rim-.88,.055); gl_FragColor=vec4(c,uA);`,
  lava:`vec3 n=normalize(vN);float edge=1.-abs(dot(n,normalize(vEye)));
    float f=fbm(vec2(vUv.x*18.,vUv.y*4.-uT*2.));
    float v=ln(edge-.82,.13)+ln(f-.54,.06)*.25;
    vec3 c=vec3(.58,.035,.002)+uC1*(.32+v)+uC2*ln(edge-.88,.055);
    gl_FragColor=vec4(c,uA*min(1.,.12+edge*.49+v));`,
  heat:`vec2 q=(vUv-.5)*2.;float f=fbm(vec2(q.x*8.,q.y*3.-uT*2.));
    float a=ln(abs(q.x)+.29*f-.64,.13)*ln(q.y,.97);
    gl_FragColor=vec4(uC1,a*uA*.42);`
};

function plane(root,kind){
  const geo=kind==='lava'?new T.SphereGeometry(1,48,22,0,tau,0,Math.PI/2):new T.PlaneGeometry(2,2);
  const uniforms={uT:{value:0},uA:{value:0},uC1:{value:new T.Vector3()},uC2:{value:new T.Vector3()}};
  const vars='varying vec3 vN,vEye;';
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:vars+`varying vec2 vUv;void main(){vN=normalMatrix*normal;vUv=uv;
      vec4 p=modelViewMatrix*vec4(position,1.);vEye=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:HEAD+vars+'void main(){'+sheets[kind]+'\n#include <colorspace_fragment>\n}'});
  const m=new T.Mesh(geo,material);
  m.renderOrder=kind==='gate'?4:9;
  root.add(m);
  return m;
}

export const brush=scene=>make(scene,root=>[plane(root,'gate'),plane(root,'gate'),plane(root,'lava'),plane(root,'heat')]);
