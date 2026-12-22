// จุดจับกับแกนอาวุธในพิกัดตัวละคร แยกจากการหมุนข้อมือของคลิปเดิม
const rest=[-.58,.79,.46,-.36,.79,.52];
const bowReady = [-.23, 1.04, .84, 0, 1, .33];
const paths={
  slash:[rest,[-.77,1.14,.54,-.18,.96,.35],[-.48,1.02,.68,.73,-.32,1],[-.23,.93,.7,1,-.42,.32],rest],
  thrust:[rest,[-.72,1.12,.56,-.14,.96,.4],[-.49,1.01,.70,.66,-.25,1],[-.42,.94,.67,.83,-.24,1],rest],
  slice:[rest,[-.79,1.04,.54,-.77,.5,.49],[-.49,1.02,.68,.75,-.23,1],[-.26,.97,.7,1,-.35,.39],rest],
  chop:[rest,[-.77,1.22,.53,-.18,1,.32],[-.47,1.02,.68,.67,-.56,1],[-.26,.88,.69,.75,-.68,.56],rest],
  slam:[rest,[-.8,1.32,.54,-.63,1,-.24],[-.51,.95,.68,.67,-.71,1],[-.54,.9,.67,.61,-.8,1],rest],
  cast:[[-.61,.88,.5,-.22,1,.12],[-.72,1.11,.53,.17,1,.17],[-.65,1.04,.64,.74,.51,1],[-.67,.99,.6,.57,.63,1],[-.61,.88,.5,-.22,1,.12]],
  shoot:[bowReady,[-.22,1.04,.8,0,1,.31],[-.17,1.09,.82,0,1,.31],[-.21,1.15,.8,0,1,.31],bowReady],
  trap:[[-.27,.96,.84,0,1,.34],[-.32,.94,.8,0,1,.32],[-.36,.88,.78,0,1,.31],[-.36,.90,.84,0,1,.33],[-.27,.96,.84,0,1,.34]],
  jab:[rest,[-.68,.91,.55,.12,.85,1],[-.48,1.04,.69,.92,-.11,1],[-.39,.98,.7,1,-.16,1],rest],
  guard:[rest,[-.61,.87,.53,-.26,.91,.42],[-.62,.91,.56,-.22,.93,.31],[-.63,.9,.55,-.29,.9,.36],rest],
};
// คลิปต่อเนื่องในเกมใช้ชื่อท่าต่างกัน แต่ใช้จุดจับชุดเดียวกัน
const moves = {
  sword: { slash: 'slash', slice: 'slice', chop: 'chop', jab: 'thrust' },
  hammer: { slam: 'slam', spinslam: 'slam' },
  staff: { cast: 'cast' },
  bow: { shoot: 'shoot', chop: 'trap' },
  dagger: { jab: 'jab', dslice: 'jab', dchop: 'jab', stab: 'jab' },
};
const carry = { sword: 'slash', hammer: 'slam', staff: 'cast', bow: 'shoot', dagger: 'jab' };

export function hasStrike(kind, type) {
  return Object.hasOwn(moves, kind) && Object.hasOwn(moves[kind], type);
}

function sample(keys, phase, sign = 1) {
  const i = Math.min(3, Math.floor(phase));
  const t = phase - i;
  const weight = t * t * (3 - 2 * t);
  const next = keys[i + 1];
  const pose = keys[i].map((x, j) => x + (next[j] - x) * weight);
  pose[0] *= sign;
  pose[3] *= sign;
  return pose;
}

function strikePhase(gesture, turn) {
  const hit = Math.max(.01, gesture.hit ?? .42);
  const progress = Math.min(1, gesture.t / gesture.dur);
  if (progress < hit) {
    const wind = progress / hit;
    return wind < turn ? wind / turn : 1 + (wind - turn) / (1 - turn);
  }
  const release = (progress - hit) / (1 - hit);
  return release < .28 ? 2 + release / .28 : 3 + (release - .28) / .72;
}

export function strikePose(kind, gesture) {
  const type = gesture?.type ?? carry[kind];
  if (!hasStrike(kind, type)) return null;
  const turn = { bow: .44, hammer: .63 }[kind] ?? .4;
  const phase = gesture ? strikePhase(gesture, turn) : 0;
  const leadLeft = type === 'dslice';
  const main = paths[moves[kind][type]];
  const right = leadLeft ? paths.guard : main;
  const left = leadLeft || type === 'dchop' ? paths.jab : paths.guard;
  return { r: sample(right, phase), l: kind === 'dagger' || type === 'spinslam' ? sample(left, phase, -1) : null };
}

// ระยะเหวี่ยงของแขนตามจังหวะเท้า อาวุธหนักขยับแคบกว่าอาวุธสั้น
const carries = {
  sword:  { grip: [-.62,.79,.51,-.34,.82,.57], swing: .055, lift: .056 },
  hammer: { grip: [-.58,.79,.48,-.40,.84,.48], swing: .026, lift: .053 },
  staff:  { grip: [-.64,.85,.50,-.17,.98,.14], swing: .048, lift: .054 },
  bow:    { grip: [-.23,1.04,.85,0,1,.31], swing: .018, lift: .027, sink: 0, tip: 0 },
  dagger: { grip: [-.63,.80,.52,-.36,.79,.53], swing: .075, lift: .047 },
};
function carriedGrip(data, wave, step, moving, running, slide, sign) {
  const [x, y, z, dx, dy, dz] = data.grip;
  const swing = data.swing * wave * moving * (1 + .38 * running);
  const lift = data.lift * step * moving;
  return [
    sign * (x - .03 * running - .042 * slide),
    y + lift - (data.sink ?? .072) * running + .065 * slide,
    z + swing + .045 * running + .035 * slide,
    sign * (dx - .13 * running), dy - .065 * running, dz + (data.tip ?? .085) * running,
  ];
}
export function carryPose(kind, phase, moving, running, slide = 0) {
  if (!Object.hasOwn(carries, kind)) return null;
  const data = carries[kind];
  const wave = Math.sin(phase), step = (1 - Math.cos(phase * 2)) / 2;
  return {
    r: carriedGrip(data, wave, step, moving, running, slide, 1),
    l: kind === 'dagger' ? carriedGrip(data, -wave, step, moving, running, slide, -1) : null,
  };
}

// ย่อลงเร็วให้เท้าหน้ารับแรง แล้วค่อยคืนสะโพกเมื่อความเร็วลดลง
export function slideAmount(progress) {
  const t = Math.max(0, Math.min(1, Math.min(progress / .22, (1 - progress) / .31)));
  return t * t * (3 - 2 * t);
}
