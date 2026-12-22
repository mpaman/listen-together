import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY_COLORS } from './lounge-avatar.js';

const palettes = {
  solar: { cloth: 0x9b2041, shell: 0xad6830, trim: 0xffcd67, gleam: 0xffcc74, dark: 0x502637, leafVein: 0xd59957 },
  drake: { cloth: 0xb6562d, shell: 0x623021, trim: 0xc4754d, gleam: 0xffaf51, dark: 0x43231b, leafVein: 0xbe7649 },
  spectral: { cloth: 0x883cbd, shell: 0x67418a, trim: 0xdfcbba, gleam: 0xc475ff, dark: 0x372249, leafVein: 0xc39ac2 },
  verdant: { cloth: 0x598e32, shell: 0x21663b, trim: 0x926238, gleam: 0xc8faa0, dark: 0x4b3423, leafVein: 0x9ac94c },
  shadow: { cloth: 0x392c53, shell: 0x242b47, trim: 0x8273a5, gleam: 0xbb63ff, dark: 0x141023, leafVein: 0x62458b },
};
const cache = new Map();
let fixedHinge;
const roles = Object.keys(palettes.solar);
const vector = point => new T.Vector3(...point);

function workshop() {
  const bins = Object.fromEntries(roles.map(role => [role, []]));
  function add(role, geo, finish = 'solid') {
    // สีที่จุดยอดเก็บน้ำหนักสันและผิว ขณะย้อมสีหลักยังอ่านร่องและชั้นวัสดุได้
    const positions = geo.attributes.position;
    const colors = [];
    const uv = geo.attributes.uv;
    for (let index=0; index<positions.count; index++){
      let value = 1;
      if(finish==='blade'){
        const along = uv.getX(index);
        const edge = Math.abs(Math.cos(uv.getY(index)*Math.PI*2));
        value = .75+.37*along+.12*edge+.055*Math.cos(along*36);
      } else if(finish==='membrane'){
        const x=positions.getX(index), y=positions.getY(index);
        value=.80+.17*y+.13*Math.sin(x*14+y*8)**2+.07*Math.cos(x*56-y*23);
      }
      colors.push(value,value,value);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const meshGeo = geo.index ? geo.toNonIndexed() : geo;
    bins[role].push(meshGeo);
    if (meshGeo !== geo) geo.dispose();
  }
  function bead(role, point, radius) {
    const [x, y, z] = radius;
    const small = Math.max(x,y,z) < .045;
    add(role, new T.SphereGeometry(1, small ? 6 : 10, small ? 4 : 7).scale(x, y, z).translate(...point));
  }
  function rib(role, points, radius) {
    const nodes=points.map(vector);
    const curve=nodes.length===2 ? new T.LineCurve3(...nodes) : new T.CatmullRomCurve3(nodes);
    // ใช้หน้าตัดหยาบกับรอยสลักเล็ก เพื่อลดงานวาดเมื่อหลายคนสวมปีกในฉากเดียว
    const fine=radius<.018;
    const steps=nodes.length===2 ? 1 : (nodes.length-1)*(fine?3:4);
    add(role, new T.TubeGeometry(curve,steps,radius,fine?4:6,false));
  }
  function facet(role,point,radius) {
    add(role,new T.IcosahedronGeometry(1,0).scale(...radius).translate(...point));
  }
  function ring(role,point,radius,thickness) {
    add(role,new T.TorusGeometry(radius,thickness,radius<.07?4:6,radius<.07?16:28).translate(...point));
  }
  function plate(role, points, depth, bevel = .016, {curved=false,holes=[]} = {}) {
    const outline = new T.Shape();
    const [firstX,firstY]=points[0];
    outline.moveTo(firstX,firstY);
    if(curved){
      points.forEach(([x,y],i)=>{
        const [nextX,nextY]=points[(i+1)%points.length];
        if(i===0) outline.lineTo((x+nextX)/2,(y+nextY)/2);
        else outline.quadraticCurveTo(x,y,(x+nextX)/2,(y+nextY)/2);
      });
      outline.quadraticCurveTo(firstX,firstY,firstX,firstY);
    } else {
      points.slice(1).forEach(([x,y])=>outline.lineTo(x,y));
    }
    outline.closePath();
    for(const {x,y,width,height,tilt=0} of holes) {
      const cut=new T.Path();
      cut.absellipse(x,y,width,height,0,Math.PI*2,true,tilt);
      outline.holes.push(cut);
    }
    const geometry = new T.ExtrudeGeometry(outline, {
      depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1,
      steps: 1, curveSegments: 5,
    });
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) - .035 - .125 * position.getX(i) ** 2);
    geometry.computeVertexNormals();
    add(role,geometry,'membrane');
  }
  function plume(role, base, tip, width, ridge, bend = 0) {
    const start = vector(base), end = vector(tip);
    const span = end.clone().sub(start);
    const across = new T.Vector3(-span.y, span.x, 0).normalize();
    const vertices = [], uv = [], indices = [];
    const rows=width<.045?5:8;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const bulge = Math.max(.02, Math.sin(Math.PI * (.11 + .89 * t)) ** .88);
      const center = start.clone().lerp(end, t).addScaledVector(across, Math.sin(t * Math.PI) * bend);
      for (let edge = 0; edge < 6; edge++) {
        const theta = edge * Math.PI / 3;
        const point = center.clone().addScaledVector(across, Math.cos(theta) * bulge * width);
        point.z += Math.sin(theta) * bulge * ridge;
        vertices.push(...point.toArray());
        uv.push(t, edge / 6);
        if (row === rows) continue;
        const here = row * 6 + edge, next = row * 6 + (edge + 1) % 6;
        indices.push(here, next + 6, here + 6, here, next, next + 6);
      }
    }
    const last=rows*6;
    for(let i=1;i<5;i++) indices.push(0,i+1,i,last,last+i,last+i+1);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(role, geometry, 'blade');
  }
  function finish() {
    return Object.entries(bins).flatMap(([role, geometries]) => {
      if (!geometries.length) return [];
      // คงพิกัดรูปร่างและวัสดุแยกกัน เพื่อแชร์ geometry และย้อมสีต่อผู้เล่นโดยไม่เพิ่มจำนวน draw call
      const result = mergeGeometries(geometries);
      for (const geometry of geometries) geometry.dispose();
      return [[role, result]];
    });
  }
  return { bead, facet, ring, rib, plate, plume, finish };
}

