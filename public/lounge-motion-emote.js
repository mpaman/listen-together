// ท่าทั้งตัวที่ไม่ใช้อาวุธ: หมัด เตะ โดนตี ล้ม เต้น หัวเราะ รัก ฉลอง · เดิมใช้คลิปของโมเดลเก่า ตอนนี้คำนวณเองทั้งหมด
import { P, blend, blendRange, clamp, makePose, makeTrack, mix, poseOf, sampleTrack, smooth, standPose } from './lounge-motion-pose.js';
import { lyingPose } from './lounge-motion-rest.js';

const out = makePose(), base = standPose(), TAU = Math.PI * 2;
const near = (gs, a, b) => smooth(Math.min(gs.t / a, (gs.dur - gs.t) / b));
const track = (keys) => makeTrack(keys.map(([t, v]) => ({ t, v: poseOf(v) })));
const FIST = { Rax: 0, Ray: .3, Raz: 1, Lax: 0, Lay: .3, Laz: 1 };
const READY = { ...FIST, py: -.06, pyaw: -.35, cyaw: -.10, cpitch: .08, lx: .13, lz: .16, rx: -.17, rz: -.18, ryaw: -.4, Rx: -.24, Ry: 1.02, Rz: .30, Lx: .18, Ly: 1.06, Lz: .44, hyaw: .30 };
// เวลา 0 = เริ่ม 1 = จังหวะโดน 2 = จบ
const HITS = {
  punch: track([[0, READY], [.55, { ...READY, pyaw: -.55, cyaw: -.30, Rx: -.34, Ry: 1.00, Rz: .04, pz: -.05 }],
    [1, { ...READY, pyaw: .30, cyaw: .42, hyaw: -.45, pz: .12, cpitch: .16, Rx: -.10, Ry: 1.12, Rz: .74, Lx: .26, Ly: 1.02, Lz: .22, rpitch: .5, rz: -.24 }], [1.25, { ...READY, pyaw: .24, cyaw: .34, hyaw: -.38, pz: .10, Rx: -.12, Ry: 1.10, Rz: .66 }], [2, READY]]),
  punchb: track([[0, READY], [.5, { ...READY, pyaw: .10, cyaw: .28, hyaw: -.20, Lx: .40, Ly: .98, Lz: .10 }],
    [1, { ...READY, pyaw: -.60, cyaw: -.50, hyaw: .75, pz: .10, Lx: -.06, Ly: 1.12, Lz: .66, Rx: -.30, Ry: 1.0, Rz: .20 }], [1.25, { ...READY, pyaw: -.52, cyaw: -.42, hyaw: .65, pz: .08, Lx: -.02, Ly: 1.1, Lz: .58 }], [2, READY]]),
  kick: track([[0, READY], [.55, { ...READY, py: -.03, ppitch: .10, pyaw: -.2, rx: -.12, ry: .34, rz: .10, rpitch: .5, lx: .08, lz: .0, Rx: -.42, Rz: .10, Lx: .40, Lz: .30 }],
    [1, { ...READY, py: .0, pz: -.05, ppitch: -.34, cpitch: .16, pyaw: .30, cyaw: -.12, hpitch: .16, hyaw: -.15, rx: -.05, ry: .52, rz: .66, rpitch: -.75, lx: .07, lz: -.04, Rx: -.50, Ry: .92, Rz: -.10, Lx: .48, Ly: 1.05, Lz: .30 }],
    [1.3, { ...READY, py: -.02, ppitch: -.20, pyaw: .2, rx: -.08, ry: .36, rz: .34, rpitch: -.1, lx: .08, lz: -.02, Rx: -.44, Rz: .05, Lx: .42 }], [2, READY]]),
};
const beatTime = (gs) => {
  const hit = gs.hit ?? .4, p = clamp(gs.t / gs.dur);
  return p < hit ? p / hit : 1 + (p - hit) / (1 - hit);
};
const HURT = poseOf({ py: -.07, pz: -.10, ppitch: -.22, cpitch: .34, hpitch: .26, croll: .14, hroll: .12, pyaw: .2, lx: .15, lz: .14, rx: -.18, rz: -.26, rpitch: .35, Rx: -.36, Ry: .90, Rz: .34, Lx: .34, Ly: 1.00, Lz: .30, Rax: .3, Ray: .6, Raz: .7, Lax: -.3, Lay: .6, Laz: .7 });

function strike({ pose, gs, still }) {
  const k = near(gs, .08, .16), at = sampleTrack(HITS[gs.type] ?? HITS.punch, beatTime(gs), out);
  blendRange(pose, at, k * still, 'px', 'ryaw');
  blendRange(pose, at, k, 'cyaw', 'hroll');
  blendRange(pose, at, k, 'Rx', 'knee');
}
const full = (draw, a = .16, b = .24) => (ctx) => {
  out.set(base);
  draw(out, ctx.gs.t, ctx);
  const k = near(ctx.gs, a, b), legs = k * ctx.still;
  blendRange(ctx.pose, out, legs, 'px', 'ryaw');
  blendRange(ctx.pose, out, k, 'cyaw', 'hroll');
  blendRange(ctx.pose, out, k, 'Rx', 'knee');
};
const hand = (p, at, x, y, z, ax, ay, az) => { p[at] = x; p[at + 1] = y; p[at + 2] = z; p[at + 3] = ax; p[at + 4] = ay; p[at + 5] = az; };

