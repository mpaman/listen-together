// สร้างชุดพิเศษด้วย node tools/bodies/build-collection.mjs หลังสร้างชุดต้นแบบแล้ว
// ตัดบนแพตเทิร์นเดิมเพื่อคงน้ำหนักผ้าและหน้ากากผิวของแต่ละร่างไว้ เครื่องประดับผูกกับกระดูกเดียวจึงไม่ย้วย
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { FITS, SEXES } from '../../public/people-catalog.js';
import { BONE_NAMES } from '../../public/people-pack.js';

const home = new URL('../../public/models/people/', import.meta.url);
const metal = { gold: '#f6b744', silver: '#cfecff', rose: '#ffc4a0' };
// ทรงเครื่องประดับ สีผ้าแต่ละชิ้น โลหะ อัญมณี ลาย และหมึก
const styles = {
  ryujin: ['horndrake', '241b34 ff572d 21192e ffbb39 fdecc3 b0182d 9c1d30 421624 ffc641 ffd995 160e21 df5236 fff0b9', 'gold', '#ff472a', 'plaid', '#9d2539'],
  soundwave: ['cans', '322477 684ada 111834 8dfcfc d2fff5 47f5f5 fa55db 191534 63ffff 070f35 fe5cce', 'silver', '#28fafa', 'pin', '#6552ae'],
  kitsune: ['fox', 'f8e6c1 ac1f37 efc280 642037 2e1928 ffe8af eb9632 ffede0 f4c766 362036 ff3855', 'gold', '#ed1a38', 'flowers', '#dc6350'],
  skycourier: ['aviator', '18797e 6a352c fff4ca 123849 ffb740 562024 96abbb ff9232 9b582e 3cddd6 f6dea5 5cfff9', 'gold', '#39f2e6', 'pin', '#167373'],
  sakura: ['sakura', 'ee85a7 ffe9de 4b264e 773058 ffecd7 b64078 ffd6a0 b34980 ffead2 361934 e7bbce 59173c ffced8', 'rose', '#ff94c7', 'flowers', '#fff1da'],
  bolt: ['bolt', '1c294f fdff81 f9c615 ece8ff 354bb0 151938 8effff 4593ed 142048 f9ef47', 'gold', '#fff738', 'pin', '#3b68ca'],
  grandprix: ['race', 'eb322b 242538 282832 fff9ea f5ebd6 ec8e20 a50f20 302532 e8e7da eef2ff 121426 ef5125 fdedb9', 'silver', '#ff5726', 'plaid', '#971422'],
  allstar: ['star', '171c44 eb9a25 f9edc7 fffff0 e84c27 371235 ffd25a fff7eb 261733 f7c658', 'gold', '#ffc530', 'stars', '#5168aa'],
  glacier: ['frost', '2878ac e7ffff 79e7ff ffffff 13378b 224b7c 65cdea e1f3fc 6ca7fd', 'silver', '#84fbff', 'sequin', '#accdff'],
  striker: ['meteor', '11ac8f fffff0 19274e f5faff ffa72b 172535 29b5a1 fff6bf 2d2960 116f7f', 'gold', '#b5ff38', 'hoop', '#18daba'],
  imperial: ['regalia', '951f32 fff0c5 eaa226 5c2520 641128 f1bb52 c36426 ff341a fdf1cd 391828 56142a', 'gold', '#ff3218', 'sequin', '#ffae42'],
  moonball: ['moon', '23215c 584caf fccc72 dceafa fff6dc 372776 281745 130e34', 'gold', '#9cbcff', 'stars', '#e7c57a'],
  peacock: ['peacock', '005852 15adaa eebb47 e3ffe8 8ce8ce 152a51 11263d 063341', 'gold', '#00e4aa', 'sequin', '#57efb2'],
  masque: ['masque', '5d1944 fff4d0 e8454c f0b846 f4ca75 292039 71301b 270e30 2f1831 f57170 ffe5a6', 'gold', '#ff4e62', 'pin', '#a95282'],
  wedding: ['rose', 'fff6e4 ffd6cb e43f67 d5944f fff5e6 e79073 f5dbcd fff6d8 ffafbc', 'rose', '#ff7e96', 'flowers', '#efbda3'],
  lion: ['lion', 'bc1827 fdd77d 5b2432 fdd35c 913322 078473 ef4837 7c1321 4b1823 fff0bb', 'gold', '#fe5526', 'plaid', '#e86a14'],
  lotus: ['lotus', '9c2461 ec9940 591343 fff2c9 89ffef 662344 ffbace f95f8b 13e3ae ef456b fbc86b', 'gold', '#ff60a2', 'flowers', '#ed658a'],
  tide: ['tide', '1676c2 f2ffef 104590 bbfafa 08add3 ffea9b 53dfef fdf6c4 5ce2cd 156ccd 00ecff 0a57ac 193674', 'silver', '#4affef', 'hoop', '#32deff'],
  dreamcat: ['cat', '7860c4 f1e1fc ff9ab5 493464 392552 ffd67b 544098 e778ab ffeafc', 'rose', '#ffa7ea', 'stars', '#ffe7aa'],
  solstice: ['snow', 'c3e7ff e4f1ff 4399db f7fffc 20e6ff 305ca6 557dd8 7fe1ff d8f9ff 6442ab d9efff', 'silver', '#56ecff', 'sequin', '#639ee8'],
};