const lerpPoint = (from, to, t) => from.map((v,i) => T.MathUtils.lerp(v,to[i],t));
const lift = (p,z) => [p[0],p[1],p[2]+z];
const reverseSurface = ([x,y], offset=.067) => [x,y,-offset-.125*x*x];

function diadem(w, x, y, z, radius, sides=10) {
  w.bead('dark',[x,y,z],[radius*1.16,radius*1.06,.054]);
  for (const side of [-1,1]) {
    const face=z+side*.052;
    w.ring('trim',[x,y,face],radius,.021);
    w.ring('shell',[x,y,face+side*.006],radius*.70,.012);
    w.facet('gleam',[x,y,face+side*.013],[radius*.48,radius*.48,.026]);
    for(let i=0;i<sides;i++){
      const a=(i+.5)*Math.PI*2/sides;
      const point=k=>[x+Math.cos(a)*radius*k,y+Math.sin(a)*radius*k,face];
      w.plume('trim',point(.98),point(i%2?1.34:1.49),radius*.10,.015,.006);
      if(i%2===0) w.bead('gleam',point(.85),[.010,.010,.009]);
    }
  }
}

function solar(w) {
  const tips=[[.57,1.20],[.78,1.15],[.99,1.04],[1.19,.90],[1.38,.70],[1.49,.47],[1.52,.21],[1.46,-.035],[1.33,-.28],[1.16,-.51],[.91,-.64]];
  tips.forEach(([x,y],i)=>{
    const start=[.13+i*.020,.26-i*.027,-.060-i*.012], tip=[x,y,-.15-i*.012];
    const width=.124-i*.003;
    w.plume('trim',start,tip,width,.047,.098);
    // ลายขนอยู่สองด้าน ปีกจึงยังมีขอบทองเมื่อมองจากด้านหลัง
    for(const face of [-1,1]) {
      const root=lift(lerpPoint(start,tip,.09),face*.025);
      const end=lift(lerpPoint(start,tip,.83),face*.011);
      w.plume('cloth',root,end,width*.71,.023,.073);
      w.rib('shell',[lift(lerpPoint(root,end,.22),face*.024),lift(lerpPoint(root,end,.56),face*.025),lift(lerpPoint(root,end,.95),face*.009)],.007);
    }
    const shoulder = [.13+i*.011,.23-i*.018,.014-i*.005];
    const covert = [x*.54,y*.62+.055,-.051-i*.010];
    w.plume(i%2===0?'shell':'cloth',shoulder,covert,width*.60,.032,.035);
    if(i<8) w.plume('trim',lift(lerpPoint(shoulder,covert,.38),.026),lift(covert,.013),width*.22,.018,.014);
  });
  w.rib('shell',[[.028,.025,.045],[.16,.21,.072],[.32,.52,.035],[.57,1.02,-.077]],.06);
  w.rib('trim',[[.052,.09,.084],[.19,.31,.116],[.34,.58,.073],[.54,.95,-.04]],.020);
  w.rib('gleam',[[.18,.35,.12],[.28,.50,.095],[.41,.74,.032]],.013);
  diadem(w,.223,.295,.08,.165,12);
}

