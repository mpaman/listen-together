// สีหน้าและแว่น แยกจากหัวเพื่อเปลี่ยนได้โดยไม่ต้องสร้างหัวใหม่ · พิกัดก่อนย่อหัวใน fitGeometry (ตาอยู่ที่ x ±.15 y 1.60)
const sides = [-1, 1], tau = Math.PI * 2;
const skin = 0xf2ac79, ink = 0x211928, blush = 0xe99d6c, shade = 0xd98a62, lip = 0xc9705c;
const mouthInk = 0x8c3f38, cavity = 0x4e1a20, tooth = 0xffebdb, tongue = 0xe07a78, flush = 0xec8478;
const [CALM, SMILE, LAUGH, WINK, COOL, SHY] = [0, 1, 2, 3, 4, 5];

function openEye({ oval, line }, s, { dx = 0, dy = 0 } = {}) {
  oval(tooth, s * .158, 1.598, .344, .108, .076, .028, s * .10, s * .37);
  oval(0x321b21, s * .150 + dx, 1.602 + dy, .366, .061, .068, .021, 0, s * .36);
  oval(0x739434, s * .149 + dx, 1.594 + dy, .381, .046, .055, .012, 0, s * .36);
  oval(ink, s * .147 + dx, 1.602 + dy, .391, .027, .036, .009);
  oval(0xfff9ef, s * .146 - .013 + dx, 1.622 + dy, .399, .014, .016, .006);
  line(0x3c1a18, .013, [s * .058, 1.617, .379], [s * .105, 1.664, .381], [s * .170, 1.678, .363], [s * .252, 1.640, .318]);
  line(shade, .007, [s * .090, 1.532, .374], [s * .160, 1.522, .358], [s * .232, 1.552, .324]);
  line(shade, .006, [s * .090, 1.690, .378], [s * .165, 1.706, .358], [s * .245, 1.676, .318]);
}
// ตาหลับโค้งขึ้นแบบหัวเราะ มีขนตาหางตา
function shutEye({ line }, s) {
  line(0x3c1a18, .015, [s * .066, 1.572, .372], [s * .110, 1.624, .372], [s * .165, 1.634, .356], [s * .218, 1.608, .326], [s * .246, 1.572, .300]);
  line(0x3c1a18, .009, [s * .226, 1.602, .322], [s * .262, 1.622, .296]);
  line(shade, .006, [s * .100, 1.548, .368], [s * .160, 1.540, .350], [s * .222, 1.548, .314]);
}
function brow({ spike }, s, inner = 0, outer = 0) {
  spike(0x381918, .018, [s * .058, 1.748 + inner, .381], [s * .178, 1.782 + (inner + outer) / 2, .352], .021);
  spike(0x442019, .021, [s * .178, 1.782 + (inner + outer) / 2, .352], [s * .290, 1.744 + outer, .285]);
}
function restMouth({ oval, line }) {
  line(mouthInk, .0065, [-.074, 1.431, .337], [-.030, 1.426, .352], [0, 1.429, .356], [.030, 1.426, .352], [.074, 1.431, .337]);
  oval(lip, 0, 1.436, .349, .050, .011, .012);
  oval(0xd98270, 0, 1.412, .345, .044, .014, .014);
}
function openMouth({ oval, line }, width, height, y, withTongue) {
  oval(cavity, 0, y, .328, width, height, .034);
  oval(tooth, 0, y + height * .52, .334, width * .80, height * .34, .032);
  if (withTongue) oval(tongue, 0, y - height * .52, .336, width * .56, height * .36, .030);
  line(mouthInk, .008, [-width * 1.06, y + height * .82, .322], [-width * .5, y + height * .90, .356], [0, y + height * .86, .364], [width * .5, y + height * .90, .356], [width * 1.06, y + height * .82, .322]);
  line(lip, .008, [-width * .98, y + height * .3, .326], [-width * .6, y - height * .78, .346], [0, y - height * 1.02, .354], [width * .6, y - height * .78, .346], [width * .98, y + height * .3, .326]);
}
// ยิ้มกว้างเห็นฟัน มุมปากยกสูงกว่ากลางปาก
function grin({ oval, line }) {
  const curve = (dy, z = 0) => [[-.128, 1.470 + dy * .3, .304 + z], [-.084, 1.432 + dy, .334 + z], [0, 1.416 + dy, .352 + z], [.084, 1.432 + dy, .334 + z], [.128, 1.470 + dy * .3, .304 + z]];
  line(cavity, .020, ...curve(-.008, -.004));
  line(tooth, .014, ...curve(.002, .008));
  line(mouthInk, .0075, ...curve(.018, .012));
  line(lip, .0085, ...curve(-.026, .010));
  for (const s of sides) line(shade, .007, [s * .138, 1.496, .302], [s * .150, 1.470, .294], [s * .142, 1.446, .296]);
  oval(blush, 0, 1.366, .328, .030, .008, .010);
}
function smirk({ line, oval }) {
  line(mouthInk, .0085, [-.066, 1.424, .340], [-.016, 1.418, .355], [.046, 1.428, .352], [.100, 1.462, .326]);
  line(shade, .006, [.108, 1.486, .322], [.122, 1.462, .314], [.112, 1.440, .316]);
  oval(0xd98270, .004, 1.404, .345, .040, .011, .012);
}