function fabric(head, [style, dyes, trim, jewel, kind, color]) {
  if (['aviator', 'race', 'star', 'lion'].includes(style)) head.cap = true;
  const colors = dyes.split(' ');
  const scale = { stars: .112, flowers: .107, pin: .051, plaid: .134, hoop: .12, sequin: .039 };
  head.tones = head.tones.map((tone, slot) => {
    const [base, finish, glow] = tone;
    const cloth = slot === 0 ? { kind, color, size: scale[kind], width: kind === 'pin' ? .105 : .21 } : null;
    const surface = slot === 0 && kind === 'sequin' ? 'satin' : finish;
    return [colors[slot] ? '#' + colors[slot] : base, surface, glow, null, cloth];
  });
  const rim = head.tones.length;
  head.tones.push([metal[trim], 'gold', .14], [jewel, 'gem', .55], ['#fff5dc', 'satin', .13]);
  if (head.tones.length > 16) throw Error(style);
  return { rim, gem: rim + 1, pearl: rim + 2 };
}

// เก็บรูปทรงเป็นหน่วยเดียวกับกระดูกก่อนแปลงเป็น PPL1 ตอนท้าย
function workshop() {
  const pieces = [];
  let bone = 'head';
  const add = (mesh, slot) => pieces.push({ mesh, slot, joint: BONE_NAMES.indexOf(bone) });
  const vec = p => new T.Vector3(...p);
  const orb = (slot, p, r, tilt = 0) => add(new T.SphereGeometry(1, 12, 8).scale(...r).rotateZ(tilt).translate(...p), slot);
  const gem = (slot, p, r, tilt = 0) => add(new T.OctahedronGeometry().scale(...r).rotateZ(tilt).translate(...p), slot);
  function wire(slot, path, r) {
    const curve = new T.CatmullRomCurve3(path.map(vec));
    add(new T.TubeGeometry(curve, Math.max(8, path.length * 2), r, 7), slot);
  }
  function spike(slot, p, tip, r, end = .001) {
    const axis = vec(tip).sub(vec(p));
    const geo = new T.CylinderGeometry(end, r, axis.length(), 9);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()));
    add(geo.translate(...vec(p).lerp(vec(tip), .5).toArray()), slot);
  }
  function ring(slot, p, radius, width, tilt = 0, yaw = 0) {
    add(new T.TorusGeometry(radius, width, 7, 36).rotateX(tilt).rotateY(yaw).translate(...p), slot);
  }
  return { pieces, orb, gem, wire, spike, ring, bind(name) { bone = name; } };
}

const sides = [-1, 1];
const radial = (count, fn) => {
  for (let i = 0; i < count; i++) fn(Math.PI * 2 * i / count, i);
};

function blossom(w, c, x, y, z, size, petals = 6) {
  radial(petals, a => w.orb(c.gem, [x + Math.sin(a) * size, y + Math.cos(a) * size, z], [size * .59, size * 1.04, size * .48], -a));
  w.orb(c.rim, [x, y, z + .024], [size * .72, size * .72, size * .45]);
}