const drakeRim = [[.052,.034],[.19,.64],[.42,.99],[.74,.92],[1.04,.70],[1.33,.39],[1.55,-.56],
  [1.40,-.37],[1.26,-.29],[1.14,-.36],[1.04,-.52],[.89,-.37],[.76,-.31],
  [.65,-.37],[.55,-.48],[.44,-.34],[.35,-.26],[.26,-.27],[.17,-.35]];
const drakeTips=[[1.55,-.56],[1.04,-.52],[.55,-.48],[.17,-.35]];
function drake(w) {
  w.plate('cloth',drakeRim,.049,.018,{curved:true});
  const joint=[.42,.95,.035];
  drakeTips.forEach(([x,y],i)=>{
    const tip=[x,y,-.09-.114*x*x];
    const mid=[(x+.42)*.50+.066,(y+.95)*.50+.18,.044-.076*x*x];
    w.rib('dark',[joint,mid,tip],.047-i*.004);
    w.rib('shell',[lift(joint,.024),lift(mid,.027),lift(tip,.020)],.029-i*.002);
    const back=[joint,mid,tip].map(point=>reverseSurface(point,.053));
    w.rib('shell',back,.027-i*.003);
    w.rib('trim',back.slice(0,2).map(point=>lift(point,-.016)),.012);
    w.plume('trim',[x-.036,y+.123,tip[2]+.016],[x+.033,y-.042,tip[2]-.014],.037,.028,-.017);
    const points=[joint,mid,tip];
    for(const t of [.24,.48,.71]){
      const p=t<.50?lerpPoint(points[0],points[1],t*2):lerpPoint(points[1],points[2],t*2-1);
      w.bead('trim',lift(p,.051),[.019,.020,.011]);
    }
  });
  const spans=[
    [[.54,.63,-.033],[.76,.54,-.074],[1.13,.30,-.152],[1.36,-.16,-.226]],
    [[.48,.51,-.027],[.62,.34,-.052],[.77,.080,-.081],[.88,-.16,-.12]],
    [[.40,.49,-.021],[.37,.27,-.024],[.44,.010,-.032],[.46,-.21,-.042]],
  ];
  for (const path of spans) {
    w.rib('trim',path,.008);
    w.rib('gleam',path.slice(0,3).map(p=>lift(p,.006)),.007);
    w.rib('trim',path.map(point=>reverseSurface(point)),.012);
    w.rib('gleam',path.slice(0,3).map(point=>reverseSurface(point,.074)),.007);
    for (let i=0;i<path.length-1;i++) {
      const root=lerpPoint(path[i],path[i+1],.50);
      w.rib('trim',[root,[root[0]+.047,root[1]-.035,root[2]-.008],[root[0]+.081,root[1]-.075,root[2]-.011]],.005);
    }
  }
  w.rib('shell',[[.045,.022,.033],[.18,.68,.028],joint,[.75,.90,-.026],[1.30,.38,-.107],[1.54,-.54,-.324]],.055);
  w.rib('trim',[[.15,.50,.058],[.24,.70,.069],[.42,.93,.077],[.66,.89,-.001]],.021);
  w.plume('trim',[.34,.85,.07],[.43,1.17,.016],.092,.065,-.050);
  w.plume('trim',[.46,.91,.057],[.64,1.071,-.043],.063,.040,.017);
  w.plume('shell',[.13,.13,.046],[.37,.42,.066],.116,.047,.022);
  w.facet('gleam',[.205,.241,.105],[.047,.080,.027]);
}

