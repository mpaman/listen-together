// ชื่อและชุดของบัญชี: เลือกค่าเริ่มต้น แล้วส่งการเปลี่ยนแปลงขึ้นบัญชีทีละคำขอ
// แยกจาก account.js เพื่อทดสอบลำดับการบันทึกได้โดยไม่ต้องเปิดหน้าเว็บ

const same = (a, b) => Boolean(a && b) && a.name === b.name && (a.avatar ?? null) === (b.avatar ?? null)
  && Object.keys({ ...a.look, ...b.look }).every(key => a.look?.[key] === b.look?.[key]);

// บัญชีใหม่ยังไม่มีชื่อกับชุด → ใช้ของที่แต่งไว้ในเครื่องนี้ต่อ ไม่สุ่มตัวใหม่ให้
export function startingProfile(member, device) {
  // ชุดของบัญชีมาทั้งตัว ไม่เติมช่องจากเครื่อง เพราะสองที่อาจเก็บคนละรุ่นกัน (ช่องที่ขาด cleanLook เติมให้)
  const saved = member.look && Object.keys(member.look).length;
  return { name: member.name || device.name, look: saved ? member.look : device.look };
}

export function createProfileSync({ saved, write, onState = () => {}, delay = 250 }) {
  let last = saved;
  let pending = null;
  let timer = null;
  let busy = false;
  let running = null;

  async function run() {
    clearTimeout(timer);
    if (!pending) return;
    const next = pending;
    pending = null;
    busy = true;
    let failed = false;
    try {
      await write(next, {});
      last = next;
    } catch {
      failed = true;
    }
    busy = false;
    // มีค่าใหม่กว่ารออยู่ → ส่งต่อเลย ไม่ต้องแจ้งผลของค่าเก่า
    if (pending) return run();
    onState(failed ? 'error' : 'saved');
  }

  function start() {
    if (!busy) running = run();
    return running;
  }

  return {
    push(profile) {
      if (!profile.name.trim()) return;
      if (!busy && same(profile, last)) {
        // เปลี่ยนแล้วเปลี่ยนกลับก่อนส่ง → ไม่เหลืออะไรต้องบันทึก
        clearTimeout(timer);
        pending = null;
        return onState('saved');
      }
      pending = profile;
      onState('saving');
      clearTimeout(timer);
      timer = setTimeout(start, delay);
    },
    // อีกเครื่องของบัญชีเดียวกันบันทึกไปแล้ว → จำไว้ ไม่งั้นเปลี่ยนกลับเป็นค่าเดิมจะถูกมองว่าไม่มีอะไรต้องส่ง
    seen(profile) { last = { ...last, ...profile }; },
    // ก่อนออกจากระบบ: รอชุดล่าสุดลงบัญชีให้จบ ไม่งั้นเซสชันหายไปก่อน
    settle: () => start(),
    // ปิดหน้าหรือสลับแอปบนมือถือ: ไม่รอคำขอก่อนหน้า เพราะหน้าอาจไม่ได้ทำงานต่อ
    flush() {
      clearTimeout(timer);
      if (!pending) return;
      const next = pending;
      pending = null;
      Promise.resolve(write(next, { keepalive: true })).then(() => {
        last = next;
        if (!pending) onState('saved');
      }, () => {
        pending ??= next;
        onState('error');
      });
    },
  };
}