function circlet(w, c, style) {
  const royal = style === 'regalia';
  const y = royal ? 1.99 : 1.92, r = royal ? .243 : .32;
  const tip = royal ? .262 : .156;
  for (const h of [0, .049]) w.ring(c.rim, [0, y + h, .045], r, .017, Math.PI / 2);
  radial(12, (a, i) => {
    const h = tip * (i % 2 ? .6 : 1);
    const at = k => [Math.sin(a) * (r + k * .06), y + h * k, .045 + Math.cos(a) * (r + k * .06)];
    w.spike(c.rim, at(-.27), at(1), .064);
    w.orb(i % 2 ? c.gem : c.pearl, at(1), [.022, .022, .022]);
    w.gem(c.gem, at(.47), [.044, .068, .038]);
  });
  if (style === 'moon') {
    w.ring(c.rim, [0, 2.21, .07], .164, .018);
    w.gem(c.gem, [0, 2.21, .07], [.072, .14, .045]);
  }
  if (style === 'snow') radial(8, a => {
    w.spike(c.pearl, [0, 2.10, .31], [.21 * Math.sin(a), 2.10 + .21 * Math.cos(a), .32], .018);
    w.gem(c.gem, [.19 * Math.sin(a), 2.10 + .19 * Math.cos(a), .32], [.029, .06, .023], -a);
  });
}

function ears(w, c, style) {
  for (const s of sides) {
    const fox = style === 'fox';
    const x = s * .262;
    w.spike(fox ? 0 : 6, [x, 1.884, .067], [s * .384, fox ? 2.30 : 2.198, .058], .156);
    w.gem(c.gem, [s * .297, 2.047, .166], [.071, .142, .037], -s * .32);
    w.ring(c.rim, [s * .37, 1.989, .128], .052, .012);
    if (fox) w.gem(c.rim, [s * .396, 1.88, .147], [.031, .078, .028]);
  }
}

function horns(w, c, style) {
  for (const s of sides) {
    const path = style === 'horndrake'
      ? [[.23, 1.86, .06], [.395, 2.018, .04], [.46, 2.12, -.04], [.42, 2.29, -.13]]
      : [[.27, 1.88, .01], [.42, 2.04, -.04], [.52, 2.104, -.09], [.60, 2.28, -.18]];
    const points = path.map(([x,y,z]) => [x * s,y,z]);
    const radii = [.11,.077,.039,.001];
    points.slice(1).forEach((p,i) => w.spike(i === 1 ? c.gem : c.rim, points[i], p, radii[i], radii[i+1]));
    w.spike(c.rim, points[1], [s * .31, 2.22, .10], .050);
    if (style === 'tide') w.spike(c.pearl, points[2], [s * .70, 2.12, -.05], .034);
  }
}

function sound(w, c, style) {
  const track = Array.from({length: 21}, (_, i) => [Math.cos(i * Math.PI / 20) * .456, 1.65 + Math.sin(i * Math.PI / 20) * .47, .012]);
  w.wire(0, track, .043);
  w.wire(c.rim, track.map(([x,y,z]) => [x,y,z+.028]), .017);
  for (const s of sides) {
    w.orb(0, [s * .436,1.62,.026], [.081,.159,.14]);
    w.ring(c.gem, [s * .489,1.62,.027], .102, .019, 0, Math.PI / 2);
    w.gem(c.rim, [s * .52,1.62,.027], [.028,.09,.056]);
    if (style === 'bolt') for (let i=0;i<3;i++) {
      w.spike(i===1?c.gem:c.rim,[s*.451,1.62,.04],[s*(.76-i*.083),1.73+i*.13,-.11],.054);
    }
  }
}

function cap(w, c, style) {
  const visor = style === 'race';
  w.orb(0,[0,1.904,0],[.446,.266,.407]);
  w.orb(visor ? 1 : 0,[0,1.884,.323],[.396,.04,.256],0);
  w.ring(c.rim, [0,1.972,.393],.074,.012);
  w.gem(c.gem, [0,1.972,.4],[.044,.065,.025]);
  if (style==='star') w.orb(c.pearl,[0,2.159,0],[.057,.037,.054]);
  if (style==='aviator') for(const s of sides) {
    w.orb(3,[s*.14,1.96,.412],[.12,.092,.045]);
    w.ring(c.rim,[s*.14,1.96,.425],.103,.021);
  }
}