function skull(w,x,y,z,s) {
  w.bead('trim',[x,y,z],[.101*s,.101*s,.060*s]);
  w.bead('trim',[x,y-.061*s,z],[.062*s,.040*s,.046*s]);
  w.bead('dark',[x,y-.042*s,z+.050*s],[.049*s,.015*s,.015*s]);
  for(const face of [-1,1]){
    for(const side of [-1,1]){
      w.bead('dark',[x+.039*side*s,y+.012*s,z+face*.053*s],[.028*s,.028*s,.017*s]);
      w.facet('gleam',[x+.039*side*s,y+.012*s,z+face*.065*s],[.012*s,.016*s,.009*s]);
    }
    w.bead('dark',[x,y-.020*s,z+face*.057*s],[.014*s,.017*s,.010*s]);
    for(const gap of [-1,0,1]) w.bead('trim',[x+.022*s*gap,y-.054*s,z+face*.042*s],[.006*s,.013*s,.009*s]);
  }
}

function sigil(w, x,y,z,size) {
  w.ring('gleam',[x,y,z],size,.0065);
  const steps=[0,1,2,3,4].map(i=>[x+Math.sin(i*Math.PI/2)*size*.70,y+Math.cos(i*Math.PI/2)*size*.70,z]);
  w.rib('gleam',steps,.0055);
}

function spectral(w) {
  const panels=[
    {rim:[[.065,.08],[.24,.67],[.43,.93],[.78,1.09],[1.12,1.10],[1.49,.90],[1.25,.87],[1.10,.77],[1.04,.48],[.92,.63],[.75,.61],[.61,.39],[.47,.46],[.33,.28]],
     holes:[{x:1.02,y:.913,width:.123,height:.041,tilt:-.21}], upper:true},
    {rim:[[.075,-.065],[.39,.32],[.67,.58],[1.03,.57],[1.34,.47],[1.53,.22],[1.23,.27],[1.14,.09],[1.07,-.14],[.92,-.015],[.78,-.15],[.65,-.43],[.52,-.31],[.35,-.22],[.20,-.28]],
     holes:[{x:1.13,y:.353,width:.10,height:.035,tilt:-.49}], upper:false},
  ];
  for (const {rim,holes,upper} of panels){
    w.plate(upper?'cloth':'shell',rim,.027,.015,{curved:true,holes});
    const spine=upper?[[.04,.06,.024],[.34,.66,.054],[.62,.94,.015],[.99,1.05,-.057],[1.45,.91,-.218]]
      :[[.07,-.039,.032],[.44,.26,.058],[.77,.49,.018],[1.12,.43,-.089],[1.48,.232,-.206]];
    w.rib('trim',spine,.043);
    w.rib('trim',spine.slice(0,-1).map(point=>reverseSurface(point,.052)),.031);
    w.rib('gleam',spine.map(p=>lift(p,-.012)),.019);
    const node=spine[1], outer=spine[2];
    skull(w,node[0],node[1],node[2]+.066,upper?1.14:.95);
    skull(w,outer[0],outer[1],outer[2]+.067,.61);
    for(let j=0;j<3;j++){
      const x=.51+j*.20,y=(upper?.70:.28)+.057*Math.sin(j*1.38);
      const z=-.006-.096*x*x;
      sigil(w,x,y,z,.034+j*.006);
      sigil(w,x,y,z-.068,.030);
    }
    const tip=upper?[1.05,.49,-.136]:[.68,-.41,-.066];
    w.rib('trim',[[node[0],node[1]-.10,.073],[outer[0]+.09,outer[1]-.180,-.011],tip],.026);
  }
  for (const [x,y,z] of [[1.43,.55,-.17],[1.26,-.12,-.15],[.79,-.33,-.08]]) {
    w.facet('gleam',[x,y,z],[.031,.075,.024]);
  }
}

