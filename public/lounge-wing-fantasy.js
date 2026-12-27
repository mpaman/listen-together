import * as T from 'three';
import { buildWing } from './lounge-wing-feather.js';

// แผ่นผลึกแบ่งหน้าสามเหลี่ยมรอบสันนูน ผูกกับจุดพับของปีกทั้งแผงเพื่อให้เส้นทองตามขอบเสมอ
function crystal(w, role, corners, depth) {
  const coords = [], colors = [];
  const center = new T.Vector3();
  for (const p of corners) center.add(new T.Vector3(...p));
  center.divideScalar(corners.length);
  center.z += depth;
  corners.forEach((p, i) => {
    coords.push(...center.toArray(), ...p, ...corners[(i + 1) % corners.length]);
    const k = i % 2 ? .93 : .68;
    colors.push(1, 1, 1, k, k, k, .46, .52, .80);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(coords.length / 3 * 2), 2));
  g.computeVertexNormals();
  w.raw(role, g);
}

const point = ([x,y], h = 0) => [x, y, h - .066*x*x];
const fraction = (p,q,k) => p.map((v,i) => v+(q[i]-v)*k);
function stainedGlass(w, outline, base, glow) {
  const origin = point(base);
  const edge = outline.map(p => point(p));
  w.rib('trim', [origin, ...edge, origin], .021);
  for (let i = 1; i < edge.length; i++) {
    const a = edge[i-1], b = edge[i], mid = fraction(a,b,.5);
    const inner = fraction(origin,mid,.36), tip = fraction(origin,mid,.94);
    crystal(w, i%2 ? 'cloth' : 'shell', [origin,a,b], .063);
    w.rib('trim', [origin,a], .012);
    const mark = fraction(origin,mid,.70);
    const left = fraction(mark,a,.40), right = fraction(mark,b,.40);
    for (const face of [-1,1]) {
      const raise = ([x,y,z]) => [x,y,z+face*.076];
      crystal(w,'leafVein',[inner,left,tip,right].map(raise), face*.021);
      w.bead('gleam', raise(fraction(origin,mid,.86)), [.029,.029,.029]);
    }
  }
  const [x,y,z] = point(glow);
  for (const side of [-1,1]) {
    const h = z+side*.105;
    w.ring('trim',[x,y,h],.176,.014);
    w.ring('gleam',[x,y,h],.125,.011);
    w.facet('gleam',[x,y,h],[.077,.166,.048]);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      w.bead('trim',[x+.202*Math.sin(a),y+.202*Math.cos(a),h],[.026,.026,.023]);
    }
  }
}

export const lunaria = {
  colors: { cloth: 0x7142e4, shell: 0xb57eff, trim: 0xffdc8f, gleam: 0xd7faff, dark: 0x271958, leafVein: 0x63f8ff },
  feather: {}, light: {}, metal: .48, gloss: .24, spark: [.73,.83,.04], halo: .39, height: 1.28, scale: [.73,1.04], aura: 2,
  pose: { up: [.18,.03], low: [.12,.0], lowYaw: .30, lowFold: .27, fold: .63, yaw: .03 },
  upper(w) {
    stainedGlass(w, [[.32,.98],[.80,1.75],[1.46,2.14],[2.09,2.27],[2.76,2.58],[2.63,1.94],[2.79,1.60],[2.43,1.25],[2.51,.94],[2.02,.58],[1.43,.29],[.86,.12]],
      [.0,.0],[1.52,1.39]);
  },
  lower(w) {
    stainedGlass(w, [[.92,.41],[1.58,.40],[2.08,.26],[2.31,-.06],[2.11,-.41],[1.86,-.50],[1.63,-1.35],[1.26,-.79],[.80,-.68],[.53,-.33]],
      [0,0],[1.35,-.14]);
    w.facet('gleam',point([1.63,-1.34]),[.061,.151,.053]);
  },
};

// ขนชั้นนอกแยกเป็นปลายไฟยาวเหลื่อมแนวกับชั้นใน ข้อต่อประดับวงอาทิตย์ทั้งสองด้าน
function flame(w, low) {
  const bone = low ? [[0,0],[.16,.12],[.36,.18],[.66,.08]] : [[0,0],[.1,.46],[.29,.92],[.62,1.19],[1.07,1.24],[1.43,1.45]];
  const tips = low ? [[2.58,.26],[2.7,-.17],[2.30,-.29],[2.15,-.72],[1.76,-.64],[1.34,-1.19],[.99,-.86],[.54,-.7],[.24,-.28]]
    : [[2.61,2.87],[2.55,2.36],[3.15,2.09],[2.76,1.65],[3.18,1.40],[2.61,1.05],[2.87,.65],[2.18,.54],[1.98,.22],[1.27,.05],[.68,.12],[.25,.05]];
  const at = buildWing(w, { bone, tips, piping: .019, crowd: 1.04,
    long: [
      { count: low ? 16 : 28, width:.137, bend:low ? .29 : -.24, jag:.22, z:.05 },
      { count: low ? 14 : 23, width:.113, reach:.77, bend:-.17, z:-.062, role:'leafVein' },
      { count: low ? 13 : 21, width:.112, reach:.64, bend:.15, z:.088, role:'shell' },
    ],
    scales: [{count:16,from:.16,to:.43,size:.106},{count:18,from:.055,to:.265,size:.085},{count:21,from:-.04,to:.14,size:.073}],
  });
  const [x,y,z] = at(.68);
  for (const side of [-1,1]) {
    const h = z + side*.138;
    w.ring('trim',[x,y,h],.134,.019);
    w.facet('gleam',[x,y,h],[.087,.126,.072]);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const ray = r=>[x+r*Math.cos(a),y+r*Math.sin(a),h];
      w.plume('trim',ray(.138),ray(i%2?.206:.301),.024,.02);
    }
  }
}

export const phoenix = {
  colors: { cloth: 0xe52c18, shell: 0xff9924, trim: 0xffcd44, gleam: 0xffec8e, dark: 0x870926, leafVein: 0xff4315 },
  feather: { cloth:'flame', shell:'scale', leafVein:'tail' }, light:{ cloth:[.28,.75,.19], shell:[.19,.52,.21], leafVein:[.12,.65,.18] }, lift:.14,
  metal:.46, gloss:.35, spark:[.57,1.16,.08], halo:.52, height:1.4, scale:[.73,1.05], aura:0,
  pose:{up:[.24,.09],low:[.08,-.03],lowYaw:.36,lowFold:.18,fold:.68,yaw:.02},
  upper: w=>flame(w,false), lower:w=>flame(w,true),
};