function fans(w,c,style) {
  const ice = style==='frost';
  for(const s of sides) {
    if(style==='masque' && s===-1) continue;
    for(let i=0;i<6;i++){
      const a=i*.27+.15, d=(ice?.32:.42)-i*.02;
      const x=s*(.32+Math.sin(a)*d), y=1.857+Math.cos(a)*d;
      w.gem(i%2 ? c.gem:c.rim,[x,y,-.012],[.067,.19,.052],-s*a);
      w.spike(c.rim,[s*.23,1.768,-.04],[x,y,-.01],.047);
      if(style==='peacock') w.orb(5,[x,y,.042],[.03,.053,.016],-s*a);
    }
    w.gem(c.gem,[s*.365,1.86,.198],[.066,.099,.042]);
  }
}
function floral(w,c,style) {
  const lotus = style==='lotus';
  const n = lotus ? 7:5;
  for(let i=0;i<n;i++) {
    const a = (i-(n-1)*.5)*.41;
    const x = Math.sin(a)*.383;
    const y = 1.899+.08*Math.cos(a);
    const z = Math.cos(a)*.342;
    blossom(w, c, x,y,z,.056,lotus?8:5);
    if (lotus) w.gem(c.pearl,[x*1.1,y+.079,z-.04],[.065,.153,.044],-a*.48);
  }
  if (style==='sakura') {
    for(const s of sides) for(let i=0;i<4;i++) w.orb(i%2?c.gem:c.pearl,[s*.427,1.83-i*.063,.178],[.029,.043,.023]);
  }
  if (style==='rose') w.ring(c.rim,[0,2.16,0],.297,.014,1.32);
}

function lion(w,c) {
  w.orb(0,[0,1.915,0],[.447,.308,.428]);
  for(const s of sides) {
    w.orb(c.rim,[s*.377,2.081,.014],[.123,.124,.087]);
    w.orb(c.gem,[s*.377,2.081,.079],[.077,.085,.052]);
    w.orb(c.pearl,[s*.187,2.024,.326],[.16,.153,.118]);
    w.orb(2,[s*.187,2.024,.4],[.115,.112,.075]);
    w.orb(c.rim,[s*.187,2.024,.457],[.072,.072,.027]);
    w.orb(2,[s*.187,2.024,.48],[.049,.049,.014]);
    w.orb(c.pearl,[s*.16,2.05,.496],[.02,.02,.011]);
  }
  w.orb(5,[0,1.923,.43],[.09,.064,.076]);
  w.spike(c.rim,[0,2.18,.064],[0,2.37,.12],.105);
  w.gem(c.gem,[0,2.21,.171],[.044,.085,.03]);
}

function headpiece(w,c,style) {
  if (['horndrake','tide'].includes(style)) return horns(w,c,style);
  if (['cans','bolt'].includes(style)) return sound(w,c,style);
  if (['fox','cat'].includes(style)) return ears(w,c,style);
  if (['aviator','race','star'].includes(style)) return cap(w,c,style);
  if (['sakura','lotus','rose'].includes(style)) return floral(w,c,style);
  if (['peacock','frost','masque'].includes(style)) return fans(w,c,style);
  if (style==='lion') return lion(w,c);
  if (style==='meteor') {
    w.ring(c.rim,[0,1.825,.012],.424,.039,Math.PI / 2);
    for(const s of sides) w.spike(c.gem,[s*.367,1.817,.014],[s*.567,2.08,-.16],.074);
    return;
  }
  circlet(w,c,style);
}