function verdant(w) {
  const tips=[[.42,1.22],[.62,1.16],[.83,1.07],[1.05,.95],[1.24,.79],[1.40,.58],[1.51,.34],[1.46,.10],[1.34,-.15],[1.16,-.36],[.91,-.51],[.66,-.56]];
  tips.forEach(([x,y],i)=>{
    const z=-.048-i*.012, root=[.12+i*.017,.125-i*.017,z+.055];
    const end=[x,y,z-.087];
    const width=.112-.0025*i;
    w.plume(i%4===0?'shell':'cloth',root,end,width,.036,.071);
    w.plume('shell',[root[0]-.009,root[1]-.030,z+.089],[x*.69,y*.73-.105,z+.013],width*.70,.026,.035);
    for (const face of [-1,1]){
      const start=lift(lerpPoint(root,end,.34),face*.028);
      const mid=lift(lerpPoint(root,end,.64),face*.033);
      const tip=lift(lerpPoint(root,end,.92),face*.021);
      w.rib('leafVein',[start,mid,tip],.009);
      const perpendicular=new T.Vector3(y-root[1],root[0]-x,0).normalize();
      for (const t of [.57,.71]) {
        const v=lift(lerpPoint(root,end,t),face*.031);
        const forward=lift(lerpPoint(root,end,t+.09),face*.024);
        for (const side of [-1,1]){
          w.rib('leafVein',[v,new T.Vector3(...forward).addScaledVector(perpendicular,side*width*.53).toArray()],.0055);
        }
      }
    }
  });
  w.rib('dark',[[.021,-.029,.061],[.21,.21,.119],[.38,.55,.099],[.54,.86,.001]],.063);
  w.rib('trim',[[.03,-.023,.081],[.22,.20,.147],[.40,.59,.115],[.55,.89,.008]],.027);
  for(let j=0;j<4;j++){
    const x=.31+j*.245,y=.18+j*.106;
    const arc=[[.125+j*.11,.021+j*.060,.115],[x-.105,y-.09,.117]];
    for(let i=0;i<13;i++){
      const t=i/12,a=-1.84+t*5.12,r=.145*(1-t*.79);
      arc.push([x+Math.cos(a)*r,y+Math.sin(a)*r,.091-j*.028]);
    }
    w.rib('trim',arc,.024-j*.002);
    w.plume('leafVein',[x-.092,y-.056,.11-j*.026],[x+.035,y+.012,.12-j*.023],.035,.022,-.013);
    w.bead('gleam',[x+.049,y+.104,.126-j*.021],[.023,.033,.023]);
  }
  w.facet('gleam',[.32,.306,.151],[.051,.086,.037]);
  w.bead('gleam',[.79,.80,-.004],[.019,.031,.016]);
}

function shadow(w) {
  for(let i=0;i<8;i++){
    const x=1.04+Math.sin(i*.48)*.43,y=1.17-i*.246,z=.054-i*.022;
    const outer=[[.05,.135-i*.045],[.26,.17-i*.018],[.60,y*.64-.044],[x-.047,y-.013],[x,y],
      [x-.109,y-.19],[x-.231,y-.19],[.61,y*.48-.119],[.38,.006-i*.054]];
    w.plate(i%2?'cloth':'shell',outer,.074,.024);
    w.plate('dark',[[.13,.115-i*.046],[.295,y*.293-.07],[.60,y*.64-.055],[x-.112,y-.087],[.64,y*.46-.120],[.34,.026-i*.06]],.109,.012);
    const points=[[.22,y*.24-.09,.121],[.39,y*.29-.123,.112],[.52,y*.46-.123,.083],[.63,y*.49-.105,.071],[x-.22,y-.178,-.042],[x-.098,y-.078,-.09]];
    w.rib('trim',points,.015);
    w.rib('gleam',points.map(p=>lift(p,.009)),.0085);
    const back=points.slice(1,-1).map(point=>reverseSurface(point,.066));
    w.rib('trim',back,.014);
    w.rib('gleam',back.map(point=>lift(point,-.009)),.008);
    w.facet('gleam',lift(back[1],-.009),[.014,.017,.011]);
    for (const [px,py] of [[.369,y*.29-.118],[.633,y*.49-.108]]) w.facet('gleam',[px,py,.10-.033*px],[.018,.022,.015]);
  }
  w.plate('trim',[[.06,.04],[.15,.30],[.29,.40],[.43,.24],[.52,.09],[.41,-.050],[.22,-.062]],.165,.024);
  w.plate('dark',[[.10,.064],[.22,.271],[.30,.346],[.41,.214],[.46,.102],[.34,.003],[.21,.018]],.182,.013);
  diadem(w,.274,.178,.14,.109,6);
  w.ring('trim',[.274,.178,-.071],.084,.018);
  w.facet('gleam',[.274,.178,-.087],[.035,.045,.023]);
}

