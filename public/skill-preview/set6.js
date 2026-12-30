// ตัวอย่างใช้เวลาจากกติกาจริงและแสดงผลหลักจากการกดครั้งเดียว
export function sixDemo({ A, B, at, pose, art, hurt, walk, place }) {
  const point = (z, x = 0) => ({ x, z });
  function play(key, s, cast) {
    cast();
    const send = (step, ev) => art(key, step, { ev, toWorld: (x, z) => ({ x, z }) });
    const later = (ms, fn) => at(ms + s.windup, fn);
    const state = (age, data) => later(age, () => send('state', { since: 0, age, left: s.life - age, ...data }));
    const hit = (ms, dmg) => later(ms, () => hurt(key, s, { dmg }));
    const target = point(B.pos.z);
    const clips = {
      bloodtrail() {
        const path = Array.from({ length: 6 }, (_, i) => point(target.z + i * .44, .37 * Math.sin(i)));
        hit(0, s.dmg);
        later(0, () => walk(B, path.at(-1), s.gatherMs));
        for (let i = 0; i < path.length; i++) state(i * 110, { path: path.slice(0, i + 1) });
        const go = s.gatherMs + s.warn;
        state(s.gatherMs, { path, go });
        later(go, () => walk(A, path.at(-2), 260));
        hit(go + 300, s.finish + path.length - 1);
      },
      blooddoll() {
        state(0, { at: point(1.1) });
        hit(0, s.dmg);
        later(s.tugMs, () => { send('kick', {}); walk(B, point(target.z + s.drag), 320); });
        state(s.tugMs, { at: point(1.1 + s.drag), kicks: 1 });
        hit(s.tugMs, s.tugDamage);
      },
      seesaw() {
        const board = { ends: [point(0), target], ry: 0 };
        state(0, { ...board, flip: { at: s.warn, side: 0 } });
        later(s.warn, () => {
          send('flip', { side: 0 });
          hurt(key, s, { dmg: s.dmg });
          walk(B, point(.86), s.launch, k => 1.6 * Math.sin(k * Math.PI));
        });
      },
      stillair() {
        const arrows = Array.from({ length: s.count }, (_, i) => {
          const ry = (i - (s.count - 1) / 2) * .54;
          return { ry, at: 0, from: point(0), ...point(2.1 * Math.cos(ry), 2.1 * Math.sin(ry)) };
        });
        state(0, { arrows, goal: target });
        state(s.readyMs, { arrows, release: s.readyMs, goal: target });
        hit(s.readyMs + s.warn + 250, s.dmg);
      },
      windstag() {
        const path = [];
        const stride = s.rideMs * s.speed / 1000;
        later(0, () => walk(A, point(stride), s.rideMs, k => k > .85 ? Math.sin((1 - k) * Math.PI / .3) * 1.38 : .91));
        for (let ms = 0; ms < s.life; ms += 60) {
          const z = ms < s.rideMs ? ms * s.speed / 1000 : stride + Math.min(1, (ms - s.rideMs) / s.dashMs) * s.reach;
          path.push(point(z));
          state(ms, { at: point(z), path: path.slice(-10), ry: 0, breaks: 0, dash: ms >= s.rideMs ? s.rideMs : 0 });
        }
        hit(Math.min(s.rideMs + 200, Math.round(target.z * 1000 / s.speed)), s.dmg);
      },
      timedebt() {
        const wound = 24;
        const sent = Math.min(s.cap, Math.ceil(wound * s.share));
        state(0, { owed: 0, sent: 0, paid: 0 });
        later(260, () => pose(B, 'cast', 180, 350));
        state(480, { owed: wound, sent: 0, paid: 0 });
        later(s.deferMs, () => send('transfer', {}));
        state(s.deferMs, { owed: wound - sent, sent, paid: 0 });
        hit(s.deferMs + 500, Math.ceil(sent / Math.floor(s.repay / 500)));
        for (let i = 1; i <= 4; i++) {
          const paid = Math.round((wound - sent) * i / 4);
          state(s.deferMs + i * 500, { owed: wound - sent - paid, sent, paid });
        }
      },
      timeloop() {
        const history = k => point(1.5 * k, 1.4 * Math.sin(Math.PI * k));
        for (let ms = 0; ms < s.life; ms += 75) {
          const lap = Number(ms >= s.lap), k = (ms - lap * s.lap) / s.lap;
          const past = lap ? [history(k)] : [];
          if (!lap) later(ms, () => place(A, history(k)));
          state(ms, { origin: point(0), past, lap });
        }
        later(s.lap + s.warn, () => send('echo', { index: 0 }));
        hit(s.lap + s.warn + 300, s.echo);
        hit(s.life, s.dmg);
      },
    };
    clips[key]();
    later(s.life, () => send('end', { reason: key === 'bloodtrail' ? 'stab' : 'burst' }));
    return s.life + s.windup;
  }
  return Object.fromEntries(['bloodtrail', 'blooddoll', 'seesaw', 'stillair', 'windstag', 'timedebt', 'timeloop'].map(key => [key, play]));
}
