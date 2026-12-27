// สร้างไอคอนทั้งเว็บจาก Phosphor (MIT) ลงใน public/index.html · รันใหม่เมื่อเพิ่มหรือเปลี่ยนไอคอน: node tools/make-icons.mjs
// ชื่อซ้าย = ชื่อที่โค้ดเรียก (#i-ชื่อ) · 'เส้น ทึบ' = ตัวหลังใช้ตอนเปิดอยู่ (--icon-off/--icon-on ใน player.css)
import { readFileSync, writeFileSync } from 'node:fs';

// วาดเอง ไม่แตะ: ลูกศรของชั้นเพลง · นั่งพื้น (Phosphor ไม่มีท่านี้) · จุดสามจุด (ของ Phosphor เล็กจนมองยาก)
const KEEP = new Set(['slide-left', 'slide-right', 'floor-sit', 'more']);
const ICONS = {
  settings: 'sliders-horizontal sliders-horizontal-fill', stretch: 'arrows-out-simple-bold', dropper: 'eyedropper', play: 'play-fill', pause: 'pause-fill', prev: 'rewind-fill', next: 'fast-forward-fill',
  clock: 'clock clock-fill', exit: 'sign-out', queue: 'list-bullets list-bullets-bold', sidebar: 'sidebar-simple', search: 'magnifying-glass magnifying-glass-bold', plus: 'plus', check: 'check-bold', help: 'question', keyboard: 'keyboard',
  hair: 'hair-dryer', skin: 'drop', mood: 'mask-happy', glasses: 'eyeglasses', wing: 'feather', shirt: 't-shirt', sword: 'sword', user: 'user', users: 'users users-fill', crown: 'crown-simple', trophy: 'trophy', alert: 'warning', robot: 'robot', target: 'target', eye: 'eye',
  theater: 'film-slate', float: 'picture-in-picture', expand: 'corners-out', shield: 'shield', roll: 'arrow-clockwise', run: 'person-simple-run', mouse: 'mouse', 'chevron-left': 'caret-left-bold', 'chevron-right': 'caret-right-bold', ban: 'prohibit', x: 'x', link: 'link-simple',
  volume: 'speaker-high-fill', 'volume-low': 'speaker-low-fill', 'volume-off': 'speaker-x-fill', stop: 'stop', repeat: 'repeat', bell: 'bell', 'bell-off': 'bell-slash', chat: 'chat-circle', mic: 'microphone', send: 'paper-plane-right', grip: 'dots-six-vertical-bold', game: 'game-controller',
  home: 'house house-fill', headphones: 'headphones', dice: 'dice-five', jump: 'arrow-fat-up', punch: 'hand-fist', sit: 'chair', lie: 'bed', hello: 'hand-palm', wave: 'hand-waving', note: 'music-note', laugh: 'smiley', heart: 'heart heart-fill', shuffle: 'shuffle shuffle-bold', repeat1: 'repeat-once repeat-once-bold', 'heart-on': 'heart-fill',
  library: 'playlist playlist-fill', image: 'image', up: 'caret-up-bold', down: 'caret-down-bold', star: 'star', sad: 'smiley-sad', angry: 'smiley-angry', drop: 'download-simple', spark: 'sparkle', flame: 'fire', video: 'monitor-play', disc: 'disc disc-fill', translate: 'translate', lyrics: 'microphone-stage',
  sunrise: 'sun-horizon', blossom: 'flower', leaf: 'leaf', snow: 'snowflake', sunset: 'sun-horizon-fill', map: 'map-trifold', sun: 'sun', 'w-cloud': 'cloud', 'w-rain': 'cloud-rain', 'w-storm': 'cloud-lightning', moon: 'moon', 'theme-auto': 'circle-half', minus: 'minus', locate: 'arrow-line-down',
};

const file = new URL('../public/index.html', import.meta.url);
const html = readFileSync(file, 'utf8');
const inPage = [...html.matchAll(/<symbol id="i-([\w-]+)"/g)].map((m) => m[1]);
const unmapped = inPage.filter((id) => !ICONS[id] && !KEEP.has(id));
const unused = Object.keys(ICONS).filter((id) => !inPage.includes(id));
if (unmapped.length || unused.length) throw new Error(`ไม่ตรงกับหน้าเว็บ · ไม่มีคู่: ${unmapped} · เกินมา: ${unused}`);

const names = [...new Set(Object.values(ICONS).flatMap((pair) => pair.split(' ')))];
const { icons } = await fetch(`https://api.iconify.design/ph.json?icons=${names.join(',')}`).then((res) => res.json());
const missing = names.filter((name) => !icons[name]);
if (missing.length) throw new Error(`Phosphor ไม่มี: ${missing}`);

const next = html.replace(/<symbol id="i-([\w-]+)"[^>]*>[\s\S]*?<\/symbol>/g, (old, id) => {
  if (KEEP.has(id)) return old;
  const [line, solid] = ICONS[id].split(' ').map((name) => icons[name].body);
  const body = solid ? `<g style="display:var(--icon-off,inline)">${line}</g><g style="display:var(--icon-on,none)">${solid}</g>` : line;
  return `<symbol id="i-${id}" viewBox="0 0 256 256">${body}</symbol>`;
});
writeFileSync(file, next);
console.log(`เปลี่ยน ${inPage.length - KEEP.size} ไอคอน`);