export function mood(w, id) {
  const { joint, oval, line } = w;
  joint('head');
  for (const s of sides) {
    const cheek = [.050, .062, .066, .056, .046, .076][id];
    oval(id === SHY ? flush : 0xec9b73, s * .232, 1.496 + (id === SMILE || id === LAUGH ? .012 : 0), .302, cheek, id === SHY ? .036 : .024, .009, 0, s * .62);
    if (id === LAUGH || (id === WINK && s > 0)) shutEye(w, s);
    else openEye(w, s, id === SHY ? { dx: .018, dy: -.014 } : undefined);
  }
  if (id === CALM) { brow(w, -1); brow(w, 1); restMouth(w); }
  if (id === SMILE) { brow(w, -1, .012, .006); brow(w, 1, .012, .006); grin(w); }
  if (id === LAUGH) { brow(w, -1, .030, .010); brow(w, 1, .030, .010); openMouth(w, .098, .062, 1.412, true); }
  if (id === WINK) {
    brow(w, -1, .026, .022);
    brow(w, 1, -.012, -.010);
    openMouth(w, .074, .026, 1.434, false);
    oval(tongue, .024, 1.396, .352, .034, .034, .018);
    line(lip, .005, [.024, 1.418, .370], [.026, 1.394, .371]);
  }
  if (id === COOL) {
    for (const s of sides) { // เปลือกตาตกครึ่งหนึ่ง
      oval(skin, s * .158, 1.660, .352, .112, .046, .044, s * .10, s * .37);
      line(0x3c1a18, .014, [s * .054, 1.624, .392], [s * .110, 1.628, .396], [s * .178, 1.624, .378], [s * .256, 1.612, .326]);
    }
    brow(w, -1, -.022, -.004);
    brow(w, 1, .004, .026);
    smirk(w);
  }
  if (id === SHY) {
    brow(w, -1, .026, -.018);
    brow(w, 1, .026, -.018);
    for (const s of sides) for (const k of [-1, 0, 1]) line(0xc9544c, .005, [s * (.236 + k * .026), 1.512, .316 - Math.abs(.236 + k * .026 - .2) * .5], [s * (.226 + k * .026), 1.482, .316 - Math.abs(.226 + k * .026 - .2) * .5]);
    line(mouthInk, .008, [-.044, 1.424, .346], [-.020, 1.434, .354], [0, 1.424, .357], [.020, 1.434, .354], [.044, 1.424, .346]);
    oval(blush, 0, 1.404, .342, .030, .010, .010);
  }
}