// ส่วนไหล่ยึดกระดูกครึ่งมุม ลดการตัดผ่านคอตอนยกแขน
function mantle(w,c,style,sex) {
  const armor = ['horndrake','tide','regalia','snow','meteor','bolt','race','lion'].includes(style);
  const flowers = ['sakura','lotus','rose'].includes(style);
  const front = sex === 'm' ? .203 : .195;
  w.bind('chest');
  if (armor) {
    for(const s of sides) {
      w.bind('shoulderhalf'+(s>0?'l':'r'));
      w.orb(c.rim,[.257*s,1.073,0],[.136,.12,.162],-.4*s);
      w.orb(0,[.258*s,1.092,.001],[.14,.122,.164],-.4*s);
      for(let i=0;i<3;i++) w.gem(i===1?c.gem:c.rim,[(.237+i*.043)*s,1.114-i*.028,.142],[.036,.059,.039],-s*.53);
      if (['horndrake','regalia','tide','snow'].includes(style)) {
        for(let i=0;i<3;i++) w.spike(i===1?c.gem:c.rim,[s*.323,1.121,-.08+.07*i],[s*(.459+i*.025),1.291-i*.075,-.16+.087*i],.052);
      }
    }
  }
  w.bind('chest');
  if (flowers) {
    for(const s of sides) blossom(w,c,.126*s,1.038,front-.027,.036);
  } else {
    for(const s of sides) {
      const points=[[s*.154,1.127,.089],[s*.123,1.055,front-.03],[s*.08,1.012,front+.004],[0,.976,front+.019]];
      w.wire(c.rim,points,.012);
    }
    w.gem(c.rim,[0,.949,front+.02],[.083,.108,.03]);
    w.gem(c.gem,[0,.949,front+.041],[.057,.076,.028]);
  }
  if(['regalia','moon','peacock','snow','masque','lotus','rose'].includes(style)){
    w.bind('spine');
    for (const s of sides) {
      const strand=[[0,.78,.2],[s*.11,.717,.17],[s*.185,.744,.116],[s*.197,.794,.053]];
      w.wire(c.rim,strand,.008);
      w.gem(c.gem,[s*.116,.7,.181],[.024,.047,.022]);
    }
  }
}

function appendTrim(header, original, pieces) {
  const extra = [], blocks = [];
  for (const {mesh,slot,joint} of pieces) {
    const {position,normal} = mesh.attributes;
    const buffer = Buffer.alloc(position.count * 20);
    if (joint < 0) throw Error('ไม่พบกระดูกเครื่องประดับ');
    for(let i=0;i<position.count;i++) {
      const offset = i*20;
      for(let k=0;k<3;k++) {
        buffer.writeInt16LE(Math.round(position.array[i*3+k]*12000),offset+2*k);
        buffer.writeInt8(Math.round(normal.array[i*3+k]*127),offset+8+k);
      }
      buffer[offset+6]=slot;
      buffer[offset+7]=255;
      buffer[offset+12]=joint;
      buffer[offset+16]=255;
    }
    for(let i=0;i<(mesh.index?.count ?? position.count);i++) extra.push(header.verts + (mesh.index?.getX(i) ?? i));
    header.verts += position.count;
    blocks.push(buffer);
    mesh.dispose();
  }
  if (header.verts >= 65536 || header.wide) throw Error('เกินขนาดดัชนี 16 บิต');
  const cloth = header.parts.find(part => part.name==='cloth');
  cloth.ranges.push([0,header.index,extra.length]);
  header.index += extra.length;
  const json = Buffer.from(JSON.stringify(header));
  const prefix = Buffer.alloc(8);
  prefix.write('PPL1');
  const padding = Buffer.alloc((4-json.length%4)%4,32);
  prefix.writeUInt32LE(json.length+padding.length,4);
  return Buffer.concat([prefix,json,padding,original.vertices,...blocks,original.index,Buffer.from(Uint16Array.from(extra).buffer)]);
}

function bake({id,cut},sex) {
  const bytes = readFileSync(new URL(cut+'-'+sex+'.bin',home));
  const start = 8+bytes.readUInt32LE(4);
  const header = JSON.parse(bytes.subarray(8,start));
  const at = start+header.verts*20;
  const original = {vertices:bytes.subarray(start,at),index:bytes.subarray(at)};
  const style = styles[id];
  const c = fabric(header,style), w = workshop();
  headpiece(w,c,style[0]);
  mantle(w,c,style[0],sex);
  header.name = id;
  const result = appendTrim(header,original,w.pieces);
  writeFileSync(new URL(id+'-'+sex+'.bin',home),result);
}
for (const fit of FITS.filter(f=>styles[f.id])) for (const sex of SEXES) bake(fit,sex.id);
