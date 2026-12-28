import * as THREE from 'three';

// ใช้พิกัดเมตรก่อนย่อขยายแต่ละชิ้น รอยต่อและคราบน้ำจึงมีขนาดคงที่ทั้งสะพานและกรุผนัง
const VERTEX = `
  vec3 spanM = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 pos = position * spanM;
  vec3 side = abs(normal);
  vec2 face = mix(pos.xy,pos.zy,side.x);
  vec2 extent = mix(spanM.xy,spanM.zy,side.x);
  if (side.y>.5) {
    face = pos.xz;
    extent = spanM.xz;
  }
  vFace = vec4(face+.5*extent,extent);
  vUp = side.y;
  vAt = (instanceMatrix*vec4(position,1.)).xyz;
`;

const SURFACE = `
  vec2 p = vFace.xy;
  vec2 e = min(p,vFace.zw-p);
  vec2 aa = max(fwidth(p)*.48,vec2(.0005));
  float spread = max(aa.x,aa.y);
  vec3 src = diffuseColor.rgb;
  vec3 tex = texture2D(tNoise,vec2(vAt.x+vAt.z,vAt.y)*vec2(.115,.017)).rgb;
  float micro = texture2D(tNoise,p*.67).a;
  float weather = .86+.19*tex.g+.15*(micro-.5);
  float broad = smoothstep(.55,1.9,min(vFace.z,vFace.w));
  // แผงโลหะใช้รอยพับรับไฮไลต์ตามขอบ ส่วนปูนรางรถมีคราบฝนไหลจากขอบบน
  vec2 spans = uRail>.5 ? vec2(5.6,2.8) : vec2(2.15,1.30);
  vec2 tile = (fract(p/spans+.5)-.5)*spans;
  vec2 cut = 1.-smoothstep(.009-aa,.014+aa,abs(tile));
  float joint = max(cut.x,cut.y)*(1.-smoothstep(.035,.25,spread));
  float rim = 1.-smoothstep(.012-spread,.024+spread,min(e.x,e.y));
  float contact = smoothstep(.0,.18,min(e.x,e.y));
  float rain = smoothstep(.32,.63,tex.r)*exp(-max(vFace.w-p.y,0.)*.69);
  float bevel = (1.-smoothstep(.002,.033,abs(tile.y-.026)))*(1.-smoothstep(.02,.08,spread));
  float variation = fract(dot(floor(p/spans),vec2(.367,.745)));
  float value = weather*(1.-.31*rain);
  value *= 1.+broad*(.08*(variation-.5)-.50*joint+.19*bevel-.28*(1.-contact));
  value *= 1.-.24*rim*(1.-smoothstep(.015,.19,spread))*broad;
  if (uRail>.5) {
    float along = abs(vAt.z-uTrack);
    float runoff = .9+.18*tex.b-.25*rain;
    value *= runoff;
    if (vAt.y>uLevel+5. && vUp>.5) {
      float rib = abs(fract(vAt.x*2.)-.5);
      value *= .84+.21*smoothstep(.0,.14,rib);
    }
    if (vAt.y<uLevel+.18 && vUp>.5) value *= .56+.23*smoothstep(3.8,4.5,along);
  } else {
    float height = smoothstep(-94.,-10.,vAt.y);
    value *= .59+.41*height;
    if (vUp>.5) value *= .92+.21*tex.r;
  }
  diffuseColor.rgb = src*max(.13,value);
`;

export function structuralMaterial(landscape,rail) {
  const material = new THREE.MeshStandardMaterial({roughness:rail ? .77 : .48, metalness:rail ? .04 : .18});
  material.userData.env = rail ? .22 : .46;
  landscape.shine(material);
  const varyings = 'varying vec4 vFace; varying vec3 vAt; varying float vUp;\n';
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms,{
      tNoise:landscape.shared.tNoise,
      uRail:{value:rail ? 1 : 0}, uLevel:{value:rail?.y ?? 0}, uTrack:{value:rail?.z ?? 0},
    });
    s.vertexShader = varyings+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'+VERTEX);
    s.fragmentShader = varyings+'uniform sampler2D tNoise; uniform float uRail, uTrack, uLevel;\n'+
      s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+SURFACE);
  };
  return material;
}

// อาคารไกลกว่าระยะเดินรถใช้แถบเงาหลายระดับ ลดรอยตัดของถนนกับท้องฟ้าโดยไม่เพิ่มตึกทีละหลัง
export function distantCity(root,night) {
  const m = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.BackSide});
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.vertexShader = 'varying vec2 vBlock;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBlock=uv*vec2(167.,124.);');
    s.fragmentShader = `varying vec2 vBlock;
      uniform float uNight;
      float cityHash(vec2 p) {
        vec3 r = fract(p.xyx*vec3(.1071,.1234,.1357));
        r += dot(r,r.zxy+31.71);
        return fract((r.x+r.y)*r.z);
      }
    `+s.fragmentShader.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float id = cityHash(vec2(floor(vBlock.x),1.));
        float y = vBlock.y;
        float roof = 74.+id*37.-step(.32,abs(fract(vBlock.x)-.5))*4.;
        float profile = smoothstep(0.,24.,y)*(1.-smoothstep(roof-.7,roof+.7,y));
        vec2 q = vBlock*vec2(9.,.3);
        vec2 edges = abs(fract(q)-.5);
        float light = cityHash(floor(q));
        float win = smoothstep(.61,.81,light)*(1.-smoothstep(.18,.49,max(edges.x,edges.y)));
        float clear = smoothstep(140.,490.,fogFar);
        vec3 city = fogColor*(.77+id*.17);
        city += mix(vec3(.05),vec3(.51,.34,.23),uNight)*win;
        gl_FragColor = vec4(city,profile*clear*.88);
      #endif
    `);
  };
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(493,493,124,100,1,true),m);
  root.add(ring);
}