// ---------- แว่น ----------
export const FRAME = { gold: 0xe5aa50, steel: 0xb3bbc8, black: 0x1d1c22, wine: 0x7c2338, white: 0xf1efe9 };
export const LENS = { green: 0x23342c, plum: 0x4a2436, amber: 0xe07a2c };
const depth = (x) => .452 - 1.05 * x * x; // หน้าแว่นโค้งตามหน้า ขอบนอกถอยไปหาขมับ
const LOOPS = {
  round: (a) => [Math.cos(a) * .112, Math.sin(a) * .106],
  square: (a) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .42 * .118, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .42 * .084],
  pilot: (a) => [Math.cos(a) * (.118 - .018 * Math.max(0, -Math.sin(a))) , Math.sin(a) * (Math.sin(a) < 0 ? .122 : .080)],
  cat: (a) => [Math.cos(a) * .120, Math.sin(a) * .078 + .046 * Math.max(0, Math.cos(a - .55)) ** 3],
};
function rim({ line }, color, radius, loop, s, y) {
  line(color, radius, ...Array.from({ length: 21 }, (_, i) => {
    const [dx, dy] = loop(tau * i / 20 + .3);
    const x = .158 + dx;
    return [s * x, y + dy, depth(x)];
  }));
}
function temples({ line }, color, radius, y, from = .275) {
  for (const s of sides) line(color, radius, [s * from, y, depth(from)], [s * .365, y + .004, .262], [s * .418, y, .100], [s * .428, y - .012, -.020], [s * .420, y - .060, -.075]);
}
function glare({ line }, s, y) {
  line(0xfff9ef, .0045, [s * .158 - .046, y + .018, depth(.17) + .002], [s * .158 - .018, y + .052, depth(.16) + .002]);
}

export function glasses(w, id) {
  const { joint, line, oval, shell } = w;
  joint('head');
  const y = 1.600;
  if (id === 4) { // แผ่นเดียวโค้งรอบหน้า
    shell(LENS.amber, [[1.508, .384, .420, .018, -.022], [1.530, .404, .436, .018, -.018], [1.590, .414, .448, .018], [1.652, .406, .436, .018]], 1.02);
    shell(FRAME.white, [[1.646, .410, .440, .018], [1.656, .418, .450, .018], [1.672, .416, .448, .018], [1.680, .406, .438, .018]], 1.06);
    for (const s of sides) {
      line(FRAME.white, .020, [s * .356, 1.640, .240], [s * .404, 1.628, .140], [s * .428, 1.612, .0], [s * .420, 1.560, -.070]);
      oval(LENS.amber, s * .418, 1.628, .110, .010, .008, .038);
    }
    return;
  }
  const [loop, frame, radius] = [[LOOPS.round, FRAME.gold, .0095], [LOOPS.square, FRAME.black, .0175], [LOOPS.pilot, FRAME.gold, .0095], [LOOPS.cat, FRAME.wine, .0160]][id];
  for (const s of sides) {
    rim(w, frame, radius, loop, s, y);
    if (id === 2) oval(LENS.green, s * .158, y - .020, depth(.158) - .008, .114, .100, .012, 0, s * .32);
    else if (id === 3) oval(LENS.plum, s * .160, y + .006, depth(.160) - .010, .114, .078, .012, s * .10, s * .32);
    glare(w, s, id === 2 ? y - .012 : id === 3 ? y - .010 : y);
    if (id === 3) oval(FRAME.gold, s * .262, y + .062, depth(.262) + .014, .012, .010, .008);
    if (id !== 1 && id !== 3) line(FRAME.steel, .005, [s * .056, y - .020, depth(.05)], [s * .044, y - .052, .420]);
  }
  line(frame, radius, [-.052, y + .012, depth(.052)], [0, y + .030, .462], [.052, y + .012, depth(.052)]);
  if (id === 2) line(frame, .008, [-.090, y + .078, depth(.09)], [0, y + .084, .458], [.090, y + .078, depth(.09)]);
  temples(w, frame, radius, y + (id === 3 ? .056 : .020));
}
