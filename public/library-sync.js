// ซิงก์คลังเพลงและการตั้งค่ากับบัญชี
// รวมแบบเทียบสามทาง (สำเนาที่ซิงก์ครั้งล่าสุด / เครื่องนี้ / บัญชี) เพื่อแยก "เพิ่งเพิ่ม" ออกจาก "อีกเครื่องเอาออกแล้ว"

const HISTORY_LIMIT = 500;
const MAX_ROUNDS = 5;
// เก็บรายการแรกของแต่ละเพลง
export function uniqueSongs(songs) {
  const first = new Map();
  for (const song of songs) if (!first.has(song.videoId)) first.set(song.videoId, song);
  return [...first.values()];
}
const blank = () => ({ liked: [], lists: [], history: [], resume: null });

// jsonb เรียงคีย์ใหม่ทุกครั้ง เทียบข้อความตรง ๆ จะเห็นว่าต่างทั้งที่ข้อมูลเดียวกัน
function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join() + ']';
  if (!value || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort();
  return '{' + keys.map(key => JSON.stringify(key) + ':' + stable(value[key])).join() + '}';
}
export const same = (a, b) => stable(a) === stable(b);

function mergeItems(base, local, remote, idOf, { combine = (_b, l) => l, newFirst = false } = {}) {
  const maps = [base, local, remote].map(items => new Map(items.map(item => [idOf(item), item])));
  const [old, mine, theirs] = maps;
  const pick = id => {
    const [was, here, there] = maps.map(map => map.get(id));
    if (here && there) return combine(was, here, there);
    const only = here ?? there;
    // หายไปจากฝั่งหนึ่ง = ถูกลบ เว้นแต่อีกฝั่งเพิ่งแก้เนื้อหา
    return !was || !same(only, was) ? only : null;
  };
  // ฝั่งที่ไม่ได้แตะลำดับ ยอมใช้ลำดับของอีกฝั่ง
  const order = map => [...map.keys()].join('\n');
  const [first, second] = order(mine) === order(old) ? [theirs, mine] : [mine, theirs];
  const extra = [...second.keys()].filter(id => !first.has(id));
  const all = newFirst ? [...extra, ...first.keys()] : [...first.keys(), ...extra];
  return all.map(pick).filter(Boolean);
}

const byVideo = item => item.videoId;

// จำนวนครั้งมีแต่เพิ่ม → เครื่องที่นับได้มากกว่าถือว่าใหม่กว่า
function maxCounts(before, song) {
  const out = { ...before };
  for (const key of ['plays', 'skips']) if (song[key]) out[key] = Math.max(out[key] ?? 0, song[key]);
  return out;
}

function mergeLibrary(base, local, remote) {
  const was = base ?? blank();
  // เรียงใหม่สุดก่อน แล้วเหลือเพลงละหนึ่งรายการ
  const counts = new Map();
  for (const song of [...remote.history, ...local.history]) counts.set(song.videoId, maxCounts(counts.get(song.videoId), song));
  const history = uniqueSongs([...remote.history, ...local.history].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)))
    .map(song => ({ ...song, ...counts.get(song.videoId) }));
  const outside = (base && !same(local.outside, base.outside) ? local.outside : remote.outside) ?? local.outside;
  const keepLocal = base ? !same(local.resume, base.resume) : !remote.resume;
  return {
    liked: mergeItems(was.liked, local.liked, remote.liked, byVideo, { newFirst: true }),
    lists: mergeItems(was.lists, local.lists, remote.lists, list => list.name, {
      combine: (old, here, there) => ({ name: here.name, items: mergeItems(old?.items ?? [], here.items, there.items, byVideo) }),
    }),
    history: history.slice(0, HISTORY_LIMIT),
    resume: (keepLocal ? local.resume : remote.resume) ?? null,
    ...(outside?.length && { outside }),
  };
}

// ไม่มีสำเนาเดิม = เครื่องใหม่ของบัญชีนี้ → ค่าจากบัญชีชนะ ค่าที่บัญชียังไม่มีใช้ของเครื่อง
function mergePrefs(base, local, remote) {
  if (!base) return { ...local, ...remote };
  const changed = Object.entries(local).filter(([key, value]) => value !== base[key]);
  return { ...local, ...remote, ...Object.fromEntries(changed) };
}

export function mergeState(base, local, remote) {
  return {
    library: mergeLibrary(base?.library, local.library, { ...blank(), ...remote.library }),
    prefs: mergePrefs(base?.prefs, local.prefs, remote.prefs ?? {}),
  };
}

/** read/apply = ของในเครื่อง · request(method, body, options) = API · onBase = เก็บสำเนาที่ซิงก์แล้ว */
export function createLibrarySync({ read, apply, request, base = null, onBase = () => {}, onState = () => {}, delay = 3000, retry = 30000 }) {
  let pulled = false;
  let revision = 0;
  let timer = null;
  let running = null;
  let stopped = false;
  // คลังถูกแก้ในก้อนเดิมตลอด สำเนาจึงต้องแยกก้อน ไม่งั้นการแก้หลังบันทึกจะดูเหมือนซิงก์แล้วและหายตอนเปิดใหม่
  const setBase = next => { base = structuredClone(next); onBase(base); };

  async function pull() {
    const remote = await request('GET');
    const local = read();
    const merged = mergeState(base, local, remote);
    revision = remote.revision;
    pulled = true;
    if (!same(merged, local)) apply(merged);
    setBase({ library: { ...blank(), ...remote.library }, prefs: remote.prefs ?? {} });
  }

  async function cycle(options) {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (!pulled) await pull();
      const next = structuredClone(read()); // ตรึงค่าที่ส่งจริง เผื่อผู้ใช้แก้ระหว่างรอ
      if (same(next, base)) return;
      try {
        const saved = await request('PUT', { revision, ...next }, options);
        revision = saved.revision;
        setBase(next);
      } catch (error) {
        if (error.status !== 409) throw error;
        pulled = false; // อีกเครื่องบันทึกก่อน → ดึงมารวมแล้วลองใหม่
      }
    }
    throw new Error('มีการแก้จากหลายเครื่องพร้อมกัน');
  }

  function run(options) {
    clearTimeout(timer);
    if (stopped) return Promise.resolve();
    running ??= cycle(options).then(() => onState('saved'), error => {
      onState(error.status === 413 ? 'full' : 'error');
      // เซสชันหมดอายุหรือคลังใหญ่เกิน ลองซ้ำไปก็ไม่ผ่าน
      if (error.status === 401) stopped = true;
      else if (error.status !== 413) schedule(retry);
    }).finally(() => { running = null; });
    return running;
  }

  function schedule(wait = delay) {
    clearTimeout(timer);
    timer = setTimeout(run, wait);
    timer.unref?.();
  }

  return {
    run,
    /** ดึงของที่อีกเครื่องบันทึกไว้มารวม · รอรอบที่ค้างอยู่ก่อน ไม่งั้นรอบนั้นเขียนทับเลขรุ่น */
    async refresh() {
      await running;
      pulled = false;
      return run();
    },
    changed() { onState('saving'); schedule(); },
    clean: () => pulled && same(read(), base),
  };
}