const shapes = { solar, drake, spectral, verdant, shadow };

function shapesFor(id) {
  if (!cache.has(id)) {
    const w = workshop();
    shapes[id](w);
    cache.set(id,w.finish());
  }
  return cache.get(id);
}

function hingeShapes() {
  if (!fixedHinge) {
    const w = workshop();
    // แท่นยึดเริ่มจากหัวไหล่ด้านหลัง ปลายบานพับอยู่พ้นแนวผ้าคลุม
    w.rib('shell',[[-.235,-.015,.30],[-.157,.035,.23],[-.067,.053,.105],[.01,.011,.005]],.043);
    w.rib('trim',[[-.218,.029,.293],[-.142,.070,.21],[-.057,.077,.102],[.016,.054,.02]],.016);
    w.bead('shell',[-.195,.025,.258],[.079,.081,.048]);
    w.bead('trim',[.032,.021,.032],[.072,.071,.064]);
    w.bead('gleam',[.039,.025,.086],[.028,.027,.013]);
    fixedHinge = w.finish();
  }
  return fixedHinge;
}

function addPanels(parent, panels, id, materials) {
  for (const [role,geometry] of panels) {
    const mesh = new T.Mesh(geometry, materials[role]);
    mesh.name = 'wing-'+id+'-'+role;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

const motion = {
  solar: { speed: 5.3, amplitude: .20, spark: [.25,.32,.14], halo: .32, height: .93 },
  drake: { speed: 4.25, amplitude: .28, spark: [.34,.37,.12], halo: .23, height: .74 },
  spectral: { speed: 5.8, amplitude: .18, spark: [.37,.64,.12], halo: .29, height: .85 },
  verdant: { speed: 6.6, amplitude: .17, spark: [.32,.36,.14], halo: .23, height: .92 },
  shadow: { speed: 7.4, amplitude: .15, spark: [.29,.21,.21], halo: .24, height: .96 },
};

const moteCount = 10;
let glowTexture;
function softLight() {
  if (glowTexture) return glowTexture;
  const size=32, data=new Uint8Array(size*size*4);
  for(let row=0;row<size;row++){
    for(let col=0;col<size;col++){
      const i=(row*size+col)*4;
      const r=Math.hypot((row+.5)/size*2-1,(col+.5)/size*2-1);
      const fade=Math.max(0,1-r);
      data.set([255,255,255,Math.round(255*(.60*fade**3+.40*fade**8))],i);
    }
  }
  glowTexture=new T.DataTexture(data,size,size,T.RGBAFormat);
  glowTexture.magFilter=T.LinearFilter;
  glowTexture.needsUpdate=true;
  return glowTexture;
}

function focusLights(style) {
  const settings={map:softLight(),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0,toneMapped:false};
  const center=new T.SpriteMaterial(settings);
  const mote=new T.PointsMaterial({...settings,size:.069,sizeAttenuation:true});
  const attributes=[];
  function attach(hinge) {
    const spotlight=new T.Sprite(center);
    spotlight.name='wing-jewel-halo';
    spotlight.position.fromArray(style.spark);
    spotlight.scale.setScalar(style.halo);
    hinge.add(spotlight);

    const geometry=new T.BufferGeometry();
    const position=new T.BufferAttribute(new Float32Array(moteCount*3),3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',position);
    const stream=new T.Points(geometry,mote);
    stream.name='wing-air-motes';
    stream.frustumCulled=false;
    hinge.add(stream);
    attributes.push({geometry,position,stream});
  }
  function update(open,time,pulse) {
    center.opacity=.34+.29*open+.68*pulse;
    mote.opacity=.54*T.MathUtils.smoothstep(open,.30,.96)+.42*pulse;
    for (const {position,stream} of attributes) {
      stream.visible=mote.opacity>.06;
      if(!stream.visible) continue;
      for(let i=0;i<moteCount;i++){
        const phase=(time*(.49+.036*(i%4))+i*.317)%1;
        const [x,y,z]=style.spark;
        const fan=(i%5-2)*.172;
        position.setXYZ(i,x+.14+phase*(.82+.22*open),
          y+phase*style.height*(.21+fan)+Math.sin(phase*4+i)*.065,
          z-.15-phase*(.11+i%3*.040));
      }
      position.needsUpdate=true;
    }
  }
  function setColor(color) {
    center.color.copy(color);
    mote.color.copy(color).lerp(new T.Color(0xfff6dd),.19);
  }
  function dispose() {
    for(const {geometry} of attributes) geometry.dispose();
    center.dispose();
    mote.dispose();
  }
  return {attach,update,setColor,dispose};
}

export function buildWardrobeWingRig(id) {
  if (!Object.hasOwn(shapes,id)) return null;
  const mount = new T.Group();
  mount.name = 'wardrobe-wings';
  mount.matrixAutoUpdate = false;
  const palette = palettes[id];
  const style = motion[id];
  const lights = focusLights(style);
  const materials = Object.fromEntries(roles.map(role => [
    role,
    new T.MeshStandardMaterial({
      color: palette[role], vertexColors:true,
      roughness: role==='gleam' ? .35 : ['trim','shell'].includes(role) ? .43 : .75,
      metalness: id === 'solar' && role !== 'cloth' || id === 'shadow' && role !== 'gleam' ? .55 : .04,
      emissive: role === 'gleam' ? palette[role] : 0x000000,
      emissiveIntensity: role === 'gleam' ? .54 : 0,
      side: T.DoubleSide,
    }),
  ]));
  const hinges = [-1,1].map(side=>{
    const sideGroup = new T.Group();
    sideGroup.position.set(side*.53,1.23,-.49);
    sideGroup.scale.x = side;
    mount.add(sideGroup);
    const hinge = new T.Group();
    sideGroup.add(hinge);
    addPanels(sideGroup, hingeShapes(), id+'-mount', materials);
    addPanels(hinge, shapesFor(id), id, materials);
    lights.attach(hinge);
    return {hinge,side};
  });
  function setColor(value) {
    const hex = BODY_COLORS[value-1];
    const tint = hex === undefined ? null : new T.Color(hex);
    for(const role of roles){
      const material=materials[role];
      material.color.setHex(palette[role]);
      if(tint && role!=='dark') material.color.lerp(tint,role==='cloth'?.76:role==='trim'?.23:.48);
      if(role==='gleam') material.emissive.copy(material.color);
    }
    lights.setColor(materials.gleam.color);
  }
  setColor(0);
  let lastOpen=0, lastTime=0, pulse=0;
  function update(open,clock,{lean=0,flap=0}={}) {
    const elapsed=Math.max(0,Math.min(.15,clock-lastTime));
    // ให้แสงวิ่งออกจากโคนตอนกาง แล้วลดลงเมื่อบินนิ่ง ไม่กะพริบแรงค้างทั้งแผง
    pulse=Math.min(1,pulse*Math.exp(-6*elapsed)+Math.max(0,open-lastOpen)*2.4);
    lastOpen=open;
    lastTime=clock;
    const hover=Math.sin(clock*2.4)*.039*open;
    const beat=Math.sin(clock*style.speed)*style.amplitude*flap;
    for(const {hinge,side} of hinges){
      hinge.rotation.set(-.074*open,(1-open)*.76+.10+beat*.62,
        -.23*(1-open)+hover+beat+lean*side*.08*open);
      hinge.scale.setScalar(.74+.26*open);
    }
    materials.gleam.emissiveIntensity=.56+Math.sin(clock*2.7)*.092+.26*open+.63*pulse;
    lights.update(open,clock,pulse);
  }
  function dispose() {
    mount.removeFromParent();
    lights.dispose();
    for(const material of Object.values(materials)) material.dispose();
  }
  return {id, mount, update, setColor, dispose};
}