export const EMOTES = {
  punch: strike, punchb: strike, kick: strike,
  jab: strike, slash: strike, stab: strike, slice: strike, chop: strike, hslice: strike, slam: strike,
  hit(ctx) {
    const { pose, gs, still } = ctx, k = Math.sin(Math.PI * clamp(gs.t / gs.dur) ** .5);
    blendRange(pose, HURT, k * still, 'px', 'ryaw');
    blendRange(pose, HURT, k, 'cyaw', 'knee');
  },
  // ล้มหงาย: โดนกระแทก เข่าอ่อน แล้วลงนอน ค้างไว้จนกว่าจะสั่งหยุด
  ko({ pose, gs, clock }) {
    const t = gs.t / Math.min(gs.dur, 1.1);
    blend(pose, HURT, smooth(t / .16) );
    const down = smooth((t - .14) / .56);
    if (down > 0) {
      out.set(lyingPose(clock));
      out[P.hyaw] = .30; out[P.Rx] = -.62; out[P.Rz] = -.62; out[P.Ry] = .02; out[P.Lx] = .60; out[P.Ly] = .02; out[P.Lz] = -.40; out[P.rx] = -.20; out[P.lx] = .20;
      blend(pose, out, down);
      pose[P.py] += .06 * Math.sin(Math.PI * clamp((t - .70) / .22)); // เด้งจากพื้นหนึ่งครั้ง
    }
  },
  dance: full((p, t, { gs, spin }) => {
    const b = t * TAU * 1.05, side = Math.sin(b), dip = Math.abs(Math.cos(b)), up = smooth(Math.sin(b * .5) * 2 + .5);
    p[P.px] = .07 * side; p[P.py] = -.10 * dip - .02; p[P.proll] = -.10 * side; p[P.pyaw] = .18 * side; p[P.croll] = .16 * side; p[P.cyaw] = -.14 * side; p[P.hroll] = -.12 * side; p[P.hpitch] = -.06;
    p[P.lx] = .20; p[P.rx] = -.20; p[P.ly] = .05 * Math.max(0, -side); p[P.ry] = .05 * Math.max(0, side); p[P.lyaw] = .3; p[P.ryaw] = -.3; p[P.knee] = .25;
    hand(p, P.Rx, -.52 - .06 * side, mix(.84, 1.62, up), .20 + .12 * dip, -.2, .9, .3);
    hand(p, P.Lx, .52 - .06 * side, mix(1.62, .84, up), .20 + .12 * dip, .2, .9, .3);
    p[P.elbowR] = p[P.elbowL] = 1.2;
    const turn = clamp((t / gs.dur - .55) / .30);
    spin.yaw = TAU * smooth(turn);
  }),
  laugh: full((p, t) => {
    const shake = Math.sin(t * 24), roll = Math.sin(t * 4);
    p[P.py] = -.07 + .012 * shake; p[P.ppitch] = .14 + .10 * roll; p[P.cpitch] = .20 + .14 * roll + .02 * shake; p[P.hpitch] = -.26 - .16 * roll; p[P.hroll] = .10 * roll; p[P.knee] = .15;
    p[P.lx] = .15; p[P.rx] = -.15;
    hand(p, P.Rx, -.10, .80 + .012 * shake, .27, .8, .1, .3); hand(p, P.Lx, .12, .74 + .012 * shake, .26, -.8, .1, .3);
    p[P.elbowR] = p[P.elbowL] = 1.3;
  }),
  // สองมือประกบเป็นหัวใจหน้าอก แล้วยื่นออกไป
  love: full((p, t) => {
    const out01 = smooth((t - .35) / .35), sway = Math.sin(t * 5);
    p[P.croll] = .10 * sway; p[P.hroll] = .16 * sway; p[P.px] = .02 * sway; p[P.hpitch] = .04; p[P.cpitch] = .05 * out01;
    hand(p, P.Rx, -.095, 1.06, .32 + .20 * out01, .75, .65, .1); hand(p, P.Lx, .095, 1.06, .32 + .20 * out01, -.75, .65, .1);
    p[P.elbowR] = p[P.elbowL] = 1.5;
  }),
  // กระโดดชูมือฉลอง
  party: full((p, t, { move, still }) => {
    const beat = (t * 1.9) % 1, air = Math.sin(Math.PI * clamp((beat - .22) / .6)), dip = beat < .22 ? Math.sin(Math.PI * beat / .22) : 0;
    move.y += .20 * air * still;
    p[P.py] = -.12 * dip; p[P.cpitch] = -.10 * air; p[P.hpitch] = -.12;
    p[P.lx] = .16; p[P.rx] = -.16; p[P.ly] = .07 * air; p[P.ry] = .07 * air; p[P.lpitch] = p[P.rpitch] = .55 * air; p[P.knee] = .2;
    const wave = Math.sin(t * 13) * .06;
    hand(p, P.Rx, -.52 + wave, 1.46 + .20 * air, .10, -.3, 1, .1); hand(p, P.Lx, .52 + wave, 1.46 + .20 * air, .10, .3, 1, .1);
    p[P.elbowR] = p[P.elbowL] = .9;
  }),
};
