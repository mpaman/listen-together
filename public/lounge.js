import { createMap } from './lounge-map.js';
// ลาน 3D (voxel 8-bit): ทุกคนในห้องมีตัวละคร เดิน/วิ่ง/กระโดด/นั่ง/ต่อย/ทำท่า + แชทขึ้นบนหัว + เก็บของแต่งตัว
// แต่ละเครื่องคุมตัวละครของตัวเอง → ส่งตำแหน่งให้ server กระจาย (ตัวคนอื่นค่อยๆ เลื่อนตามให้ลื่น)
// ต่อย: เครื่องของ "คนที่โดน" เป็นคนเช็คว่าโดนไหม แล้วกระเด็นเอง (ไม่ต้องให้ server คำนวณ)
// ของในลาน: server เป็นคนวาง/ตัดสินว่าใครเก็บได้ เครื่องเราแค่บอกว่า "เดินทับชิ้นนี้แล้ว"
import { cameraFree, skyLand, ladderAt, ladderGrip, climbStep } from './sky-land.js';
import { victoryLift } from './sky-spectacle.js';
import { createStride, DASH_SPEED } from './sky-stride.js';
import { buildIslands } from './sky-islands.js';
import { createParkour } from './lounge-parkour.js';
import { createLink } from './sky-chain.js';
import { buildChain, createDuoView } from './sky-duo.js';
import { buildWingwright } from './lounge-wingwright.js';
import { createTracks } from './tracks.js';
import * as THREE from 'three';
import { ridingPose } from './duel-vfx.js';
import { gpuNameOf, isSoftwareGpu } from './gpu-check.js';
import { HEAD_TOP, SEAT_HIP } from './lounge-avatar.js';
import { createAvatar } from './lounge-model.js';
import { icon } from './icons.js';
import { createSpeech } from './speech.js';
import { TYPING_TTL_MS } from './typing.js';

// นั่งพื้น: สะโพกลงมาเหลือแค่ความหนาขา (~0.11 m) → ขาเหยียดวางราบกับพื้นพอดี
const FLOOR_SIT_DROP = 0.11 - SEAT_HIP;
import { animateItem, buildItem, ITEM_NAMES } from './lounge-items.js';
import { DEFAULT_MAP, isMap, SEATS } from './lounge-maps.js';
import { LIFT } from './climb-core.js';
import { captureClimb } from './climb-map.js';
import { mergeStatic, sleepWhenHidden } from './lounge-batch.js';
import { buildWorld, HALF_X, HALF_Z, pushOutOfBlocks } from './lounge-world.js';
import { boomLimit, clampPitch, clearAt, easeBoom, orbit as orbitView, PITCH_ARENA } from './lounge-orbit.js';
import { BLOCKS as ROOF_BLOCKS, ROOF, ROOF_CAMERA, roofLand } from './roof-land.js';
import { createMapView } from './roof-view.js';
import { buildRoof } from './roof-world.js';
import { AIR_STEP, blockedAt, cellAt, fishingSpot, groundAt, inWater, STEP_UP, supportAt, WATER_Y } from './lounge-terrain.js';
import { createDiveKey, createSwimHud, diveBlocked, SWIM_MOVE, swimStep } from './lounge-swim.js';
import { createUnderwater, swellAt } from './lounge-water.js';
import { bobberSpot, buildFishModel, buildPond } from './lounge-pond.js';
import { CAST_MS, cast, createFishing, FISH, logCatch, reel, tick as fishTick } from './lounge-fishing.js';
import { createFx } from './lounge-fx.js';
import { ARENA_SPEED, createDuel } from './lounge-duel.js';
import { dimScene } from './vfx/dim.js';
import { createCombatInput } from './lounge-lock.js';
import { createSleeper, SLEEP_AFTER_MS } from './lounge-sleep.js';
import { actionOf, keyOf, mouseSwapped } from './keybinds.js';
import { canFly, FLY, flyVy, glideMove, glideVy } from './lounge-glide.js';
import { createContacts } from './lounge-contact.js';
import { createSky } from './lounge-sky.js';
import { setSurfaceDetail, showSurface } from './lounge-surface.js';
import { FACE_TURN, turnToward } from './duel-steer.js';
import { createCameraPush } from './camera-push.js';
import { AUTO, createAutoTier, onSettings, setSettings, settings, TIERS } from './lounge-settings.js';

const WALK_SPEED = 3;
const RUN_SPEED = 5.2; // กด Shift ค้าง
const PERSONAL_SPACE = 0.55; // ใกล้กันกว่านี้จะถูกผลักออกเบาๆ ไม่ให้ซ้อนกัน
const POSE_SEND_MS = 75; // ~13 ครั้ง/วิ (server ให้ไม่เกิน 15) → ตัวคนอื่นขยับลื่นขึ้น
const PUNCH_RANGE = 1.6;
const PUNCH_CONE = Math.cos((55 * Math.PI) / 180);
const KNOCKBACK = 2.2;
const EMOTE_MS = 2200;
const SNAP_DIST = 4;
const PICK_DIST = 1; // เดินเข้าใกล้ของเท่านี้ = เก็บ
const PICK_RETRY_MS = 800; // server ปฏิเสธ (อีกคนเก็บไปก่อน) → ไม่ส่งซ้ำรัวๆ
const RUN_FOV_KICK = 5; // วิ่งแล้วมุมกล้องกว้างขึ้นนิดๆ ให้รู้สึกเร็ว
const BASE_FOV = 40;
const SKY = 0x2b2747; // สีก่อน lounge-sky.js วาดเฟรมแรก (จากนั้นตามเวลา/อากาศจริง)
// จังหวะไฟ/ลำโพง/โยกตัว: YouTube ไม่ให้อ่านเสียงจริง → ใช้จังหวะคงที่ 120 BPM (เพลงป็อปส่วนใหญ่อยู่แถวนี้)
// นับจากนาฬิกาเครื่อง ทุกตัวในฟลอร์จึงโยกพร้อมกัน แต่ไม่ได้ตรงบีตเพลงเป๊ะ
const BEAT_MS = 500;
// ซูมกล้อง: 1 = ระยะเดิม · น้อย = ใกล้ · มาก = ถอยเห็นทั้งลาน
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 2;
const ZOOM_STEP = 1.15;
const LOOK_AHEAD = 1.5;
// กระโดดจริง (มีแรงโน้มถ่วง): สูงสุด ≈ v²/2g ≈ 1.3 m → ขึ้นบล็อกสูง 2 ขั้น (1 m) ได้ แต่ 3 ขั้นต้องหาทางอ้อม
const GRAVITY = 22;
const LOOSE_GRIP = 1.2; // ห้อยโซ่หรือเพิ่งโดนกระแทกในด่าน: คุมทิศได้นิดเดียว จึงแกว่งต่อเองได้
const SNAP_DOWN = 0.3; // เดินลงลาดต่ำกว่านี้ต่อเฟรม = ยังติดพื้น
const JUMP_SPEED = 7.6;
const COYOTE_MS = 120; // เพิ่งเดินตกขอบไปแป๊บเดียว ยังกดกระโดดได้ (กันรู้สึกว่ากดแล้วไม่ติด)
const STUCK_MS = 600; // แตะพื้นให้เดินแต่ติดหน้าผานานเท่านี้ → เลิกเดิน ไม่ดันกำแพงค้าง
// หมุนกล้อง (ลาก): yaw = หมุนรอบตัว · pitch = มุมก้ม (ค่าเดิม ≈ 55° จากแนวราบ)
const ORBIT_SPEED = 0.008;
const orbitSpeed = () => ORBIT_SPEED * (settings().sens / 100);
const TAP_SLOP = 8; // px ที่นิ้ว/เมาส์ขยับได้แล้วยังนับเป็น "แตะ" (เกินนี้ = ลาก)
const SWIPE_TURN = 0.004; // ปัดสองนิ้วข้างๆ 1 px = หมุนกล้องเท่านี้ (rad)
const PRESS_MS = 150; // กดนิ่งนานเท่านี้ = ตั้งใจกดค้าง (ชาร์จ) ไม่ใช่กำลังจะลาก
const LOOK_SPEED = 0.0028; // ล็อกเมาส์ในลานประลอง: ขยับเมาส์ 1 px = หมุนกล้องเท่านี้ (rad)
const desktopQuery = matchMedia('(hover: hover) and (pointer: fine)');
const PITCH_DEFAULT = Math.atan2(12, 8.5);
const ROOF_PITCH = 0.29;
const ROOF_CAM_SCALE = 0.86; // พื้นที่เล็กกว่าลานเดิม กล้องใกล้ขึ้นจะไม่เห็นขอบตึกกินครึ่งจอ
const CAM_DIST = Math.hypot(12, 8.5);
const CAM_CLEARANCE = 0.8; // กล้องอยู่สูงกว่าพื้นใต้มันอย่างน้อยเท่านี้ (ไม่มุดเข้าภูเขา)
const LOCAL_SHADOW_RADIUS = 27;
const LOUNGE_SHADOW_RADIUS = 62;
const ROOF_SHADOW_RADIUS = 17; // ดาดฟ้าเล็กกว่ามาก กรอบแคบ เงาจึงคมกว่าลานเดิม
// จอ MV บนเวที = เต็มบอร์ดทั้งผืน (16:9 เท่ากับ PlaneGeometry ของ buildScreen) · เดิมบอร์ด 4:1 MV อยู่กลาง เหลือที่ว่างสองข้าง Man ว่าไม่สมดุล (11-29)
// กรอบ/ผนัง/ไฟประดับใน lounge-world.js buildStage อิงขนาดนี้ ถ้าแก้ต้องแก้คู่กัน
// ขอบบนต้องไม่เกิน ~2.95: ยืนกลางฟลอร์เต้น (z 0.6) กล้องเห็นผนังได้แค่ y ≈ 3.0 · ล้นขอบ = MV ถูกถอดจากจอ (quadInside) → ขยายลงล่าง/ออกข้างแทน
const MV = { halfW: 2.222, y0: 0.45, y1: 2.95, z: -6.24 };

// อีโมตบนหัว = ไอคอน SVG ชุดเดียวกับปุ่มอีโมต (Man 11-29 ไม่เอา emoji: แต่ละเครื่องวาดไม่เหมือนกัน + ดูเป็นงาน AI) · สีอยู่ใน style.css [data-emote]
export const EMOTES = { wave: 'wave', dance: 'note', laugh: 'laugh', love: 'heart', party: 'star', cry: 'sad', clap: 'spark', angry: 'angry', hit: 'spark' };

const clampX = (x) => Math.max(-HALF_X, Math.min(HALF_X, x));
const clampZ = (z) => Math.max(-HALF_Z, Math.min(HALF_Z, z));
const angleLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// จอบนเวที: ชื่อเพลงตอนไม่มีวิดีโอ เขียนลง canvas ความละเอียดเท่าจอจริง ตัวหนังสือจึงคมเมื่อเดินเข้าไปใกล้
function buildScreen(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const w = MV.halfW * 2;
  const h = MV.y1 - MV.y0;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.set(0, (MV.y0 + MV.y1) / 2, MV.z - 0.02);
  scene.add(screen);
  // รูโปร่งใสตรงจอ (Man 12-04: MV ลอยบังตัวละครที่ยืนหน้าจอ) — ตัวเล่น YouTube ย้ายไปอยู่ "ใต้" canvas แล้ว
  // ตรงนี้เขียน alpha = 0 ลง canvas → เห็นวิดีโอข้างล่างทะลุขึ้นมา · ของที่อยู่หน้าจอวาดทีหลังด้วย depth test เลยบังวิดีโอได้ตามจริง
  // transparent + NoBlending: ต้องเป็น transparent ไม่งั้น three บังคับ alpha = 1 ให้วัตถุทึบ · ไม่ผสมสี = ทับเป็น 0 จริงๆ
  // หดขอบเข้า 1% ให้วิดีโอ (ขนาดเต็มจอ) ล้นรูเล็กน้อย ไม่เห็นพื้นหลังหน้าเว็บตามขอบตอนปัดเศษพิกเซล
  const hole = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.99, h * 0.99),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: THREE.NoBlending, fog: false }),
  );
  hole.position.set(0, (MV.y0 + MV.y1) / 2, MV.z - 0.015);
  hole.visible = false;
  scene.add(hole);

  // mv = มีวิดีโอวางทับเต็มจออยู่ → ทาพื้นมืดไว้เฉยๆ (โผล่ให้เห็นแค่ตอนวิดีโอยังโหลด)
  function draw(title, isPlaying, mv = false) {
    hole.visible = mv;
    const ctx = canvas.getContext('2d'), { width: W, height: H } = canvas;
    if (mv) {
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(0, 0, W, H);
      texture.needsUpdate = true;
      return;
    }
    const back = ctx.createLinearGradient(0, 0, W, H);
    for (const [at, color] of isPlaying ? [[0, '#2b2036'], [1, '#6a3a35']] : [[0, '#161823'], [1, '#2b2a3b']]) back.addColorStop(at, color);
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
    // แผ่นเสียงครึ่งแผ่นโผล่จากขอบขวา ร่องแผ่นรับแสงเป็นเสี้ยว
    const cx = W * 0.86, cy = H * 0.5, R = H * 0.43;
    ctx.fillStyle = '#0d0b10';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    for (let r = R * 0.4; r < R * 0.97; r += 5) { ctx.strokeStyle = `rgba(255,255,255,${0.035 + 0.03 * Math.sin(r * 0.21)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
    for (const turn of [-0.75, 2.4]) { ctx.fillStyle = 'rgba(255,240,220,.07)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 0.97, turn - 0.16, turn + 0.16); ctx.fill(); }
    ctx.fillStyle = isPlaying ? '#e2572f' : '#7d3a2c';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.34, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0e4d2';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.035, 0, 7); ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isPlaying ? '#ffbf73' : '#a9acc0';
    ctx.font = '600 40px "Kanit", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(isPlaying ? 'กำลังเล่น' : title ? 'พักเพลง' : 'ยังไม่มีเพลง', 84, H * 0.4);
    ctx.fillStyle = '#fffaf2';
    ctx.font = '600 66px "Kanit", "IBM Plex Sans Thai", sans-serif';
    let text = title ?? 'ค้นเพลงแล้วกด + เพื่อเริ่ม';
    while (ctx.measureText(text).width > W * 0.6 && text.length > 1) text = `${text.slice(0, -2)}…`;
    ctx.fillText(text, 84, H * 0.53);
    texture.needsUpdate = true;
  }
  draw(null, false);
  return draw;
}

// ---------- ป้ายชื่อ / bubble / emoji บนหัว (HTML ทับ canvas จะได้ใช้ฟอนต์ไทยสวยๆ) ----------
// bot = NPC/หุ่นซ้อม → ไอคอนหุ่นยนต์หน้าชื่อ
function createTag(layer, name, isMe, bot = false) {
  const tag = document.createElement('div');
  tag.className = `lounge-tag${isMe ? ' is-me' : ''}`;
  const speech = createSpeech();
  const emote = document.createElement('div');
  emote.className = 'lounge-emote';
  emote.hidden = true;
  const label = document.createElement('div');
  label.className = 'lounge-name';
  const crown = document.createElement('span'); // มงกุฎ + จำนวนชนะ (ซ่อนถ้ายังไม่เคยชนะ)
  crown.className = 'lounge-crown';
  crown.hidden = true;
  const nameText = document.createTextNode(isMe ? `${name} (คุณ)` : name);
  const typing = document.createElement('span'); // จุดเด้งท้ายชื่อตอนกำลังพิมพ์
  typing.className = 'lounge-typing';
  typing.hidden = true;
  typing.append(...[0, 1, 2].map(() => document.createElement('i')));
  label.append(crown, ...(bot ? [icon('robot', 'icon lounge-bot-ico')] : []), nameText, typing);
  // ตอนสู้: ไอคอนอาชีพหน้าชื่อ + หลอดเลือดเล็ก + ไอคอนสถานะเหนือป้าย (ซ่อนในลานฟังเพลง)
  const face = document.createElement('span');
  face.className = 'lounge-face';
  face.hidden = true;
  const mini = document.createElement('span');
  mini.className = 'lounge-mini';
  mini.hidden = true;
  mini.append(document.createElement('i'));
  // หลอดไม้ตายใต้หลอดเลือด: เต็มแล้วเรืองทอง คู่ต่อสู้เห็นบนตัวเลยไม่ต้องละสายตาไปมุมจอ
  const ult = document.createElement('span');
  ult.className = 'lounge-mini is-ult';
  ult.hidden = true;
  ult.append(document.createElement('i'));
  const states = document.createElement('div');
  states.className = 'lounge-states';
  states.hidden = true;
  label.prepend(face);
  const bars = document.createElement('span');
  bars.className = 'lounge-bars';
  bars.hidden = true;
  bars.append(mini, ult);
  label.append(bars);
  tag.append(speech.node, emote, states, label);
  // ความสูงป้ายใต้คำพูด วัดเมื่อขนาดเปลี่ยนเท่านั้น ลูปวาดจะได้ไม่ต้องอ่าน DOM ทุกเฟรม
  let below = 0;
  const sizes = new ResizeObserver(() => { below = tag.offsetHeight - speech.node.offsetHeight; });
  sizes.observe(tag);
  const fightKey = {};
  layer.append(tag);
  const timers = {};
  // content = ข้อความ หรือ element (ไอคอน)
  const flash = (node, key, content, ms) => {
    if (typeof content === 'string') node.textContent = content;
    else node.replaceChildren(content);
    node.hidden = false;
    node.classList.remove('is-pop');
    void node.offsetWidth; // รีสตาร์ทแอนิเมชันเด้ง
    node.classList.add('is-pop');
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => (node.hidden = true), ms);
  };
  return {
    node: tag,
    say: speech.say,
    setTyping: (on) => {
      typing.hidden = !on;
      clearTimeout(timers.typing);
      if (on) timers.typing = setTimeout(() => (typing.hidden = true), TYPING_TTL_MS);
    },
    // คนยืนชิดขอบจอ คำพูดต้องไม่ตกขอบ
    place: (x, y, width) => {
      const down = speech.place(x, y, below, width);
      tag.style.transform = `translate(${x}px, ${y + down}px)`;
    },
    emote: (type) => {
      if (!EMOTES[type]) return;
      emote.dataset.emote = type;
      flash(emote, 'emote', icon(EMOTES[type], 'icon lounge-emote-ico'), EMOTE_MS);
    },
    // fight = { color, icon, pct, ult, states } (HTML ไอคอนจากโค้ดเราเอง) · null = กลับเป็นป้ายในลานฟังเพลง · เรียกทุกเฟรมได้ แตะ DOM เฉพาะตอนเปลี่ยน
    setFight: (fight) => {
      const set = (key, value, apply) => {
        if (fightKey[key] === value) return;
        fightKey[key] = value;
        apply();
      };
      set('on', Boolean(fight), () => {
        tag.classList.toggle('is-fight', Boolean(fight));
        face.hidden = mini.hidden = bars.hidden = !fight;
      });
      set('states', fight?.states ?? '', () => {
        states.innerHTML = fight?.states ?? '';
        states.hidden = !fight?.states;
      });
      set('ult', fight?.ult?.toFixed(2) ?? '', () => {
        ult.hidden = !Number.isFinite(fight?.ult);
        if (ult.hidden) return;
        ult.firstChild.style.transform = `scaleX(${fight.ult})`;
        ult.classList.toggle('is-full', fight.ult >= 1);
      });
      if (!fight) return;
      set('icon', fight.icon, () => (face.innerHTML = fight.icon));
      set('color', fight.color, () => face.style.setProperty('--c', fight.color));
      set('pct', fight.pct.toFixed(3), () => {
        mini.firstChild.style.transform = `scaleX(${fight.pct})`;
        mini.classList.toggle('is-low', fight.pct <= 0.3);
      });
    },
    rename: (next) => (nameText.data = isMe ? `${next} (คุณ)` : next),
    setWins: (n) => {
      crown.hidden = !(n > 0);
      crown.replaceChildren(...(n > 0 ? [icon('crown', 'icon lounge-crown-ico'), String(n)] : []));
      crown.title = n > 0 ? `ชนะการประลอง ${n} ครั้ง` : '';
    },
    remove: () => {
      Object.values(timers).forEach(clearTimeout);
      speech.clear();
      sizes.disconnect();
      tag.remove();
    },
  };
}

// เบราว์เซอร์วาดด้วย CPU ไหม (ดูจากชื่อการ์ดจอ) · ใช้ canvas ชั่วคราว แล้วคืน context ทันที (เบราว์เซอร์จำกัดจำนวน context)
function probeSoftwareGpu() {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') ?? probe.getContext('webgl');
  if (!gl) return true;
  const soft = isSoftwareGpu(gpuNameOf(gl));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return soft;
}

export function createLounge(container, { socket, onPose, onGesture, onNotice, onPick, onDrop, onScreenQuad, onDuelPose, onDuelAttack, onDuelSkill, onDuelCharge, onDuelAct, onDuelPracticeWeapon, onDuelWatch, onRest, serverNow = Date.now }) {
  const canvas = container.querySelector('canvas');
  const layer = container.querySelector('.lounge-layer');
  // เบราว์เซอร์ใช้ CPU วาดแทนการ์ดจอ (ปิดการเร่งด้วยการ์ดจอไว้) → ปิดเงา (วาดฉากซ้ำอีกรอบ กินเครื่องสุด) + ลดความละเอียด + ไม่ลบรอยหยัก + บอกวิธีแก้
  // ต้องรู้ก่อนสร้าง renderer เพราะ antialias ตั้งได้ตอนสร้าง context เท่านั้น → ส่องชื่อการ์ดจอจาก context ชั่วคราวแล้วทิ้ง
  const softwareGpu = probeSoftwareGpu();
  // ลบรอยหยักขอบ (MSAA): Man 11-29 "ภาพยังดูเป็น pixel ทั้งที่ปรับสุดแล้ว" · ความละเอียดเต็มจออยู่แล้ว ที่แตกคือขอบเป็นขั้นบันได
  // คุณภาพ: เลือกเองไว้ = ใช้ตามนั้น · อัตโนมัติ = เริ่มคมสุด (มือถือเริ่มกลาง · CPU วาดเริ่มต่ำสุด) แล้วลดเองถ้าช้า
  const autoStart = softwareGpu ? 0 : matchMedia('(pointer: coarse)').matches ? 2 : TIERS.length - 1;
  const tierOf = (label) => TIERS.findIndex((t) => t.label === label);
  const startTier = settings().quality === AUTO ? autoStart : tierOf(settings().quality);
  // alpha: true ให้เจาะรูจอ MV ได้ (ดู buildScreen) · ฉากมีสีท้องฟ้าเต็มจออยู่แล้ว ส่วนอื่นยังทึบเหมือนเดิม
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !softwareGpu && startTier >= 2, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !softwareGpu;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // เงาขอบนุ่ม (เดิม Basic ขอบแข็ง เป็นฟันเลื่อยตามพื้น)
  if (softwareGpu) {
    setTimeout(() => onNotice('เบราว์เซอร์วาดภาพด้วย CPU (ปิดการเร่งด้วยการ์ดจออยู่) เกมจะกระตุก · Chrome: Settings › System › เปิด "Use graphics acceleration when available" แล้วเปิด Chrome ใหม่', 'alert'), 1500);
  }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 26, 46);
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.1, 600);

  const mapView = createMapView(container, camera, () => {
    if (!inLounge() || duel.inArena() || duel.watching() || tracks.open() || !me()) return false;
    releaseKeys();
    walkTo = null;
    marker.visible = false;
    me().vel.x = me().vel.z = 0;
    return true;
  });

  // แสงสะท้อนจากพื้นสีเขียวดิน (เดิมม่วงแดง) → ด้านที่หันลงของเนิน/ต้นไม้เป็นเงาโทนธรรมชาติ ไม่ม่วงหม่น
  const hemi = new THREE.HemisphereLight(0xc7d6ff, 0x4a5a32, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); // 1024 กว้าง 32 m = เงาหยาบ ขอบเป็นขั้น
  // พื้นผืนเดียวเป็น DoubleSide → หน้าที่หันหาแดดก็ลงเงาด้วย เกิดลายเส้นเงาเฉียงทั่วพื้น (shadow acne) · ดันเงาออกตาม normal นิดเดียวแก้ได้
  sun.shadow.normalBias = 0.03;
  const shadowCamera = sun.shadow.camera;
  Object.assign(shadowCamera, { left: -LOCAL_SHADOW_RADIUS, right: LOCAL_SHADOW_RADIUS, top: LOCAL_SHADOW_RADIUS, bottom: -LOCAL_SHADOW_RADIUS, near: 1, far: 140 });
  scene.add(sun, sun.target);

  setSurfaceDetail(!softwareGpu); // ลายผิวคิดต่อพิกเซล · CPU วาดไม่ไหว → ต้องตั้งก่อนสร้างฉาก
  const mapRoot = new THREE.Group();
  scene.add(mapRoot);
  const { landscape, updateSeason, floor, seatHits, speakers, blocks, lamps, chill } = buildWorld(mapRoot, { renderer, camera, sun, softwareGpu });
  const scenery = [...mapRoot.children]; // ของที่เพิ่มหลังจากนี้ (เบ็ด ด่านปีก ร้านช่าง) มีเจ้าของคอยขยับเอง
  sleepWhenHidden(mapRoot);
  // จอหนังกับของที่วางบนพื้นใช้ร่วมกันทุกแมพ จึงแยกจากฉากของแมพ
  const sharedRoot = new THREE.Group();
  scene.add(sharedRoot);
  const drawScreen = buildScreen(sharedRoot);
  const fx = createFx(scene);
  const contacts = createContacts(scene); // เงาสัมผัสใต้เท้า
  let champion = null; // { name, wins, look } จาก server · null = ยังไม่มีใครชนะคนจริง
  scene.add(landscape.sky); // สองแมพใช้ฟ้าผืนเดียวกัน จึงต้องไม่หายไปพร้อมลาน
  const pond = buildPond(mapRoot, fx); // สะพาน/ปลาว่าย/ปลากระโดด + สายเบ็ดของทุกคน
  // พื้นที่ตัวเราเดินอยู่: ลานฟังเพลง (ภูเขา/บันได) หรือลานประลอง (พื้นเรียบ + เสา) · ฟิสิกส์/กล้องเรียกผ่าน land เสมอ
  const LOUNGE_LAND = {
    clampX, clampZ, supportAt, groundAt, blockedAt,
    push: (x, z, y, skip) => pushOutOfBlocks(blocks, x, z, y, skip),
    dust: null, // null = ดูสีจากชนิดพื้น (dustColor)
  };
  const ROOF_LAND = { ...roofLand, push: (x, z, y, skip) => pushOutOfBlocks(ROOF_BLOCKS, x, z, y, skip) };
  let mapId = 'park';
  let pickedSeason = null; // null = ตามเทศกาล
  let roof = null; // สร้างตอนใช้ครั้งแรก ห้องที่อยู่ลานเดิมไม่ต้องเสียแรงสร้าง
  let home = LOUNGE_LAND; // พื้นของแมพที่ห้องใช้อยู่ กลับมาที่นี่หลังออกจากลานประลองหรือด่านบนเมฆ
  let land = home;
  let skyMap;
  let skyRunner;
  let chainMate = null; // คนที่ผูกโซ่อยู่ในด่านบนเมฆกับเรา
  let savedView;
  const inSky = () => land === skyLand;
  const inLounge = () => land === home;
  const inPark = () => land === LOUNGE_LAND; // ว่ายน้ำ ตกปลา และโรงช่างปีกมีเฉพาะลานเดิม
  const wading = (entry) => inPark() && inWater(entry.pos.x, entry.pos.z, entry.viewY);
  // ---------- ว่ายน้ำ (ฟิสิกส์อยู่ lounge-swim.js · ภาพใต้น้ำอยู่ lounge-water.js) ----------
  const underwater = createUnderwater(scene, container);
  const diveKey = createDiveKey();
  const swimHud = createSwimHud(container, { onLeap: () => gesture('jump'), touch: () => coarse.matches });
  let diveView = 0; // 0 = กล้องปกติ 1 = กล้องตามใต้น้ำ
  function swimFrame(entry, dt, now) {
    const input = { up: flyHeld || swimHud.held.up, down: diveKey(Boolean(entry.swim), running) || swimHud.held.down };
    const next = inPark() && !entry.fly && !entry.glide ? swimStep({ x: entry.pos.x, y: entry.pos.y, z: entry.pos.z, vy: entry.vy, swim: entry.swim }, input, dt) : null;
    if (!next) {
      entry.swim = null;
      return false;
    }
    if (next.swim === 'dive' && entry.swim !== 'dive') {
      splash(entry.pos.x, entry.pos.z, true);
      underwater.breathe(entry.pos.x, entry.pos.y + 1.2, entry.pos.z, 12);
    } else if (next.swim === 'surface' && !entry.swim && entry.vy < -2.5) splash(entry.pos.x, entry.pos.z, true);
    entry.swim = next.swim;
    entry.pos.y = next.y;
    entry.vy = next.vy;
    entry.grounded = true;
    entry.groundedAt = now;
    return true;
  }
  const swimSpeed = (entry) => (entry.swim === 'dive' ? SWIM_MOVE.dive : SWIM_MOVE.surface);
  let duel = null; // สร้างหลังฟังก์ชันคุมตัวละครพร้อมแล้ว (ด้านล่าง)
  let shakeT = 0; // กล้องสั่นตอนโดนตี (วินาทีที่เหลือ)
  const camPush = createCameraPush(); // กล้องถูกแรงตีดันไปตามทิศที่โดน
  let stopT = 0; // hit-stop: ท่าทาง/อนุภาคเกือบหยุดตอนตีเข้า (วินาทีที่เหลือ)
  const HIT_STOP_SPEED = 0.06; // ระหว่างค้าง เดินเวลาแค่ 6% (ไม่หยุดสนิท ภาพจะได้ไม่ดูเหมือนเกมค้าง)
  let music = false;
  let screenTitle = null;
  let mvOn = false; // ตัวเล่น YouTube วางทับจอเวทีอยู่ไหม (app.js บอกผ่าน setMv)
  let zoom = 1;

  let dragged = false; // เคยลากหมุนกล้องแล้ว (เลิกขึ้นคำใบ้)
  let camYaw = 0;
  let camPitch = PITCH_DEFAULT;
  // ดาดฟ้ามองต่ำกว่า ให้เห็นเส้นขอบเมืองหลังจอ
  const pitchOf = () => (inLounge() && mapId === 'roof' ? ROOF_PITCH : PITCH_DEFAULT);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const sky = createSky({ scene, container, sun, hemi, lamps, softwareGpu, reducedMotion, serverNow });

  const avatars = new Map(); // id → { av, tag, name, pos, ry, target, sit, speed, vel, vy, viewY, lastDrop }
  let myId = null;
  let winsByName = {}; // ชื่อ → จำนวนชนะการประลอง (server นับตามชื่อ) → มงกุฎบนหัว
  function applyCrown(entry) {
    const n = winsByName[entry.name] ?? 0;
    entry.av.setCrown(n);
    entry.tag.setWins(n);
  }
  function setChampion(next) {
    champion = next?.name ? next : null;
  }
  function setWins(map) {
    winsByName = { ...(map ?? {}) };
    for (const entry of avatars.values()) applyCrown(entry);
  }

  // ---------- จัดการตัวละคร ----------
  function add({ id, name, look, pose, held, bot = false }) {
    remove(id);
    const av = createAvatar(look);
    av.setHeld(held ?? null);
    const isMe = id === myId;
    // client เก่าไม่ส่ง y มา → ยืนบนพื้นตรงนั้น
    const y = Number.isFinite(pose.y) ? pose.y : home.supportAt(pose.x, pose.z);
    const entry = {
      av,
      look, // ร่างเงาในลานประลองใช้หน้าตาเดียวกับเจ้าของ
      tag: createTag(layer, name, isMe, bot),
      name,
      pos: new THREE.Vector3(pose.x, y, pose.z),
      ry: pose.ry,
      target: { x: pose.x, y, z: pose.z, ry: pose.ry },
      sit: pose.sit ?? null,
      rest: pose.rest ?? null, // ท่าค้าง: 'sit' นั่งพื้น / 'lie' นอน / 'hello' โบกมือทักทาย / 'sneak' ย่อง · null = ยืนปกติ
      speed: 0,
      vel: { x: 0, z: 0 }, // ความเร็วจริง (m/s) ของเรา — ค่อยๆ เร่ง/ชะลอ ไม่ได้เริ่ม-หยุดทันที
      vy: 0, // ความเร็วแนวดิ่ง (กระโดด/ตก)
      viewY: y, // ความสูงที่วาดจริง — ขึ้นบันไดแล้วค่อยๆ ยกตัว ไม่กระตุกทีละขั้น
      groundedAt: performance.now(),
      grounded: true,
      stuckSince: null,
      glide: pose.glide === true, // กางปีกร่อนอยู่ (ตัวเรา: คิดเอง · คนอื่น: มากับ pose)
      fly: pose.fly === true, // กำลังบินด้วยปีกในล็อบบี้
      swim: pose.swim ?? null, // null | 'surface' | 'dive'
      fish: pose.fish === true, // กำลังตกปลา (ถือคันเบ็ด ทุ่นลอยในสระ)
      fishAt: performance.now() - CAST_MS, // เริ่มเหวี่ยงเบ็ดเมื่อไหร่ (ทำท่าทุ่นลอยไปตกน้ำ) · เข้าห้องมาเจอคนตกอยู่ = ทุ่นอยู่ในน้ำแล้ว
    };
    av.root.position.copy(entry.pos);
    scene.add(av.root);
    entry.contact = contacts.actor();
    avatars.set(id, entry);
    applyCrown(entry);
    if (isMe) snapCamera();
  }

  function remove(id) {
    const entry = avatars.get(id);
    if (!entry) return;
    entry.av.root.removeFromParent(); // คู่ผูกโซ่อยู่ในฉากบนเมฆ ไม่ใช่ฉากลาน
    scene.remove(entry.contact);
    entry.tag.remove();
    entry.av.dispose(); // ออกห้องหรือต่อใหม่บ่อย ๆ ถ้าไม่คืน การ์ดจอจะเก็บปีกและชุดเก่าไว้ทุกตัว
    pond.removeLine(id);
    avatars.delete(id);
  }

  const me = () => avatars.get(myId);

  // ---------- ของบนพื้น ----------
  const ground = new Map(); // id → { group, kind, x, z }
  const pickTriedAt = new Map();
  // ของที่เพิ่งหล่นตรงเท้าเรา (กดวาง/สลับของ) → ไม่เก็บจนกว่าจะเดินออกห่าง ไม่งั้นเก็บกลับทันที/สลับวนไม่จบ
  const ignoreUntilAway = new Set();
  const AWAY_DIST = PICK_DIST + 0.6;

  function setItems(list) {
    const entry = me();
    for (const item of list) {
      if (ground.has(item.id) || !entry) continue;
      if (Math.hypot(item.x - entry.pos.x, item.z - entry.pos.z) < AWAY_DIST) ignoreUntilAway.add(item.id);
    }
    const keep = new Set(list.map((item) => item.id));
    for (const [id, item] of ground) {
      if (keep.has(id)) continue;
      sharedRoot.remove(item.group);
      ground.delete(id);
      ignoreUntilAway.delete(id);
      pickTriedAt.delete(id);
    }
    for (const { id, kind, x, z } of list) {
      if (ground.has(id)) continue;
      const group = new THREE.Group();
      const model = buildItem(kind);
      model.rotation.z = model.userData.upright ? 0 : 0.6; // ของยาวเอียงนิดๆ ให้ดูเป็นของดรอป
      group.add(model);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 4, 1),
        new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.7, depthWrite: false }),
      );
      glow.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      glow.position.y = -0.33;
      group.add(glow);
      const base = home.groundAt(x, z); // ของเกิดบนภูเขาได้ → ลอยเหนือพื้นตรงนั้น
      group.position.set(x, base + 0.35, z);
      group.userData.seed = id;
      sharedRoot.add(group);
      ground.set(id, { group, kind, x, z, base });
    }
  }

  function animateGround(now) {
    const t = now / 1000;
    for (const item of ground.values()) {
      const s = item.group.userData.seed;
      item.group.position.y = item.base + 0.4 + Math.sin(t * 2.4 + s) * 0.08;
      item.group.rotation.y = t * 1.4 + s;
      animateItem(item.group.children[0], t);
    }
  }

  // เดินทับของ → บอก server (server เช็คระยะเองอีกที)
  function checkPickup(now) {
    const entry = me();
    if (!entry || entry.sit !== null || duel?.inArena()) return; // อยู่ในลานประลอง = ของลานฟังเพลงไม่เกี่ยว
    for (const [id, item] of ground) {
      const dist = Math.hypot(item.x - entry.pos.x, item.z - entry.pos.z);
      if (ignoreUntilAway.has(id)) {
        if (dist > AWAY_DIST) ignoreUntilAway.delete(id); // เดินออกไปแล้ว → กลับมาเก็บได้
        continue;
      }
      if (dist > PICK_DIST) continue;
      if (Math.abs(item.base - entry.pos.y) > 1.2) continue; // ของอยู่บนหน้าผาเหนือหัว/ใต้เท้า = ยังไม่ถึง
      if (now - (pickTriedAt.get(id) ?? -Infinity) < PICK_RETRY_MS) continue;
      pickTriedAt.set(id, now);
      onPick?.(id);
    }
  }

  function setHeld(id, kind) {
    const entry = avatars.get(id);
    if (!entry) return;
    entry.av.setHeld(kind);
    if (id === myId && kind) onNotice(`ได้${ITEM_NAMES[kind] ?? 'ของ'}แล้ว! กด G เพื่อวาง`);
  }

  function dropHeld() {
    if (me()?.av.held() && !duel?.watching()) onDrop?.();
  }

  // ---------- คุมตัวเอง ----------
  const keys = new Set();
  let running = false; // กด Shift ค้าง
  let walkTo = null; // { x, z, seat? }
  let lastSent = '';
  let lastSendAt = 0;
  let hitCooldownUntil = 0;

  function poseOf(entry) {
    return { x: entry.pos.x, y: entry.pos.y, z: entry.pos.z, ry: entry.ry, sit: entry.sit, rest: entry.rest, glide: entry.glide, fly: entry.fly, fish: entry.fish, swim: entry.swim };
  }

  function sendPose(now, force = false) {
    if (inSky()) return;
    const entry = me();
    if (!entry || (!force && now - lastSendAt < POSE_SEND_MS)) return;
    if (duel?.inArena()) return sendDuelPose(entry, now);
    const pose = poseOf(entry);
    const key = `${pose.x.toFixed(2)},${pose.y.toFixed(2)},${pose.z.toFixed(2)},${pose.ry.toFixed(2)},${pose.sit},${pose.rest},${pose.glide},${pose.fly},${pose.fish},${pose.swim}`;
    if (key === lastSent) return;
    lastSent = key;
    lastSendAt = now;
    onPose(pose);
  }

  // ในลานประลอง: ส่งพิกัดในลาน (server ส่งต่อให้คู่ต่อสู้คนเดียว)
  let lastDuelSent = '';
  function sendDuelPose(entry, now) {
    const steer = duel.rideAim();
    const { x, z } = duel.toLocal(entry.pos.x, entry.pos.z);
    const pose = { x, y: entry.pos.y, z, ry: entry.ry, rest: entry.rest, steer };
    const key = `${x.toFixed(2)},${pose.y.toFixed(2)},${z.toFixed(2)},${pose.ry.toFixed(2)},${pose.rest},${pose.steer ?? ""}`;
    if (key === lastDuelSent) return;
    lastDuelSent = key;
    lastSendAt = now;
    onDuelPose?.(pose);
  }

  const seatTaken = (index) => [...avatars.entries()].some(([id, e]) => id !== myId && e.sit === index);

  // ท่าค้าง (นั่งพื้น/นอน/โบกมือทักทาย ตรงไหนก็ได้): กดครั้งแรก = ทำค้างไว้ · กดซ้ำ = เลิก · กดท่าอื่น = เปลี่ยนท่า
  // เดิน/กระโดด/นั่งโซฟา = เลิกท่าเอง (ไม่งั้นตัวนอนไถลไปตามพื้น)
  // ในลานประลองก็นั่ง/นอนได้ (Man ขอ 11-29: ยั่วคู่ต่อสู้) — ตี/กลิ้ง/ดื่มยา/โดนตี = ลุกเอง (ดู standUp ใน ctx ของ duel)
  function setRest(kind) {
    const entry = me();
    if (!entry || duel?.watching() || duel?.downed()) return;
    if (entry.sit !== null) standUp();
    const now = entry.rest === 'sneak' ? 'sit' : entry.rest; // กดนั่งซ้ำตอนย่อง = ยืนขึ้น
    entry.rest = now === kind ? null : kind;
    entry.vel.x = entry.vel.z = 0;
    walkTo = null;
    sendPose(performance.now(), true);
    onRest?.(entry.rest);
  }
  // เดินขณะนั่งพื้น = ย่องไปโดยไม่ลุก หยุดเดินแล้วยังหมอบค้าง · ในลานประลองลุกขึ้นสู้เหมือนเดิม
  const SNEAK_SPEED = 1.35;
  function sneakOrStand(entry) {
    const low = entry.rest === 'sit' || entry.rest === 'sneak';
    if (!low || !inLounge() || duel?.inArena() || entry.swim || entry.fly || entry.glide) return clearRest(entry);
    if (entry.rest === 'sneak') return;
    entry.rest = 'sneak';
    sendPose(performance.now(), true);
    onRest?.('sneak');
  }
  function clearRest(entry) {
    if (!entry.rest) return;
    entry.rest = null;
    sendPose(performance.now(), true);
    onRest?.(null);
  }

  function sitOn(index) {
    const entry = me();
    if (!entry) return;
    clearRest(entry);
    if (seatTaken(index)) return onNotice('ที่นั่งนี้มีคนนั่งแล้ว');
    const seat = SEATS[index];
    entry.sit = index;
    entry.pos.set(seat.x, seat.y, seat.z);
    entry.ry = seat.ry;
    entry.vel.x = entry.vel.z = 0;
    entry.vy = 0;
    walkTo = null;
    sendPose(performance.now(), true);
  }

  function standUp() {
    const entry = me();
    if (!entry || entry.sit === null) return;
    const seat = SEATS[entry.sit];
    entry.sit = null;
    const x = home.clampX(seat.exit?.x ?? seat.x + Math.sin(seat.ry) * 0.9);
    const z = home.clampZ(seat.exit?.z ?? seat.z + Math.cos(seat.ry) * 0.9);
    entry.pos.set(x, home.supportAt(x, z), z);
    sendPose(performance.now(), true);
  }

  function nearestFreeSeat() {
    const entry = me();
    let best = null;
    SEATS.forEach((seat, index) => {
      if (seat.map !== mapId || seatTaken(index)) return;
      const d = Math.hypot(seat.x - entry.pos.x, seat.z - entry.pos.z);
      if (!best || d < best.d) best = { index, d };
    });
    return best;
  }

  const tracks = createTracks(container, scene, renderer, socket, () => me() && inLounge() && !duel.inArena() && !duel.watching(), onNotice);
  function toggleSit() {
    if (inSky()) return;
    const entry = me();
    if (!entry) return;
    if (duel?.inArena() || duel?.watching()) return; // ในลานประลองไม่มีที่นั่ง (ปุ่มท่าสู้จัดการใน duel.key แล้ว)
    if (fishingAction(entry)) return; // ริมน้ำ/ปลายสะพาน: E = เหวี่ยงเบ็ด / ดึงเบ็ด
    if (entry.sit !== null) return standUp();
    const best = nearestFreeSeat();
    if (!best) return onNotice('ที่นั่งเต็มหมดแล้ว');
    const seat = SEATS[best.index];
    walkTo = { x: seat.x, z: seat.z, seat: best.index };
  }

  // ---------- ตกปลา (ตัวเรา) ----------
  let fishing = createFishing();
  let castPos = null; // ยืนเหวี่ยงเบ็ดตรงไหน · เดินออก = เลิกตก
  let atSpotBefore = false;
  let caught = null; // ปลาที่ชูโชว์เหนือหัว { mesh, left }
  const FISH_BOOK_KEY = 'lounge-fish-book';
  const TIER_TEXT = { rare: ' (หายาก!)', legend: ' (ระดับตำนาน!!)' };

  function loadBook() {
    try {
      return JSON.parse(localStorage.getItem(FISH_BOOK_KEY) ?? '{}') ?? {};
    } catch {
      return {}; // ค่าเสีย/โหมดส่วนตัว → เริ่มสมุดใหม่
    }
  }
  function saveBook(book) {
    try {
      localStorage.setItem(FISH_BOOK_KEY, JSON.stringify(book));
    } catch {
      // จำไม่ได้ก็ไม่เป็นไร
    }
  }

  function setFishing(entry, on) {
    entry.fish = on;
    if (on) entry.fishAt = performance.now();
    sendPose(performance.now(), true);
  }
  function stopFishing(entry) {
    if (fishing.phase === 'idle') return;
    fishing = createFishing();
    setFishing(entry, false);
  }

  // E ตอนยืนริมน้ำ: ยังไม่ตก = เหวี่ยงเบ็ด · ตกอยู่ = ดึงเบ็ด (ทุ่นจมอยู่ = ได้ปลา) · คืน true ถ้าจัดการแล้ว
  function fishingAction(entry) {
    const now = performance.now();
    if (fishing.phase === 'idle') {
      if (!inPark() || entry.sit !== null || !entry.grounded || !fishingSpot(entry.pos.x, entry.pos.z)) return false;
      clearRest(entry);
      walkTo = null;
      fishing = cast(fishing, now);
      castPos = { x: entry.pos.x, z: entry.pos.z };
      entry.ry = bobberSpot(entry.pos.x, entry.pos.z).ry; // หันหน้าลงน้ำ
      setFishing(entry, true);
      return true;
    }
    const { state, fish } = reel(fishing, now);
    fishing = state;
    setFishing(entry, false);
    if (fish) landFish(entry, fish);
    else onNotice('เก็บเบ็ดแล้ว (ปลายังไม่กิน)');
    return true;
  }

  function landFish(entry, fish) {
    const res = logCatch(loadBook(), fish);
    saveBook(res.book);
    const spot = bobberSpot(entry.pos.x, entry.pos.z);
    pond.splash(spot.x, spot.z, true);
    let extra = '';
    if (res.isNew) extra = ' · ชนิดใหม่!';
    else if (res.isRecord) extra = ' · ตัวใหญ่สุดที่เคยได้!';
    const count = `สะสม ${Object.keys(res.book).length}/${FISH.length} ชนิด`;
    onNotice(fish.kind === 'boot' ? `ได้รองเท้าบูทเก่า... ลองใหม่นะ (${count})` : `ได้${fish.name} ${fish.size} ซม.${TIER_TEXT[fish.tier] ?? ''}${extra} (${count})`);
    gesture(fish.kind === 'boot' ? 'cry' : 'party'); // คนอื่นเห็นท่าดีใจ/ร้องไห้ด้วย
    if (caught) scene.remove(caught.mesh);
    const mesh = buildFishModel(fish.kind);
    mesh.scale.setScalar(1.6 + Math.min(1, fish.size / 90));
    scene.add(mesh);
    caught = { mesh, left: 2.6 };
    if (fish.tier === 'rare' || fish.tier === 'legend') fx.spark(entry.pos.x, entry.viewY + 2.3, entry.pos.z, { n: 20, speed: 4, hex: fish.tier === 'legend' ? 0x2ce8f5 : 0xfee761 });
  }

  // ทุกเฟรม: ปลากิน/ปลาหลุด · เดินออก/กระโดด = เลิกตก · บอกวิธีตกครั้งแรกที่เดินมาถึงริมน้ำ · ชูปลาโชว์
  function updateFishing(dt, now) {
    const entry = me();
    if (!entry) return;
    if (fishing.phase !== 'idle') {
      const moved = Math.hypot(entry.pos.x - castPos.x, entry.pos.z - castPos.z) > 0.2;
      if (moved || !entry.grounded || entry.sit !== null || duel?.inArena()) stopFishing(entry);
      else {
        const { state, event } = fishTick(fishing, now);
        fishing = state;
        if (event === 'bite') onNotice('ปลากินเบ็ด! กด E เร็ว!');
        else if (event === 'escape') onNotice('ปลาหลุดไปแล้ว รอตัวต่อไป...');
      }
    }
    const atSpot = inPark() && fishing.phase === 'idle' && entry.grounded && !duel?.inArena() && !duel?.watching() && fishingSpot(entry.pos.x, entry.pos.z);
    if (atSpot && !atSpotBefore) onNotice('ริมน้ำ: กด E (หรือปุ่มนั่ง) เพื่อตกปลา');
    atSpotBefore = atSpot;
    if (caught) {
      caught.left -= dt;
      caught.mesh.position.set(entry.pos.x, entry.viewY + 2.35 + Math.sin(caught.left * 6) * 0.05, entry.pos.z);
      caught.mesh.rotation.set(0, caught.left * 2.2, 0.35);
      if (caught.left <= 0) {
        scene.remove(caught.mesh);
        caught = null;
      }
    }
  }

  // คันเบ็ด + สาย + ทุ่นของทุกคน (ตัวเรา: ทุ่นจมตอนปลากิน · คนอื่น: เห็นแค่ลอยรอ)
  const _tipPos = new THREE.Vector3();
  function drawFishing(id, entry, now) {
    const on = entry.fish && !duel.hides(id);
    const tip = entry.av.setRod(on);
    if (!on || !tip) return pond.hideLine(id);
    tip.getWorldPosition(_tipPos);
    const since = now - entry.fishAt;
    let state = since < CAST_MS ? 'cast' : 'wait';
    if (id === myId && fishing.phase === 'bite') state = 'bite';
    pond.drawLine(id, _tipPos, bobberSpot(entry.pos.x, entry.pos.z), state, Math.min(1, since / CAST_MS), now / 1000);
  }

  // ท่าของตัวเอง: เล่นทันทีที่เครื่องเรา แล้วบอกคนอื่น
  // ลานปกติใช้สิทธิ์กระโดดครั้งเดียว เฉพาะบนเมฆที่ดีดตัวกลางอากาศได้อีกครั้ง
  const stride = createStride();
  function jump(entry) {
    if (inSky() && (ladderAt(entry.pos.x,entry.pos.z,entry.pos.y) || parkour.hanging())) return false; // ห้อยโซ่: ปุ่มกระโดดค้าง = ปีน
    if (entry.sit !== null) standUp();
    clearRest(entry);
    stopFishing(entry);
    if (entry.fly) { // กดระหว่างบิน = ตีปีกพุ่งขึ้น (จอสัมผัสกดค้างไม่ได้ ใช้แตะรัวแทน)
      entry.vy = Math.max(entry.vy, FLY.rise);
      return false;
    }
    if (entry.swim === 'dive') return false; // ใต้น้ำ Space ค้าง = ว่ายขึ้น ไม่ใช่กระโดด
    const canLaunch = performance.now() - entry.groundedAt <= COYOTE_MS;
    if (inSky()) {
      if (!parkour.active()) return false;
      const vy = stride.leap(parkour.jump(JUMP_SPEED), canLaunch);
      if (!vy) return false;
      entry.vy = vy;
      entry.grounded = false;
    } else {
      if (!canLaunch) return toggleGlide(entry);
      entry.vy = entry.swim ? SWIM_MOVE.leap : JUMP_SPEED;
    }
    if (entry.swim) splash(entry.pos.x, entry.pos.z, true);
    entry.swim = null;
    entry.groundedAt = -Infinity;
    return true;
  }

  // จำกัดการบินไว้ที่ล็อบบี้ เพื่อให้ด่าน Parkour และลานประลองยังใช้การเคลื่อนที่เดิม
  const isFlyer = () => canFly({
    wing: me()?.av.wing(),
    inLobby: inLounge() && !inSky() && !duel?.inArena() && !duel?.watching(),
  });
  let flyHeld = false;
  const coarse = matchMedia('(pointer: coarse)');
  let wingHintAt = -Infinity;

  function startFlight(entry, ground, now) {
    entry.glide = false;
    entry.fly = true;
    entry.vy = Math.max(entry.vy, 2.5);
    fx.ring(entry.pos.x, ground + 0.05, entry.pos.z, { hex: trailColor(entry), radius: 1.4, life: 0.45 });
    fx.spark(entry.pos.x, entry.pos.y + 0.9, entry.pos.z, { n: 14, speed: 5, hex: trailColor(entry) });
    sendPose(now, true);
  }

  // แตะซ้ำกลางอากาศยังใช้กางปีกได้เหมือนเดิม โดยเฉพาะจอสัมผัส
  function toggleGlide(entry) {
    if (!inLounge() || inSky() || duel?.inArena() || duel?.watching()) return false;
    const now = performance.now();
    const ground = floorUnder(entry.pos.x, entry.pos.z, entry.pos.y);
    if (isFlyer()) {
      if (!entry.fly && entry.pos.y - ground >= .3) startFlight(entry, ground, now);
    } else if (now - wingHintAt > 4000) {
      wingHintAt = now;
      onNotice('เลือกและสวมปีกในเมนูแต่งตัวเพื่อบินในล็อบบี้');
    }
    return false;
  }

  const trailColor = entry => entry.av.wing()?.trail ?? 0xfee761;
  let flyerBefore = false;
  function noticeFlyer() {
    if (!me()) return;
    const now = isFlyer();
    if (now && !flyerBefore) onNotice('สวมปีกแล้ว · Space ค้างบินขึ้น · Shift ลง');
    flyerBefore = now;
  }

  function gesture(type) {
    if (mapView.active()) return;
    const entry = me();
    if (!entry || duel?.watching() || duel?.downed()) return;
    if (duel?.inArena()) {
      if (type === 'punch') return duel.attack(); // F ในลาน = ใช้อาวุธที่ถือ (server ตัดสินว่าโดนไหม)
      if (type !== 'jump') return; // อีโมตปิดในลาน (ไม่ให้กดผิดแล้วยืนนิ่งให้โดนตี)
      if (!duel.canJump()) return; // มึน/ลอย/ขาถูกตรึง
    }
    if (type === 'jump' && !jump(entry)) return;
    entry.av.play(type);
    if (EMOTES[type]) entry.tag.emote(type);
    if (!inSky()) onGesture(type);
  }

  // คนอื่นต่อย → เช็คว่าเราอยู่ข้างหน้าเขาในระยะไหม → โดนก็กระเด็น
  function checkPunched(attacker) {
    if (inSky() || tracks.open()) return;
    const entry = me();
    if (!entry || duel?.watching() || performance.now() < hitCooldownUntil) return;
    const dx = entry.pos.x - attacker.pos.x;
    const dz = entry.pos.z - attacker.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > PUNCH_RANGE || dist < 0.01 || Math.abs(entry.pos.y - attacker.pos.y) > 1) return;
    const facing = (Math.sin(attacker.ry) * dx + Math.cos(attacker.ry) * dz) / dist;
    if (facing < PUNCH_CONE) return;
    hitCooldownUntil = performance.now() + 800;
    if (entry.sit !== null) standUp();
    walkTo = null;
    entry.vel.x = entry.vel.z = 0;
    // กระเด็นไปเท่าที่ไปได้ (ข้างหลังเป็นหน้าผา = กระเด็นสั้นลง ไม่ทะลุภูเขา) + เด้งลอยขึ้นนิดนึง
    for (const k of [1, 0.6, 0.3]) {
      const nx = land.clampX(entry.pos.x + (dx / dist) * KNOCKBACK * k);
      const nz = land.clampZ(entry.pos.z + (dz / dist) * KNOCKBACK * k);
      if (land.blockedAt(nx, nz, entry.pos.y)) continue;
      entry.pos.x = nx;
      entry.pos.z = nz;
      break;
    }
    entry.vy = Math.max(entry.vy, 3);
    entry.ry = Math.atan2(-dx, -dz); // หันกลับไปมองคนต่อย
    gesture('hit');
    entry.tag.say('โอ๊ย!', { alone: true });
    sendPose(performance.now(), true);
  }

  // วงกลมบนพื้นตรงจุดที่แตะ
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.32, 4, 1),
    new THREE.MeshBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  marker.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  marker.visible = false;
  scene.add(marker);

  // ทิศจากปุ่ม เทียบกับมุมกล้อง (W = เดินเข้าไปในจอเสมอ ไม่ว่าหมุนกล้องไปทางไหน)
  const chart = createMap(container, landscape, blocks, find => {
    const entry = me();
    if (!entry || duel.inArena() || duel.watching() || inSky()) return;
    if (entry.sit !== null) standUp();
    if (entry.fish) stopFishing(entry);
    const route = find(entry.pos);
    if (!route) return onNotice('หาทางเดินไม่ได้ ลองขยับออกจากสิ่งกีดขวาง');
    walkTo = route.length ? { ...route.shift(), route } : null;
  });

  function keyDirection() {
    let kx = 0;
    let kz = 0;
    // keys เก็บชื่อท่า (up/down/left/right) ไม่ใช่ปุ่ม → เปลี่ยนปุ่มเดินในหน้าตั้งค่าได้
    if (keys.has('left')) kx -= 1;
    if (keys.has('right')) kx += 1;
    if (keys.has('up')) kz -= 1;
    if (keys.has('down')) kz += 1;
    const c = Math.cos(camYaw);
    const s = Math.sin(camYaw);
    return [kx * c + kz * s, -kx * s + kz * c];
  }

  // ทิศที่อยากไป (จากคีย์บอร์ด หรือจุดที่แตะ) + ความเร็วสูงสุดที่อยากได้
  function desiredMove(entry) {
    if (mapView.active()) return { dx: 0, dz: 0, want: 0 };
    if (inSky() && !parkour.active()) return { dx:0, dz:0, want:0 };
    if (inSky() && (guiding || dashHeld)) {
      const next = parkour.next(); // แท่นขยับและมีสะพานโค้ง จุดหมายจึงต้องถามใหม่ทุกเฟรม
      const dx = next.x - entry.pos.x, dz = next.z - entry.pos.z;
      return { dx, dz, want: Math.min(RUN_SPEED, Math.hypot(dx, dz) * 6) };
    }
    const [kx, kz] = keyDirection();
    if (kx || kz) {
      walkTo = null;
      if (entry.sit !== null) standUp();
      sneakOrStand(entry);
      if (entry.rest === 'sneak') return { dx: kx, dz: kz, want: SNEAK_SPEED };
      if (duel?.inArena()) return { dx: kx, dz: kz, want: ARENA_SPEED * duel.moveScale() };
      return { dx: kx, dz: kz, want: running ? RUN_SPEED : WALK_SPEED };
    }
    if (!walkTo) return { dx: 0, dz: 0, want: 0 };
    if (entry.sit !== null) standUp();
    if (walkTo.seat === undefined) sneakOrStand(entry);
    else clearRest(entry);
    while (walkTo.route?.length && Math.hypot(walkTo.x - entry.pos.x, walkTo.z - entry.pos.z) < 0.2) {
      Object.assign(walkTo, walkTo.route.shift());
    }
    const dx = walkTo.x - entry.pos.x;
    const dz = walkTo.z - entry.pos.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.14) {
      const seat = walkTo.seat;
      walkTo = null;
      if (seat !== undefined) sitOn(seat);
      return { dx: 0, dz: 0, want: 0 };
    }
    // ใกล้ถึงแล้วค่อยๆ ชะลอ (ไม่หยุดกึก) แต่ไม่ช้าจนคลาน
    // ในลาน: มึน/ตรึง/ช้า มีผลกับการแตะเดินด้วย (เดิมแตะพื้นหนีได้)
    return { dx, dz, want: (entry.rest === 'sneak' ? SNEAK_SPEED : WALK_SPEED) * Math.min(1, Math.max(0.3, left / (walkTo.route?.length ? 0.42 : 0.9))) * (duel?.inArena() ? duel.moveScale() : 1) };
  }

  // ขยับไปตามความเร็ว แล้วดันออกจากของแข็ง/ตัวคนอื่น
  // ผนังภูเขาสูงเกินก้าว: ลองไปทั้งสองแกนก่อน ไม่ได้ค่อยไถไปตามผนังทีละแกน (ไม่หยุดกึกตอนเดินเฉียง)
  const stepOf = (entry) => (entry.grounded ? STEP_UP : AIR_STEP);
  function slideTerrain(entry, nx, nz) {
    const y = entry.pos.y;
    const step = stepOf(entry);
    const blocked = entry.swim === 'dive' ? diveBlocked : land.blockedAt;
    if (!blocked(nx, nz, y, step)) return [nx, nz];
    if (!blocked(nx, entry.pos.z, y, step)) return [nx, entry.pos.z];
    if (!blocked(entry.pos.x, nz, y, step)) return [entry.pos.x, nz];
    return [entry.pos.x, entry.pos.z];
  }

  // ---------- ขึ้นไปยืนบนของ ----------
  const liftOf = (entry) => (entry.grounded ? LIFT : AIR_STEP);
  function floorUnder(x, z, y, lift = LIFT) {
    if (inSky()) return land.supportAt(x, z, y, lift === LIFT ? STEP_UP : lift);
    return Math.max(land.supportAt(x, z), land.climb?.surfaceAt(x, z, y, lift) ?? -Infinity);
  }
  function pushAside(entry, x, z) {
    const { climb } = land, { y } = entry.pos, lift = liftOf(entry);
    if (!climb || entry.swim) return land.push(x, z, y);
    const [sx, sz] = climb.slide(entry.pos, x, z, lift);
    return land.push(sx, sz, y, (block, bx, bz) => climb.clears(block, bx, bz, y, lift));
  }
  // วัดใหม่เมื่อเปลี่ยนแมพหรือหิมะลง (มีต้นคริสต์มาสและตุ๊กตาเพิ่ม) · รอฉากนิ่งก่อนเพื่อไม่ถ่วงตอนเปิดเกม
  const CLIMB_WAIT_MS = 900;
  let climbKey = '', climbDue = 0, climbBusy = false;
  function refreshClimb(season, now) {
    const key = mapId + (mapId === 'park' && season === 'snow' ? ':snow' : '');
    if (key !== climbKey) {
      climbKey = key;
      climbDue = now + CLIMB_WAIT_MS;
    }
    if (!climbDue || now < climbDue || climbBusy || land !== home) return;
    climbDue = 0;
    climbBusy = true;
    const target = home, park = mapId === 'park';
    const bounds = park ? { x0: -HALF_X, x1: HALF_X, z0: -HALF_Z, z1: HALF_Z } : ROOF;
    captureClimb(renderer, [park ? mapRoot : roof.root], bounds, target.supportAt, park ? floor : [])
      .then((climb) => { target.climb = climb; })
      .catch((err) => console.warn('วัดความสูงของในแมพไม่ได้ เดินได้เฉพาะพื้น', err))
      .finally(() => { climbBusy = false; });
  }

  function moveBy(entry, vx, vz, dt) {
    const [mx,mz] = inSky() ? climbStep(entry.pos,vx,vz,dt) : [vx*dt,vz*dt];
    let [nx, nz] = slideTerrain(entry, land.clampX(entry.pos.x + mx), land.clampZ(entry.pos.z + mz));
    if (walkTo?.seat === undefined) [nx, nz] = pushAside(entry, nx, nz); // เดินไปนั่ง = ผ่านโซฟาได้
    for (const [id, other] of avatars) {
      if (inSky() || id === myId || other.sit !== null || tracks.seats.has(id) || duel?.hides(id)) continue;
      const ox = nx - other.pos.x;
      const oz = nz - other.pos.z;
      const od = Math.hypot(ox, oz);
      if (od < PERSONAL_SPACE && od > 1e-4) {
        nx += (ox / od) * (PERSONAL_SPACE - od) * 0.5;
        nz += (oz / od) * (PERSONAL_SPACE - od) * 0.5;
      }
    }
    nx = land.clampX(nx);
    nz = land.clampZ(nz);
    if ((entry.swim === 'dive' ? diveBlocked : land.blockedAt)(nx, nz, entry.pos.y, stepOf(entry))) return; // โดนต้นไม้/คนอื่นดันเข้าผนัง → อยู่ที่เดิม
    entry.pos.x = nx;
    entry.pos.z = nz;
  }

  // แรงโน้มถ่วง + ยืนบนพื้นที่สูงที่สุดใต้เท้า · เดินขึ้นขั้นเตี้ย = ยกตัวขึ้นทันที (ภาพค่อยๆ ยกใน viewY)
  function updateVertical(entry, dt, now) {
    if (entry.sit !== null) {
      entry.glide = false;
      entry.vy = 0;
      entry.pos.y = SEATS[entry.sit].y;
      entry.groundedAt = now;
      entry.grounded = true;
      return;
    }
    if (swimFrame(entry, dt, now)) return;
    const canTakeOff = isFlyer();
    if (!canTakeOff) entry.fly = entry.glide = false;
    // กำลังพุ่งขึ้น = ยังไม่จับขอบ ไม่งั้นท่ากระโดดหยุดกลางคัน
    const floorY = floorUnder(entry.pos.x, entry.pos.z, entry.pos.y, entry.vy > 0 ? 0 : liftOf(entry));
    if (canTakeOff && flyHeld && !entry.fly && entry.vy > 0 && entry.pos.y - floorY >= .3) {
      startFlight(entry, floorY, now);
    }
    const wasGrounded = entry.grounded;
    if (entry.hangUntil) {
      // กระโดดฟัน: ค้างอยู่ = ไม่ตก · หมดค้าง = ตั้งความเร็วให้ถึงพื้นพอดีใน diveSec (คิดแรงโน้มถ่วงที่ยังดึงอยู่ด้วย)
      if (now < entry.hangUntil) {
        entry.vy = 0;
        return;
      }
      const t = entry.diveSec;
      entry.vy = Math.min(-0.5, -Math.max(0, entry.pos.y - floorY) / t + (GRAVITY * t) / 2);
      entry.hangUntil = 0;
    }
    if (entry.fly) entry.vy = flyVy(entry.vy, dt, { up: flyHeld, down: running, y: entry.pos.y, idle: coarse.matches ? -0.8 : 0 });
    else entry.vy = entry.glide ? glideVy(entry.vy, dt, GRAVITY) : entry.vy - GRAVITY * dt;
    entry.pos.y += entry.vy * dt;
    if (!inSky() && entry.pos.y > FLY.ceiling) { // เพดานบิน (server รับ y ได้ไม่เกิน MAX_Y)
      entry.pos.y = FLY.ceiling;
      entry.vy = Math.min(entry.vy, 0);
    }
    entry.grounded = entry.pos.y <= floorY;
    // เดินลงเนินลาด: พื้นต่ำลงทีละนิดทุกเฟรม → ให้ติดพื้นไว้ ไม่งั้นนับเป็นลอยสลับลงพื้นทุกเฟรม (ท่าลอย/ฝุ่นกระพริบ)
    // ตกจากหน้าผา (ต่างเกิน SNAP_DOWN) หรือกำลังกระโดดขึ้น (vy > 0) ยังร่วงตามปกติ
    if (!entry.grounded && wasGrounded && entry.vy <= 0 && entry.pos.y - floorY < SNAP_DOWN) entry.grounded = true;
    if (entry.grounded) {
      entry.pos.y = floorY;
      entry.vy = 0;
      entry.groundedAt = now;
      entry.glide = false; // ถึงพื้น = หุบปีกเอง (sendPose ทุกเฟรมเห็นค่าเปลี่ยนแล้วส่งให้คนอื่นเอง)
      entry.fly = false; // บินลงถึงพื้น = เลิกบิน
    }
  }

  // แตะให้เดินไปแต่ติดหน้าผา/ต้นไม้นานเกิน → เลิก
  function checkStuck(entry, moved, now) {
    if (!walkTo || moved > 0.3) {
      entry.stuckSince = null;
      return;
    }
    entry.stuckSince ??= now;
    if (now - entry.stuckSince < STUCK_MS) return;
    walkTo = null;
    entry.stuckSince = null;
    onNotice('ไปตรงนั้นไม่ได้ ลองกระโดด (Space) หรือหาทางอ้อม');
  }

  function updateMe(dt) {
    const entry = me();
    if (!entry) return;
    const prevX = entry.pos.x;
    const prevZ = entry.pos.z;
    if (inSky() && parkour.trial.victory >= 0) {
      entry.vel.x = entry.vel.z = entry.speed = entry.vy = 0;
      return;
    }
    const wish = desiredMove(entry);
    let move = wish;
    if (inSky() && parkour.active()) {
      const ground = entry.grounded && entry.vy === 0;
      const boost = stride.step(dt, dashHeld || running, wish.want > 0 && !parkour.loose(), ground);
      if (boost) move = { ...wish, want: Math.min(DASH_SPEED, wish.want * DASH_SPEED / RUN_SPEED) };
    }
    if (entry.fly) move = { ...wish, want: wish.want * FLY.speedMul };
    else if (entry.glide) move = glideMove(wish, entry.ry);
    else if (entry.swim) move = { ...wish, want: Math.min(1, wish.want / WALK_SPEED) * swimSpeed(entry) };
    // น้ำหน่วงขา ยิ่งลึกยิ่งช้า
    else if (wading(entry)) move = { ...wish, want: wish.want * (1 - 0.6 * Math.min(1, WATER_Y - entry.pos.y)) };
    const { dx, dz, want } = move;
    const len = Math.hypot(dx, dz);
    const vel = entry.vel;
    const forced = duel?.motion(); // ระหว่างสไลด์หรือพุ่ง ใช้ความเร็วของท่าแทนปุ่มเดิน
    if (forced) {
      vel.x = forced.vx;
      vel.z = forced.vz;
    } else {
      // เร่งเร็วกว่าชะลอนิดหน่อย → ออกตัวฉับไวแต่หยุดนุ่ม
      const k = 1 - Math.exp(-dt * (inSky() && parkour.loose() ? LOOSE_GRIP : len > 0 ? 10 : 7));
      vel.x += ((len > 0 ? (dx / len) * want : 0) - vel.x) * k;
      vel.z += ((len > 0 ? (dz / len) * want : 0) - vel.z) * k;
    }
    const sp = Math.hypot(vel.x, vel.z);
    if (sp < 0.05 && len === 0) vel.x = vel.z = 0;
    if (sp > 0.01) {
      const slices = inSky() ? Math.max(1, Math.ceil(sp * dt / .18)) : 1;
      for (let part = 0; part < slices; part++) moveBy(entry, vel.x, vel.z, dt / slices);
    }
    const drift = duel?.drift(); // โดนพายุ/หลุมดำดูด: บวกเพิ่มจากที่เดิน เดินสวนออกได้
    if (drift) moveBy(entry, drift.vx, drift.vz, dt);

    // ชนจนขยับไม่ได้จริง → ความเร็วที่โชว์ลดลงตาม (ไม่ก้าวขาอยู่กับที่)
    const moved = Math.hypot(entry.pos.x - prevX, entry.pos.z - prevZ) / Math.max(dt, 0.001);
    entry.speed = Math.min(sp, moved + 0.4) / WALK_SPEED;
    // หันตัวแบบนุ่ม (lerp) ทุกกรณี · ตัวเลขยิ่งมาก = หมุนทันใจขึ้น
    const turn = (to, rate) => (entry.ry = angleLerp(entry.ry, to, 1 - Math.exp(-dt * rate)));
    const faceLock = duel?.faceLock();
    if (forced && (vel.x || vel.z)) turn(Math.atan2(vel.x, vel.z), 30); // กลิ้งไปทางไหน หันไปทางนั้น · ค้างกลางอากาศ (ความเร็ว 0) ไม่หัน
    else if (faceLock !== null && faceLock !== undefined) entry.ry = turnToward(entry.ry, faceLock, dt, FACE_TURN.rate, FACE_TURN.cap); // กำลังฟัน: หันทางที่ฟันจนจบท่า แม้เดินอยู่
    // นอกนั้น (รวมตอนเต็มจอ) หันตามทิศที่เดิน WASD — เดิมเต็มจอหันตามกล้อง แต่เดินถอยแล้วดูเหมือนเดินถอยหลังแปลกๆ
    else if (sp > 0.25) entry.ry = angleLerp(entry.ry, Math.atan2(vel.x, vel.z), 1 - Math.exp(-dt * 12));
    const now = performance.now();
    updateVertical(entry, dt, now);
    if (inSky() && entry.grounded) stride.state.jumps = 0;
    checkStuck(entry, moved, now);

    marker.visible = Boolean(walkTo) && walkTo.seat === undefined;
    if (marker.visible) {
      marker.position.set(walkTo.x, (inPark() ? Math.max(WATER_Y, groundAt(walkTo.x, walkTo.z)) : land.groundAt(walkTo.x, walkTo.z)) + 0.03, walkTo.z);
      marker.scale.setScalar(1 + Math.sin(performance.now() / 180) * 0.1);
    }
  }

  // ตัวคนอื่น: เลื่อนเข้าหาตำแหน่งล่าสุดแบบนุ่มๆ · ห่างมาก (เพิ่งต่อใหม่/โดนต่อย) → วาร์ปเลย
  function updateOthers(dt) {
    // ในลานประลองให้ภาพคู่ตามตำแหน่งจริงไวขึ้น (เดิม 10 = ช้ากว่าจริง ~0.1 วิ เล็งถูกในจอแต่ตีไม่โดน)
    const k = 1 - Math.exp(-dt * (duel?.inArena() ? 16 : 10));
    for (const [id, entry] of avatars) {
      if (id === myId) continue;
      if (id === chainMate) { // คู่ผูกโซ่: ใช้ตำแหน่งเดียวกับที่คิดแรงโซ่ ไม่ใช่ท่าที่ค้างอยู่หน้าโรงช่าง
        const { pos, ry: facing, speed } = parkour.link.mate();
        if (pos) entry.pos.copy(pos);
        entry.ry = angleLerp(entry.ry, facing, k);
        entry.speed += (Math.min(1.8, speed / WALK_SPEED) - entry.speed) * (1 - Math.exp(-dt * 9));
        continue;
      }
      const { x, y, z, ry } = entry.target;
      const dist = Math.hypot(x - entry.pos.x, z - entry.pos.z);
      if (dist > SNAP_DIST || Math.abs(y - entry.pos.y) > SNAP_DIST) entry.pos.set(x, y, z);
      else {
        entry.pos.x += (x - entry.pos.x) * k;
        entry.pos.y += (y - entry.pos.y) * k;
        entry.pos.z += (z - entry.pos.z) * k;
      }
      entry.ry = angleLerp(entry.ry, ry, k);
      // ความเร็วจากแพ็กเก็ต (มาทุก ~100 ms) กระตุกง่าย → เฉลี่ยให้เนียน ท่าเดินจะไม่สั่น
      const raw = Math.min(1.8, (dist / Math.max(dt, 0.001)) / WALK_SPEED) * (dist > 0.05 ? 1 : 0);
      entry.speed += (raw - entry.speed) * (1 - Math.exp(-dt * 7));
    }
  }

  // ---------- กล้องตามตัวเรา (หมุนรอบตัวได้ด้วยคลิกขวาลาก) ----------
  const focus = new THREE.Vector3(0, 0, 1);
  const lookAt = new THREE.Vector3();
  let groundCameraLift = 0;
  let boom = 1; // แขนกล้องที่ใช้จริง สั้นลงเมื่อมีผนังบัง
  function cameraGoal() {
    const cine = duel?.cinematic();
    if (cine) return [cine.x, cine.y, cine.z]; // ท่าปิดเกม: กล้องมองกึ่งกลางระหว่างสองคน
    const watched = duel?.watchFocus();
    if (watched) return [watched.x, watched.y, watched.z];
    const entry = me();
    return entry ? [entry.pos.x, entry.viewY, entry.pos.z] : [0, 0, 1];
  }
  const roofFree = (p) => clearAt(p, ROOF_CAMERA);
  const WATCH_CAM_SCALE = 1.25; // คนดูถอยกล้องอีกหน่อย ให้เห็นสองคนพร้อมกันตอนยืนห่าง
  function placeCamera(dt = 0) {
    if (mapView.active()) return mapView.update(dt);
    // จอแคบ (มือถือ) → ถอยกล้องให้เห็นรอบตัวกว้างขึ้น
    const dist = inSky() ? (camera.aspect < 1 ? 7 : 6.4) * zoom : CAM_DIST * (camera.aspect < 1 ? 1.45 : 1) * zoom * (duel?.watching() ? WATCH_CAM_SCALE : 1) * (inLounge() && mapId === 'roof' ? ROOF_CAM_SCALE : 1);
    const fx = -Math.sin(camYaw); // ทิศที่กล้องหันไปบนพื้น (yaw 0 = มองไปทางเวที -z)
    const fz = -Math.cos(camYaw);
    // มองเลยตัวละครไปข้างหน้านิดนึง (ตัวละครอยู่ต่ำกว่ากลางจอ) → จอ MV ไม่หลุดขอบบนง่ายตอนยืนบนฟลอร์/ซูมเข้า
    const ahead = inSky() ? 1.9 : LOOK_AHEAD;
    lookAt.set(focus.x + fx * ahead, focus.y + (inSky() ? 1.12 : .6), focus.z + fz * ahead);
    const free = inSky() ? cameraFree : inLounge() && mapId === 'roof' ? roofFree : null;
    boom = easeBoom(boom, boomLimit(lookAt, camYaw, camPitch, dist, free, ahead), dt);
    const view = orbitView(lookAt, camYaw, camPitch, dist, boom);
    camera.position.set(view.x, view.y, view.z);
    if (diveView > 0.001) return placeDiveCamera(fx, fz, dt);
    // กล้องก้มต่ำแล้วมุดเข้าภูเขาข้างหลัง → ยกกล้องขึ้นเหนือพื้นตรงนั้น
    const under = inSky() ? -Infinity : land.supportAt(camera.position.x, camera.position.z, 0.5) + CAM_CLEARANCE;
    const requiredLift = Math.max(0, under - camera.position.y);
    // ข้ามขอบสะพานหรือแท่นแล้วค่อยลดกล้องลง เพื่อไม่ให้ทั้งฉากกระโดดลงหนึ่งเฟรม
    groundCameraLift = inLounge() ? Math.max(requiredLift, groundCameraLift * Math.exp(-dt * 9)) : requiredLift;
    camera.position.y += groundCameraLift;
    if (shakeT > 0) { // โดนตี/ค้อนทุบ: สั่นสั้นๆ (ปิดเองถ้าเครื่องตั้งลดการเคลื่อนไหว — เช็คก่อนเรียก)
      const a = shakeT * 0.6;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    camera.lookAt(view.look.x, view.look.y, view.look.z);
    // ดันหลังหันกล้องแล้ว ทั้งภาพจึงเลื่อนไปด้วยกัน ไม่ใช่แค่หมุนมองจุดเดิม
    camera.position.x += camPush.offset.x;
    camera.position.z += camPush.offset.z;
    hideCloseBody();
    sun.position.copy(focus).add(sky.light);
    sun.target.position.set(focus.x, focus.y, focus.z);
  }
  // กล้องร่นมาชิดตัวเอง (ยืนหลังชนขอบตึก): ซ่อนตัวเราไว้ ไม่งั้นเห็นข้างในหัว
  function hideCloseBody() {
    const entry = me();
    if (entry) entry.tooClose = !duel?.inArena() && Math.hypot(camera.position.x - entry.pos.x, camera.position.y - entry.viewY - 0.8, camera.position.z - entry.pos.z) < 1.15;
  }
  // กล้องใต้น้ำ: เข้าใกล้ตัว มุมต่ำ อยู่ระหว่างก้นน้ำกับผิวน้ำเสมอ จึงเห็นโลกใต้น้ำจริงไม่ใช่มองทะลุลงมา
  const diveCam = new THREE.Vector3();
  const diveLook = new THREE.Vector3();
  function placeDiveCamera(fx, fz, dt) {
    const pitch = Math.max(-0.35, Math.min(0.75, camPitch - 0.72));
    const dist = 4.6 * Math.min(1.4, Math.max(0.7, zoom)) * (camera.aspect < 1 ? 1.25 : 1);
    diveLook.set(focus.x + fx * 0.5, focus.y + 0.95, focus.z + fz * 0.5);
    let reach = Math.cos(pitch) * dist;
    // ริมฝั่งพื้นด้านหลังสูงกว่าผิวน้ำ: ร่นกล้องเข้าหาตัวแทนการมุดดิน
    while (reach > 1.2 && groundAt(diveLook.x - fx * reach, diveLook.z - fz * reach) > WATER_Y - 0.9) reach -= 0.3;
    diveCam.set(diveLook.x - fx * reach, diveLook.y + Math.sin(pitch) * dist, diveLook.z - fz * reach);
    const bed = groundAt(diveCam.x, diveCam.z) + 0.35;
    diveCam.y = Math.max(bed, Math.min(WATER_Y - 0.3, diveCam.y));
    groundCameraLift = Math.max(0, groundCameraLift - dt * 4);
    camera.position.lerp(diveCam, diveView);
    camera.lookAt(lookAt.lerp(diveLook, diveView));
    sun.position.copy(focus).add(sky.light);
    sun.target.position.copy(focus);
  }
  function snapCamera() {
    camPush.clear(); // ย้ายฉากแล้ว แรงจากที่เดิมต้องไม่ตามมา
    const [x, y, z] = cameraGoal();
    focus.set(x, y, z);
    groundCameraLift = 0;
    boom = 1;
    placeCamera();
  }
  // เปลี่ยนทิศตามทางตอนลงแท่น ไม่หมุนตามกระเช้าทุกเฟรม และยอมให้ผู้เล่นลากกล้องเอง
  let courseIndex = -1, courseYaw = null;
  function followRoute(dt) {
    if (!inSky() || !parkour.active()) {
      courseIndex = -1;
      courseYaw = null;
      return;
    }
    if (courseIndex !== parkour.trial.index) {
      courseIndex = parkour.trial.index;
      const target = parkour.next(), p = me().pos;
      courseYaw = Math.atan2(p.x - target.x, p.z - target.z);
    }
    if (courseYaw === null) return;
    const rise = parkour.next().y - me().pos.y;
    const pitch = rise > 3 ? .08 : .32;
    camPitch += (pitch - camPitch) * (1 - Math.exp(-dt * 3));
    const diff = courseYaw - camYaw;
    camYaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 6));
  }
  function followCamera(dt) {
    followRoute(dt);
    const [x, y, z] = cameraGoal();
    const k = 1 - Math.exp(-dt * 4);
    focus.x += (x - focus.x) * k;
    focus.y += (y - focus.y) * (1 - Math.exp(-dt * 3)); // กระโดดแล้วกล้องไม่เด้งตามแรงๆ
    focus.z += (z - focus.z) * k;
    // ท่าปิดเกม: หมุนกล้องไปมองด้านข้าง (เห็นทั้งคนชนะและคนแพ้ในเฟรมเดียว) · เลือกฝั่งที่ใกล้มุมเดิมกว่า หมุนน้อยสุด
    const cine = duel?.cinematic();
    if (cine) {
      const side = (yaw) => Math.atan2(Math.sin(yaw - camYaw), Math.cos(yaw - camYaw));
      const a = side(cine.axis + Math.PI / 2);
      const b = side(cine.axis - Math.PI / 2);
      camYaw += (Math.abs(a) < Math.abs(b) ? a : b) * (1 - Math.exp(-dt * 3));
    }
    shakeT = Math.max(0, shakeT - dt);
    camPush.update(dt);
    const diving = inPark() && !duel?.watching() && me()?.swim === 'dive';
    diveView += ((diving ? 1 : 0) - diveView) * (1 - Math.exp(-dt * 5));
    placeCamera(dt);
  }
  // หมุนกล้องตามที่ลาก (rad) · ก้ม/เงยไม่เกินขอบ
  function turnCamera(yaw, pitch) {
    if (mapView.active()) return mapView.turn(yaw, pitch);
    courseYaw = null;
    camYaw -= yaw;
    camPitch = clampPitch(camPitch + pitch, duel?.inArena() || duel?.watching() ? PITCH_ARENA : undefined);
  }
  function resetView() {
    mapView.exit();
    camYaw = 0;
    courseIndex = -1;
    camPitch = pitchOf();
    placeCamera();
  }

  // ---------- วาดทุกเฟรม ----------
  const headPoint = new THREE.Vector3();
  function placeTags(width, height) {
    for (const [id, entry] of avatars) {
      if (tracks.seats.has(id) || (inSky() && id !== chainMate) || duel?.hides(id) || duel?.vanished(id)) {
        entry.tag.node.style.visibility = 'hidden';
        continue;
      }
      headPoint.set(entry.pos.x, entry.viewY + HEAD_TOP + (duel?.tagLift(id) ?? 0) + (entry.lastDrop ?? 0) * entry.av.sitAmount(), entry.pos.z).project(camera);
      const visible = headPoint.z < 1 && Math.abs(headPoint.x) < 1.1 && Math.abs(headPoint.y) < 1.1;
      entry.tag.node.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) continue;
      const x = ((headPoint.x + 1) / 2) * width;
      const y = ((1 - headPoint.y) / 2) * height;
      entry.tag.place(x, y, width);
      entry.tag.node.style.zIndex = String(Math.round((1 - headPoint.z) * 1e5));
    }
  }

  let quality = startTier;
  function fitCamera() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    // ความละเอียดต่ำแล้วให้ CSS ขยาย · คมสุด = ตามจอจริง (จอ retina ไม่เกิน 2 เท่า)
    renderer.setPixelRatio(Math.min(devicePixelRatio, TIERS[quality].dpr, TIERS[quality].height / h));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    placeCamera();
  }
  new ResizeObserver(fitCamera).observe(container);

  // ---------- แสงฟุ้ง (bloom) ----------
  // เปิดเฉพาะในลานประลอง + ความละเอียดคมสุด + มีการ์ดจอ: bloom วาดภาพเพิ่มอีกหลายรอบ กินเครื่อง
  // ลานฟังเพลงจึงไม่เปิด (FPS เดิม) · threshold สูง = ฟุ้งเฉพาะของที่จ้ามาก (ประกาย/รอยฟัน) ไม่ใช่ทั้งฉาก
  let bloom = null; // { composer } เมื่อโหลดเสร็จ · 'loading' ระหว่างโหลด
  function wantsBloom() {
    return !softwareGpu && TIERS[quality].bloom && Boolean(duel?.inArena());
  }
  async function loadBloom() {
    bloom = 'loading';
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { createLens }] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
        import('./vfx/lens.js'),
      ]);
      // bloom วาดฉากลง render target ของตัวเอง ซึ่งไม่ได้ลบรอยหยักตาม renderer → ต้องสั่ง samples เอง ไม่งั้นลานประลองยังแตก
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      const composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.3, 0.85));
      const lens = createLens(); // เฟรมปะทะ/สีซีดของไม้ตาย · ปิดตัวเองเมื่อไม่มีท่า
      composer.addPass(lens.pass);
      composer.addPass(new OutputPass()); // แปลงสีกลับเป็น sRGB เหมือนตอนวาดตรง
      bloom = { composer, lens };
      sizeBloom();
      // เป้าหมายวาดเปลี่ยนจากจอเป็น render target ทำให้ WebGL ใช้โปรแกรมอีกชุด
      if (wantsBloom()) duel.warmPipeline();
    } catch (err) {
      console.warn('bloom โหลดไม่ได้ วาดแบบปกติต่อ', err);
      bloom = 'off';
    }
  }
  function sizeBloom() {
    if (!bloom?.composer) return;
    bloom.composer.setPixelRatio(renderer.getPixelRatio());
    bloom.composer.setSize(container.clientWidth, container.clientHeight);
  }
  new ResizeObserver(sizeBloom).observe(container);
  function render() {
    if (inSky()) {
      skyMap.update(camera, skyRunner.position, parkour.trial, reducedMotion.matches ? 0 : performance.now() / 1000, stride.state, skyRunner.rotation.y);
      return renderer.render(skyMap.scene, camera);
    }
    if (!wantsBloom()) return renderer.render(scene, camera);
    if (bloom === null) loadBloom();
    if (bloom?.composer) {
      const mood = duel.mood();
      if (mood) bloom.lens.set(mood);
      bloom.composer.render();
    }
    else renderer.render(scene, camera);
  }
  // ปรับทุกอย่างที่เป็นแค่ภาพตามระดับ · กติกา/ฟิสิกส์ไม่แตะ
  const decor = [];
  scene.traverse((o) => o.userData.decor && decor.push(o));
  let frameNo = 0;
  function applyQuality(next) {
    quality = next;
    const q = TIERS[quality];
    const shadows = q.shadow > 0 && !softwareGpu;
    // ใช้ castShadow ไม่ใช่ shadowMap.enabled: three คอมไพล์วัสดุใหม่ให้เองเมื่อจำนวนไฟที่มีเงาเปลี่ยน
    sun.castShadow = shadows;
    if (shadows && sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    renderer.shadowMap.autoUpdate = q.shadowEvery === 1;
    renderer.shadowMap.needsUpdate = true;
    landscape.quality(q);
    roof?.quality(q);
    showSurface(q.surface);
    for (const mesh of decor) {
      mesh.count = Math.round(mesh.userData.decor * q.decor);
      mesh.visible = mesh.count > 0;
    }
    for (const { light } of lamps) if (light) light.visible = q.lamps;
    chill.setLight(q.lamps);
    fx.setDetail(q.fx);
    duel?.setDetail(q);
    sky.setDetail(q.rain);
    fitCamera();
    sizeBloom();
  }
  let auto = null;
  function followSettings({ quality: want }) {
    if (want !== AUTO) {
      auto = null;
      if (tierOf(want) !== quality) applyQuality(tierOf(want));
      return;
    }
    if (auto) return;
    auto = createAutoTier({
      start: autoStart,
      onDrop: (tier) => {
        applyQuality(tier);
        onNotice(`เครื่องช้า ลดคุณภาพภาพเป็น "${TIERS[tier].label}" ให้ลื่นขึ้น (กด V หรือหน้าตั้งค่าเพื่อเลือกเอง)`);
      },
    });
    if (quality !== autoStart) applyQuality(autoStart);
  }
  onSettings(followSettings);
  function cycleQuality() {
    const order = [AUTO, ...TIERS.map((t) => t.label)];
    const next = order[(order.indexOf(settings().quality) + 1) % order.length];
    setSettings({ quality: next });
    onNotice(next === AUTO ? `คุณภาพภาพ: อัตโนมัติ (ตอนนี้ ${TIERS[quality].label})` : `คุณภาพภาพ: ${next}`);
  }

  // ---------- ตัวนับ FPS (กด P เปิด/ปิด) ----------
  const fpsTag = document.createElement('div');
  fpsTag.className = 'lounge-fps';
  fpsTag.hidden = true;
  container.append(fpsTag);
  let fpsFrames = 0;
  let fpsSince = performance.now();
  function tickFps(now) {
    fpsFrames += 1;
    if (now - fpsSince < 500) return;
    if (!fpsTag.hidden) fpsTag.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsSince))} FPS · ${TIERS[quality].label}${softwareGpu ? ' · CPU วาด (ไม่ใช้การ์ดจอ)' : ''}${wantsBloom() && bloom?.composer ? ' · bloom' : ''} · ${renderer.info.render.calls} draw`; // draw = จำนวนชิ้นที่สั่งวาดต่อเฟรม (ยิ่งเยอะยิ่งหนัก)
    fpsFrames = 0;
    fpsSince = now;
  }
  const toggleFps = () => {
    fpsTag.hidden = !fpsTag.hidden;
    fpsTag.textContent = '… FPS';
  };

  let visible = true;
  let paused = false; // มีหน้าอื่นเปิดทับอยู่ (โปรไฟล์): ยังเดินเวลา/ส่งตำแหน่งตามปกติ แค่ไม่วาดและไม่รับปุ่ม
  let onScreen = true; // เห็นลานเกินครึ่งเมื่อไหร่ ปุ่มลูกศร/Space ถึงเป็นของตัวละคร (ไม่งั้นปล่อยให้เลื่อนหน้าได้ตามปกติ)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) sleeper.wake();
    else { // ปิดเกมแล้วสลับแท็บ เฟรมหยุดเดิน ต้องเริ่มนับตอนนี้และให้นาฬิกาสั่งหลับแทน
      nap();
      setTimeout(() => nap(), SLEEP_AFTER_MS + 500);
    }
    onScreen = e.intersectionRatio >= 0.5;
    if (!onScreen) { keys.clear(); mapView.exit(); }
  }, { threshold: [0, 0.5] }).observe(container);

  // ---------- เพลงเล่น → ฟลอร์ ลำโพง จอ ขยับตามจังหวะ ----------
  let beats = 0; // จำนวนบีตนับต่อเนื่อง (ทศนิยม = ระหว่างบีต)
  let moving = false; // เพลงเล่นอยู่ และผู้ใช้ไม่ได้ขอลดการเคลื่อนไหว
  function animateMusic(now) {
    // เครื่องที่ตั้ง "ลดการเคลื่อนไหว" (Windows ปิด animation effects ก็นับ) → ตัวละครยังโยกได้ (Man ขอฟีเจอร์นี้ตรงๆ)
    // แต่ลำโพงไม่เด้ง
    const calm = reducedMotion.matches;
    moving = music && !calm;
    beats = now / BEAT_MS;
    const phase = beats % 1;
    const kick = moving ? Math.max(0, 1 - phase * 3) : 0; // กระแทกต้นบีตแล้วค่อยคืน
    for (const { cone, box } of mapId === 'roof' ? roof.speakers : speakers) {
      cone.scale.set(1 + kick * 0.3, 1 + kick * 0.3, 1);
      box.scale.set(1 + kick * 0.03, 1 - kick * 0.04, 1 + kick * 0.03);
    }
  }

  // ---------- มุมจอ MV บนหน้าจอ (px ในกรอบลาน) → app.js วางตัวเล่น YouTube ทับ ----------
  // ลำดับมุม: ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง (ตรงกับมุมของ element วิดีโอ)
  const mvCorners = [
    new THREE.Vector3(-MV.halfW, MV.y1, MV.z),
    new THREE.Vector3(MV.halfW, MV.y1, MV.z),
    new THREE.Vector3(MV.halfW, MV.y0, MV.z),
    new THREE.Vector3(-MV.halfW, MV.y0, MV.z),
  ];
  const projected = new THREE.Vector3();
  let lastQuadKey = null;
  function emitQuad(quad) {
    const key = quad ? quad.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ') : '';
    if (key === lastQuadKey) return; // กล้องนิ่ง = ไม่ต้องแตะ DOM
    lastQuadKey = key;
    onScreenQuad(quad, container.clientWidth, container.clientHeight);
  }
  function reportScreen() {
    if (!onScreenQuad) return;
    if (camera.position.z <= MV.z + 0.05) return emitQuad(null); // หมุนกล้องไปหลังเวที = เห็นหลังจอ ไม่ต้องโชว์วิดีโอ
    const w = container.clientWidth;
    const h = container.clientHeight;
    const quad = [];
    for (const c of mvCorners) {
      projected.copy(c).project(camera);
      if (projected.z >= 1) return emitQuad(null); // อยู่หลังกล้อง
      quad.push([((projected.x + 1) / 2) * w, ((1 - projected.y) / 2) * h]);
    }
    emitQuad(quad);
  }

  // ---------- สถานะการเคลื่อนไหว → ท่าทาง + ฝุ่น (คิดจากตำแหน่งที่เห็น ใช้ได้ทั้งตัวเราและคนอื่น ไม่ต้องส่งผ่าน server) ----------
  const RUN_DUST_SPEED = 1.3; // speed เทียบเดิน (วิ่ง ≈ 1.7)
  const RUN_DUST_EVERY = 0.085;
  // สีฝุ่นตามพื้น: ทราย/ทางเดิน = เหลืองนวล · หิมะ = ขาว · หญ้า = เขียวอ่อนปนดิน
  function dustColor(x, z) {
    if (land.dust !== null) return land.dust;
    const { level, kind } = cellAt(Math.floor(x), Math.floor(z));
    if (kind === 'mesa') return 0xe4a672;
    if (level >= 8) return 0xffffff;
    if (level >= 5 || kind === 'pillar') return 0xc0cbdc;
    return 0xcbd9a0;
  }
  function splash(x, z, big) {
    fx.ring(x, WATER_Y + 0.02, z, { hex: 0xe6f7ff, radius: big ? 1.3 : 0.75, life: 0.7 });
    if (big) fx.spark(x, WATER_Y + 0.05, z, { n: 14, speed: 3, hex: 0xd8f1ff, life: 0.35 });
  }
  // ว่ายผิวน้ำทิ้งวงน้ำ ดำน้ำพ่นฟอง · คิดจากท่าที่เห็น ใช้กับตัวเพื่อนได้เลย
  function swimTrail(entry, dt) {
    entry.trailIn = (entry.trailIn ?? 0) - dt;
    if (entry.trailIn > 0) return;
    const { x, z } = entry.pos;
    if (entry.swim === 'dive') {
      underwater.breathe(x + Math.sin(entry.ry) * 0.3, entry.viewY + 1.3, z + Math.cos(entry.ry) * 0.3, 2);
      entry.trailIn = 0.75;
    } else {
      fx.ring(x, WATER_Y + 0.05, z, { hex: 0xe6f7ff, radius: entry.speed > 0.3 ? 0.95 : 0.6, life: 0.9 });
      entry.trailIn = entry.speed > 0.3 ? 0.34 : 1.3;
    }
  }
  function trackMotion(entry, dt, seated) {
    const step = Math.max(dt, 1e-3);
    const prevY = entry.prevViewY ?? entry.viewY;
    entry.prevViewY = entry.viewY;
    // ความเร็วแนวดิ่งจากภาพจริง (ตัวคนอื่นไม่มี vy ส่งมา) · เฉลี่ยกันกระตุกจากแพ็กเก็ต
    entry.vyEst = (entry.vyEst ?? 0) + ((entry.viewY - prevY) / step - (entry.vyEst ?? 0)) * (1 - Math.exp(-dt * 14));
    // เลี้ยวเร็วแค่ไหน → เอียงตัวเข้าโค้ง
    const prevRy = entry.prevRy ?? entry.ry;
    entry.prevRy = entry.ry;
    const turn = Math.atan2(Math.sin(entry.ry - prevRy), Math.cos(entry.ry - prevRy)) / step;
    entry.turn = (entry.turn ?? 0) + (turn - (entry.turn ?? 0)) * (1 - Math.exp(-dt * 8));

    const ground = floorUnder(entry.pos.x, entry.pos.z, entry.viewY);
    const airborne = !seated && entry.viewY > ground + 0.08;
    const { x, z } = entry.pos;
    const hex = dustColor(x, z);
    const wet = wading(entry);
    const back = { bx: -Math.sin(entry.ry), bz: -Math.cos(entry.ry) };
    if (entry.wasAir && !airborne) {
      const impact = Math.max(0, -(entry.lastAirVy ?? 0));
      entry.av.land(Math.min(1, impact / 9)); // ย่อเข่ารับแรง ตกสูงยิ่งย่อลึก
      if (wet) splash(x, z, impact > 2.5);
      else if (impact > 2.5) fx.puff(x, ground, z, { n: Math.min(12, 4 + Math.round(impact)), spread: 2.2, up: 0.8, hex });
    } else if (!entry.wasAir && airborne && entry.vyEst > 2 && !wet) {
      fx.puff(x, ground, z, { n: 4, spread: 1.4, up: 0.6, hex }); // ออกตัวกระโดด
    }
    if (airborne) entry.lastAirVy = entry.vyEst;
    entry.wasAir = airborne;

    // วิ่งบนพื้น → ฝุ่นฟุ้งจากเท้าไปทางหลังเป็นจังหวะ
    entry.dustIn = (entry.dustIn ?? 0) - dt;
    if (wet && !airborne && entry.speed > 0.15 && entry.dustIn <= 0) {
      entry.dustIn = 0.32;
      splash(x, z, false);
    } else if (!wet && !airborne && !seated && entry.speed > RUN_DUST_SPEED && entry.dustIn <= 0) {
      entry.dustIn = RUN_DUST_EVERY;
      fx.puff(x + back.bx * 0.25, ground, z + back.bz * 0.25, { n: 1 + (Math.random() < 0.4 ? 1 : 0), spread: 0.6, up: 1.1, hex, ...back, back: 1.4, size: 1.1 });
    }
    flightTrail(entry, dt, airborne, back);
    return {
      air: airborne ? Math.max(-1, Math.min(1, entry.vyEst / 7)) : null, // +1 = พุ่งขึ้น · -1 = ร่วงลง
      lean: Math.max(-1, Math.min(1, entry.turn / 8)),
      glide: entry.glide && airborne, // ปีกโชว์เฉพาะตอนลอยจริง (คนอื่น: แพ็กเก็ตถึงพื้นมาช้ากว่าภาพนิดหน่อย)
      fly: entry.fly && airborne,
    };
  }

  // บิน/ร่อน: ประกายลอยจากปลายปีกสองข้างเป็นทาง (บินถี่กว่าร่อน) · บินพุ่งขึ้น = ลมตีปีกฟุ้งใต้ตัว
  function flightTrail(entry, dt, airborne, back) {
    entry.trailIn = (entry.trailIn ?? 0) - dt;
    if (!airborne || !(entry.fly || entry.glide) || entry.trailIn > 0) return;
    entry.trailIn = entry.fly ? 0.05 : 0.11;
    const hex = trailColor(entry);
    const rx = Math.cos(entry.ry); // ทิศข้างตัว (ตั้งฉากกับทิศหน้า sin/cos ry)
    const rz = -Math.sin(entry.ry);
    const y = entry.viewY + 1.15;
    for (const side of [-1, 1]) {
      const tx = entry.pos.x + rx * side * 1.5 + back.bx * 0.5;
      const tz = entry.pos.z + rz * side * 1.5 + back.bz * 0.5;
      fx.rise(tx, y, tz, { n: 1, radius: 0.12, up: entry.fly ? 0.5 : 0.2, hex, size: entry.fly ? 0.9 : 0.6, life: 0.55 });
    }
    if (entry.fly && (entry.vyEst ?? 0) > 2 && Math.random() < 0.5) {
      fx.puff(entry.pos.x, entry.viewY - 0.1, entry.pos.z, { n: 2, spread: 1.6, up: -0.6, hex: 0xffffff, size: 0.8 });
    }
  }

  // วิ่ง → มุมกล้องกว้างขึ้นนิดนึง (รู้สึกเร็ว) · หยุดแล้วค่อยๆ คืน
  function kickFov(dt) {
    const running = (me()?.speed ?? 0) > RUN_DUST_SPEED && me()?.grounded;
    const want = (inSky() ? 57 : BASE_FOV) + (running && !reducedMotion.matches ? RUN_FOV_KICK : 0);
    if (Math.abs(camera.fov - want) < 0.01) return;
    camera.fov += (want - camera.fov) * (1 - Math.exp(-dt * 5));
    camera.updateProjectionMatrix();
  }

  // ---------- โหมดจริงจัง: เต็มจอ + ล็อกเมาส์ (รายละเอียดใน lounge-lock.js) ----------
  const combat = createCombatInput({
    canvas,
    view: container,
    fullscreenEl: container.closest('.game') ?? container,
    onLook: (dx, dy) => {
      const speed = LOOK_SPEED * (settings().sens / 100);
      turnCamera(dx * speed, dy * speed);
      duel.steer(dx, dy, camYaw, settings().sens / 100); // กดท่าค้างอยู่: ทิศเล็งตามกล้อง
      placeCamera();
    },
    // ซ้าย = ตี (กดค้าง = ชาร์จ ปล่อยแล้วออกท่า) · ขวาค้าง = บล็อก (สลับกันได้ในหน้าตั้งค่าปุ่ม) · -1 = หลุดล็อก (ปล่อยการ์ด/ปล่อยชาร์จ)
    onButton: (button, down) => {
      if (!duel.inArena()) return;
      if (button === -1) {
        duel.attackUp();
        return duel.block(false);
      }
      const [hit, guard] = mouseSwapped() ? [2, 0] : [0, 2];
      if (button === hit) {
        if (down) duel.attack(true);
        else duel.attackUp();
      } else if (button === guard) duel.block(down);
    },
    onLockChange: (locked) => {
      if (locked) walkTo = null;
    },
  });
  // Enter ในลาน / ปุ่มเต็มจอ: เข้าเต็มจอแล้วล็อกเมาส์ทันที (ถ้าอยู่ในลาน) · ออกเต็มจอ = ปลดล็อก
  function toggleCombatScreen() {
    const entering = !combat.isFullscreen();
    combat.toggleFullscreen();
    if (entering && duel.inArena() && !settings().drag) combat.lock();
    else if (!entering) combat.unlock();
  }

  // ---------- ลานประลอง (รายละเอียดใน lounge-duel.js) ----------
  duel = createDuel({
    scene, floor, fx, camera, container, layer, camYaw: () => camYaw,
    avatars,
    me,
    addAvatar: add,
    removeAvatar: remove,
    myId: () => myId,
    notice: (text, iconName) => onNotice(text, iconName), // iconName = ไอคอนใน sprite (ไม่ใช้ emoji)
    send: {
      attack: (ry, extra) => onDuelAttack?.({ ry, ...extra }), // extra.air = กดตอนลอย (กระโดดฟัน)
      skill: (ry, slot, aim) => onDuelSkill?.({ ry, slot, put: aim?.put, own: aim?.own }), // slot = q/r/v · aim = เล็งเอง (duel-steer.js)
      charge: (on, ry, own) => onDuelCharge?.({ on, ry, own }),
      act: (type, on) => onDuelAct?.({ type, on }),
      practiceWeapon: (kind, skills) => onDuelPracticeWeapon?.({ kind, skills }),
      watch: (matchId) => onDuelWatch?.(matchId),
    },
    // เริ่มดูคู่อื่น: ตัวเราหยุดนิ่งบนพื้นลานฟังเพลง (ระหว่างดูไม่อัปเดตตัวเอง → ห้ามค้างกลางอากาศ)
    parkMe: () => {
      keys.clear();
      running = false;
      flyHeld = false;
      walkTo = null;
      marker.visible = false;
      const entry = me();
      if (!entry) return;
      if (entry.fish) stopFishing(entry);
      entry.vel.x = entry.vel.z = 0;
      entry.vy = 0;
      entry.speed = 0;
      if (entry.sit === null) {
        entry.glide = entry.fly = false;
        entry.pos.y = home.supportAt(entry.pos.x, entry.pos.z);
        entry.grounded = true;
      }
      entry.viewY = entry.pos.y;
      lastSent = '';
      sendPose(performance.now(), true);
    },
    // ทิศปุ่มเดินที่กดอยู่ (เทียบมุมกล้อง) ไว้ให้กลิ้ง/แดชไปทางนั้น · ไม่กด = null
    moveDir: () => {
      const [x, z] = keyDirection();
      const l = Math.hypot(x, z);
      return l ? { x: x / l, z: z / l } : null;
    },
    releaseMouse: () => combat.unlock(),
    isLocked: () => combat.isLocked(),
    isDesktop: () => desktopQuery.matches,
    // คำใบ้กลางจอตอนยังไม่ล็อกเมาส์ · แบบไม่ล็อก: ลากเป็นแล้วไม่ต้องบอกอีก
    mouseHint: () => {
      if (combat.isLocked()) return '';
      if (settings().drag) return dragged ? '' : 'ลากเพื่อหมุนกล้อง';
      return 'คลิกล็อกเมาส์ · ลากหมุนกล้อง';
    },
    setLand: (next) => (land = next ?? home),
    // ห้องเปลี่ยนแมพระหว่างประลอง: จุดเดิมใช้ไม่ได้แล้ว ออกมาที่จุดเกิดของแมพใหม่
    movedTo: () => {
      const pose = movedPose;
      movedPose = null;
      return pose;
    },
    stopWalking: () => (walkTo = null),
    // ตี/กลิ้ง/ดื่มยา/โดนตีในลาน → เลิกนั่ง/นอนก่อน (ไม่งั้นท่าตีเล่นทั้งที่ตัวนอนอยู่)
    standUp: () => {
      const entry = me();
      if (entry) clearRest(entry);
    },
    // ry = ทิศที่ตัวเราหัน → กล้องไปอยู่ข้างหลังตัว มองไปทางเดียวกัน (เข้าลานแล้วเห็นคู่ต่อสู้ข้างหน้า) · ไม่ส่ง = มุมเดิม
    snapCamera: (ry) => {
      camYaw = ry === undefined ? 0 : ry + Math.PI;
      camPitch = pitchOf();
      snapCamera();
    },
    sendPoseNow: () => {
      lastSent = '';
      lastDuelSent = '';
      sendPose(performance.now(), true);
    },
    shake: (sec) => (shakeT = Math.max(shakeT, sec)),
    push: camPush.hit,
    hitStop: (sec) => (stopT = Math.max(stopT, sec)),
    // โดนตีในลาน: กระเด็นไปตามทิศที่ server คำนวณ (ชนเสาแล้วสั้นลง)
    knockback: (kx, kz, dist) => {
      const entry = me();
      if (!entry) return;
      walkTo = null;
      entry.vel.x = entry.vel.z = 0;
      for (const k of [1, 0.6, 0.3]) {
        const nx = land.clampX(entry.pos.x + kx * dist * k);
        const nz = land.clampZ(entry.pos.z + kz * dist * k);
        if (land.blockedAt(nx, nz, entry.pos.y)) continue;
        entry.pos.x = nx;
        entry.pos.z = nz;
        break;
      }
      entry.vy = Math.max(entry.vy, 2 + dist);
      sendPose(performance.now(), true);
    },
    // กระโดดฟัน: ค้างกลางอากาศ hangMs แล้วดิ่งลงถึงพื้นใน fallMs (updateVertical เป็นคนทำ)
    plunge: (hangMs, fallMs) => {
      const entry = me();
      if (!entry) return;
      entry.hangUntil = performance.now() + hangMs;
      entry.diveSec = fallMs / 1000;
      entry.vy = 0;
      entry.glide = false;
    },
    // ลอยขึ้น sec วินาทีแล้วตกพอดี (โดนทุบลอย / กระโจนเอง)
    launch: (sec) => {
      const entry = me();
      if (entry) entry.vy = Math.max(entry.vy, (GRAVITY * sec) / 2);
    },
  });

  applyQuality(quality);
  followSettings(settings());
  let last = performance.now();
  let guiding = false, dashHeld = false;
  const controls = document.createElement('div');
  controls.className = 'sky-controls';
  controls.innerHTML = '<button type="button">วิ่ง</button><button type="button" hidden>ดึงโซ่</button><button type="button">กระโดด</button><button type="button" class="sky-boost">แดช</button>';
  container.append(controls);
  const [runButton, haulButton, jumpButton, boostButton] = controls.children;
  dashControl();
  function dashControl() {
    boostButton.onpointerdown = e => {
      boostButton.setPointerCapture(e.pointerId);
      dashHeld = true;
    };
    boostButton.onlostpointercapture = () => { dashHeld = false; };
  }
  runButton.onpointerdown = e => {
    runButton.setPointerCapture(e.pointerId);
    guiding = true;
  };
  runButton.onlostpointercapture = () => { guiding = false; };
  let climbHeld = false, haulHeld = false; // ค้างนิ้วบนปุ่มจอสัมผัส
  jumpButton.onpointerdown = (e) => {
    jumpButton.setPointerCapture(e.pointerId);
    climbHeld = true;
    if (inSky() && me()) gesture('jump');
  };
  jumpButton.onlostpointercapture = () => { climbHeld = false; };
  haulButton.onpointerdown = (e) => {
    haulButton.setPointerCapture(e.pointerId);
    haulHeld = true;
  };
  haulButton.onlostpointercapture = () => { haulHeld = false; };

  // พาตัวเพื่อนที่ผูกโซ่เข้าฉากบนเมฆ แล้วคืนกลับลานเมื่อเลิกผูก
  let chain = null;
  function followMate(dt, now) {
    const next = (inSky() && parkour.link.mate()?.id) || null;
    if (next !== chainMate) {
      const old = avatars.get(chainMate);
      if (old) {
        scene.add(old.av.root);
        old.pos.copy(old.target);
        old.viewY = old.target.y;
      }
      chainMate = avatars.has(next) ? next : null;
      if (chainMate) skyMap.scene.add(avatars.get(chainMate).av.root);
      haulButton.hidden = !chainMate;
      haulHeld = false;
    }
    if (!chainMate && !chain) return;
    chain ??= buildChain(skyMap.scene, skyMap.env);
    const mine = me(), mate = chainMate && parkour.link.mate();
    chain.update(mine?.pos, mate?.pos ?? null, { ...parkour.link.state(), length: parkour.link.length() }, dt, reducedMotion.matches ? 0 : now / 1000);
  }

  function leaveSky() {
    if (!skyRunner) return;
    if (skyRunner === me()?.av.root) scene.add(skyRunner);
    else skyRunner.removeFromParent();
    skyRunner = null;
    stride.reset();
    dashHeld = guiding = false;
    container.classList.remove('is-sky');
    if (inSky()) land = home;
    [camYaw, camPitch, zoom] = savedView;
  }

  // ---------- แมพของล็อบบี้ ----------
  let movedPose = null;
  function showMap(next) {
    const id = isMap(next) ? next : DEFAULT_MAP;
    if (id === 'roof' && !roof) {
      roof = buildRoof(scene, { landscape, softwareGpu });
      roof.quality(TIERS[quality]);
    }
    const staying = inLounge();
    if (id !== mapId) {
      mapView.exit();
      walkTo = null;
      if (staying) camPitch = id === 'roof' ? ROOF_PITCH : PITCH_DEFAULT;
    }
    mapId = id;
    home = id === 'roof' ? ROOF_LAND : LOUNGE_LAND;
    if (staying) land = home;
    container.dataset.map = id;
    renderer.shadowMap.needsUpdate = true;
  }
  function placeAt(entry, { x, y, z, ry }) {
    entry.pos.set(x, y, z);
    entry.viewY = y;
    entry.ry = ry;
    entry.vel.x = entry.vel.z = entry.vy = 0;
    entry.grounded = true;
  }

  const wingwright = buildWingwright();
  let skyOrigin = null;
  const parkour = createParkour(mapRoot, container, (point, next, exiting) => {
    mapView.exit();
    const entry = me();
    standUp();
    clearRest(entry);
    if (entry.fish) stopFishing(entry);
    walkTo = null;
    marker.visible = false;
    keys.clear();
    if (exiting) {
      leaveSky();
      if (skyOrigin?.home === home) {
        point.copy(skyOrigin.point);
        entry.ry = skyOrigin.ry;
      }
      skyOrigin = null;
    } else if (!inSky()) {
      skyOrigin = { point:entry.pos.clone(), home, ry:entry.ry };
      savedView = [camYaw, camPitch, zoom];
      skyMap ??= buildIslands({ landscape: softwareGpu ? null : landscape });
      skyRunner = entry.av.root;
      skyMap.scene.add(skyRunner, parkour.ring);
      container.classList.add('is-sky');
      land = skyLand;
      camPitch = .32;
      zoom = 1;
    }
    stride.reset();
    dashHeld = guiding = false;
    entry.groundedAt = performance.now();
    entry.pos.copy(point);
    entry.viewY = point.y;
    entry.vel.x = entry.vel.z = entry.vy = 0;
    entry.glide = entry.fly = false;
    entry.grounded = true;
    if (!exiting) {
      camYaw = Math.atan2(point.x - next.x, point.z - next.z);
      entry.ry = camYaw + Math.PI;
    }
    snapCamera();
    sendPose(performance.now(), true);
  }, {
    socket, guide: wingwright, onNotice, stride: stride.state, atWorkshop: inPark,
    link: createLink({ socket, serverNow, input: () => ({ climb: flyHeld || climbHeld, haul: haulHeld }) }),
  });
  createDuoView({
    container, parkour, onNotice,
    mates: () => [...avatars].filter(([id]) => id !== myId).map(([id, { name }]) => ({ id, name })),
  });
  landscape.adopt(mapRoot); // หลังสร้างของครบทุกชิ้น
  mergeStatic(mapRoot, { only: scenery, lists: [floor], onMaterial: landscape.shine }); // หลัง adopt เพราะ adopt เปลี่ยนวัสดุของแต่ละชิ้น

  // ปิดหน้าเกมแล้วคืนการ์ดจอและหยุดวน (lounge-sleep.js)
  const loading = document.getElementById('game-loading');
  const waitText = loading.textContent;
  const sleeper = createSleeper(renderer, {
    onSleep() {
      keys.clear();
      loading.hidden = false; // เปิดกลับมาจะเห็นข้อความรอ แทนจอว่างระหว่างส่งฉากขึ้นการ์ดจอ
    },
    onWake() {
      last = performance.now();
      renderer.shadowMap.needsUpdate = true;
      requestAnimationFrame((now) => {
        frame(now);
        loading.hidden = true;
        loading.textContent = waitText; // เครื่องช้าอาจขึ้นว่าเปิดไม่ได้ไปก่อนแล้ว
      });
    },
    onFail: () => (loading.textContent = 'เปิดลานไม่ได้ รีเฟรชหน้านี้แล้วลองใหม่'),
  });
  const seenAt = new THREE.Vector3();
  function napState() {
    const pos = me()?.pos;
    const still = !pos || seenAt.distanceTo(pos) < 0.001;
    if (pos) seenAt.copy(pos);
    // คู่ประลองหรือคู่ผูกโซ่ยังต้องเห็นเราตอบสนอง · วัดความสูงของแมพค้างอยู่ต้องรออ่านผลจากการ์ดจอก่อน
    const busy = mapView.active() || climbBusy || Boolean(parkour.link.mate()) || (duel.inArena() && !duel.isPractice());
    return { visible, still: still && !walkTo, busy };
  }
  const nap = (now = performance.now()) => sleeper.tick(now, napState());
  function frame(now) {
    if (nap(now)) return;
    requestAnimationFrame(frame);
    step(now);
  }
  // แยกตัวเฟรมออกจาก rAF → ?debug เรียกทีละเฟรมได้ (วัดเฟรมกระตุกตอน pane ซ่อนที่ rAF แทบไม่วิ่ง)
  // แสงห้อง UNO: ดาวฤกษ์อยู่เยื้องหลังผู้เล่น หน้าไพ่และหน้าคนจึงสว่างทุกที่นั่ง
  function lightCards() {
    scene.background.setHex(0x05060f);
    scene.fog.near = 900;
    scene.fog.far = 1000;
    hemi.color.setHex(0xc9d0ff);
    hemi.intensity = 1.7;
    sun.color.setHex(0xfff0dc);
    sun.intensity = 2.3;
    sun.target.position.set(0, 0, 0);
    sun.position.set(13, 15, 13);
  }
  function step(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.1)); // ไม่ให้ติดลบ (debugFrames เดินเวลาล่วงหน้า แล้ว rAF จริงตามมาทีหลัง)
    last = now;
    // ถ้าวาดแผนที่เริ่มต้นก่อนรู้ห้อง การคอมไพล์ shader อาจบล็อกจนคำตอบ lounge:sync หมดเวลา
    if (myId === null) return;
    const season = pickedSeason ?? (document.documentElement.dataset.sceneTheme === 'snow' ? 'snow' : 'green');
    updateSeason(season, dt, reducedMotion.matches);
    refreshClimb(season, now);
    // เวลาของท่าทาง/อนุภาค: ช้าลงตอน hit-stop · การเดิน/ส่งตำแหน่ง/นับเวลาใช้ dt จริงเสมอ (ไม่ให้เพี้ยนกับเครื่องอื่น)
    const animDt = stopT > 0 ? dt * HIT_STOP_SPEED : dt;
    stopT = Math.max(0, stopT - dt);
    parkour.tick(inLounge() || inSky() ? me() : null, duel.inArena() || duel.watching() || tracks.open(), performance.now());
    if (!parkour.inside()) leaveSky();
    else parkour.animate(animDt);
    followMate(dt, now);
    tickFps(now);
    animateMusic(now);
    // กำลังดูคู่อื่น: พื้นเป็นของลานประลอง ถ้าอัปเดตตัวเราจะถูกดูดเข้าลาน
    if (!duel.watching()) {
      if (tracks.open()) {
        keys.clear();
        walkTo = null;
      } else updateMe(dt);
      sendPose(now);
      if (!inSky() && !tracks.open()) checkPickup(now);
    }
    if (!visible || paused) return;
    updateOthers(dt);
    duel.tick(dt, now);
    tracks.step(dt);
    for (const [id, entry] of avatars) {
      // คนที่เล่น UNO อยู่ในห้องอวกาศ คนละฉากกับลาน จึงเห็นกันเฉพาะฝั่งเดียวกัน
      entry.av.root.visible = !duel.hides(id) && !duel.vanished(id) && tracks.open() === tracks.seats.has(id) && !entry.tooClose;
      entry.contact.visible = false;
      if (!entry.av.root.visible) continue;
      // นั่งพื้น = ท่านั่งเดียวกับโซฟา แต่ลดตัวลงจนขาวางราบกับพื้น · ในลานประลองก็ทำท่าค้างได้
      const chair = tracks.seats.get(id);
      if (chair) {
        entry.av.root.position.set(chair.x, chair.y, chair.z);
        entry.av.root.rotation.y = chair.angle;
        entry.av.update(animDt, { speed:0, seated:true, rest:null, table: tracks.pose(id) });
        continue;
      }
      const rest = entry.rest;
      const seated = entry.sit !== null || rest === 'sit';
      const seat = entry.sit === null ? null : SEATS[entry.sit];
      if (seat) entry.lastDrop = seat.h - SEAT_HIP; // จำไว้ให้ตอนลุก ตัวค่อยๆ ยืดขึ้น ไม่วูบ
      else if (rest === 'sit') entry.lastDrop = FLOOR_SIT_DROP;
      // ก้าวขึ้นขั้นเตี้ย (pos.y กระโดดทีละ 0.5) → ภาพไล่ตามเร็วๆ · ลอย/ตก = ตามจริงทันที
      // เดินขึ้นเนินลาด (ต่างทีละไม่กี่ ซม.) ไม่ต้องไล่ ไม่งั้นภาพตามหลังจนเท้าจมพื้นตอนเดินขึ้นเขา
      const rising = entry.pos.y - entry.viewY > 0.08 && entry.pos.y - entry.viewY < 0.6 && entry.vy === 0;
      entry.viewY = rising ? entry.viewY + (entry.pos.y - entry.viewY) * (1 - Math.exp(-dt * 20)) : entry.pos.y;
      const bob = entry.swim === 'surface' ? swellAt(entry.pos.x, entry.pos.z, now / 1000) : 0;
      entry.av.root.position.set(entry.pos.x, entry.viewY + bob, entry.pos.z);
      const ladder = inSky() ? ladderGrip(entry.pos.x, entry.viewY, entry.pos.z) : null;
      entry.av.root.rotation.order = 'YXZ'; // หันก่อนแล้วค่อยเอน ไม่งั้นเอนผิดทางตอนหันข้าง
      entry.av.root.rotation.x = duel.leanOf(entry); // ถูกแรงลมดีดถอย: ตัวเอนหลังแล้วตั้งตรงตอนลง
      const skyMe = inSky() && id === myId;
      const spin = skyMe && !reducedMotion.matches ? stride.rotation() : 0;
      entry.av.root.rotation.y = ladder ? Math.PI : entry.ry + spin; // หันเข้าหาบันไดเสมอ ตอนลงก็ไม่หันหลังให้
      if (!inSky() && entry.sit === null) contacts.follow(entry.contact, entry.pos.x, entry.viewY, entry.pos.z, (x, z) => Math.max(land.groundAt(x, z), land.climb?.surfaceAt(x, z, entry.viewY, 0.1) ?? -Infinity));
      // Man 12-04 ให้เอาการโยกเองบนพรมแดงออก (ไฟพื้นยังกะพริบตามเพลงเหมือนเดิม) · ท่าเต้นยังกดจากอีโมตได้
      const motion = trackMotion(entry, dt, seated);
      const celebrating = skyMe && parkour.trial.victory >= 0;
      if (celebrating) {
        const elapsed = parkour.trial.victory;
        entry.av.root.position.y += victoryLift(elapsed,reducedMotion.matches);
        entry.av.root.rotation.y = reducedMotion.matches ? 0 : angleLerp(entry.ry,0,THREE.MathUtils.smoothstep(elapsed,0,.65));
        if (elapsed > .52 && elapsed - animDt <= .52) entry.av.play('party');
      }
      entry.av.update(animDt, { celebrating, speed: entry.speed, seated, rest, swim: entry.swim ?? null, seat: seat?.kind ?? (rest === 'sit' ? 'floor' : undefined), seatHeight: seat?.h, ladder, ...motion });
      // ใช้น้ำหนักท่าจากเฟรมเดียวกับที่พับเข่าและชายผ้า ไม่ให้เท้าลอดพื้นตอนลุก
      const flip = duel.dismount(id, now);
      if (flip != null) {
        // หมุนโมเดลรอบสะโพก ตำแหน่งต่อสู้ยังยึดจุดลงจากหลังที่เซิร์ฟเวอร์ส่งมา
        const angle = -flip * 2 * Math.PI;
        entry.av.root.rotation.x += angle;
        entry.av.root.position.y += .91 * (1-flip) + 1.04 * Math.sin(flip*Math.PI) + .79 * (1-Math.cos(angle));
        const shift = .79 * Math.sin(angle);
        entry.av.root.position.x -= Math.sin(entry.ry) * shift;
        entry.av.root.position.z -= Math.cos(entry.ry) * shift;
      }
      const bearing = duel.rider(id);
      if (bearing != null) {
        const turn = Math.atan2(Math.sin(entry.ry - bearing), Math.cos(entry.ry - bearing));
        entry.av.root.rotation.y = bearing;
        entry.av.root.position.y += 0.91;
        ridingPose(entry.av.debugModel().bones, 1, turn);
      }
      entry.av.root.position.y += (entry.lastDrop ?? 0) * entry.av.sitAmount();
      if (entry.swim) swimTrail(entry, dt);
      drawFishing(id, entry, now);
    }
    fx.update(animDt);
    if (mapId === 'park') {
      chill.update(animDt, Boolean(music), reducedMotion.matches);
      if (!inSky()) wingwright.update(animDt, camera);
      pond.update(animDt);
    }
    updateFishing(dt, now);
    noticeFlyer();
    animateGround(now);
    if (!inLounge() || duel.inArena() || duel.watching() || tracks.open()) mapView.exit();
    if (!mapView.active()) kickFov(dt);
    if (tracks.open()) tracks.focus(camera, dt);
    else followCamera(dt);
    duel.clearSight(camera.position, focus);
    frameNo += 1;
    if (!renderer.shadowMap.autoUpdate && frameNo % TIERS[quality].shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
    if (!document.hidden) auto?.frame(now);
    const cards = tracks.open(); // ห้อง UNO มีท้องฟ้าและแสงของตัวเอง
    sky.hide(cards);
    if (cards) lightCards();
    else if (!inSky()) sky.update(dt, now, { camera, focus: mapView.active() ? camera.position : focus, inArena: duel.inArena() || duel.watching(), city: mapId === 'roof', snowy: season === 'snow' && mapId !== 'roof', groundAt: land.groundAt });
    const arenaView = duel.inArena() || duel.watching();
    // ลานใหญ่กว้างกว่าระยะหมอกของลานปกติ ฝั่งตรงข้ามจะจมหายไปในหมอก
    if (arenaView && !cards && duel.arenaHalf() > 9) Object.assign(scene.fog, { near: 40, far: 78 });
    // หรี่ฉากตอนออกไม้ตาย · sky.update ตั้งค่าเต็มใหม่ทุกเฟรม จึงคูณทับได้โดยไม่มืดสะสม
    const mood = arenaView && !cards && !inSky() ? duel.mood() : null;
    if (mood) dimScene(scene, [hemi, sun], mood.dim, mood.tint);
    underwater.update(camera, dt, Math.min(1, 0.12 + sun.intensity / 3), inPark() && !arenaView && !cards);
    swimHud.show(inPark() && !arenaView && !cards ? me()?.swim ?? null : null);
    chart.update(now, me(), avatars, arenaView || !inPark() || cards);
    mapRoot.visible = !arenaView && !cards && mapId === 'park';
    sharedRoot.visible = !arenaView && !cards;
    if (roof) roof.root.visible = !arenaView && !cards && mapId === 'roof';
    duel.showArena(arenaView);
    landscape.sky.visible = !arenaView && !cards && !inSky() && !softwareGpu;
    const loungeView = !arenaView && !inSky() && !cards;
    const parkView = loungeView && mapId === 'park';
    const shadowRadius = parkView ? LOUNGE_SHADOW_RADIUS : loungeView ? ROOF_SHADOW_RADIUS : LOCAL_SHADOW_RADIUS;
    if (shadowCamera.right !== shadowRadius) {
      Object.assign(shadowCamera, { left: -shadowRadius, right: shadowRadius, top: shadowRadius, bottom: -shadowRadius });
      shadowCamera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
    if (loungeView) {
      // ตรึงขอบแผนที่เงาไว้กับฉาก เพื่อให้เงาไม่เลื่อนตามผู้เดิน
      sun.target.position.set(0, 0, 0);
      sun.position.copy(sky.light).setLength(70);
      if (parkView) landscape.tick(now, mapView.active() ? camera.position : focus, scene.fog, sky.current());
      else landscape.tickSky(now, scene.fog, sky.current());
      if (!parkView) roof.update(animDt, { night: sky.current().lamp, music: Boolean(music), calm: reducedMotion.matches });
    }
    render();
    placeTags(container.clientWidth, container.clientHeight);
    if (inSky() || arenaView || cards || mapView.active()) emitQuad(null);
    else reportScreen();
  }
  requestAnimationFrame(frame);

  // ---------- ซูม: ล้อเมาส์ / ถ่างสองนิ้ว / ปุ่ม + − ----------
  function setZoom(next) {
    if (mapView.active()) return mapView.zoom(next / zoom);
    zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
    placeCamera();
  }
  // ล้อเมาส์ = ซูม (เดิมในลานใช้สลับอาวุธ · ระบบอาชีพไม่มีการสลับแล้ว)
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); // ไม่งั้นหน้าเว็บเลื่อนไปด้วย (Mac ปัดข้าง = ย้อนหน้าเว็บ)
    // trackpad ปัดสองนิ้วไปข้างๆ = หมุนกล้อง (เอาแกนที่ปัดแรงกว่า ไม่งั้นซูมกับหมุนปนกัน)
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      turnCamera(-e.deltaX * SWIPE_TURN * (settings().sens / 100), 0);
      return placeCamera();
    }
    setZoom(zoom * Math.exp(e.deltaY * 0.0012));
  }, { passive: false });
  const touches = new Map(); // pointerId → {x, y}
  let pinchFrom = null; // { dist, zoom } ตอนเริ่มถ่างนิ้ว
  const pinchDist = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  // ---------- หมุนกล้อง: กดปุ่มไหนของเมาส์/trackpad ค้างแล้วลากก็ได้ · R = กลับมุมเดิม ----------
  // ซ้ายต้องลากเกิน TAP_SLOP ก่อน ไม่งั้นคลิกเดิน/ล็อกเมาส์/ตีจะกลายเป็นหมุน (trackpad/Mac ลากด้วยนิ้วเดียวง่ายสุด)
  let orbit = null; // { id, x, y, moved }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // ไม่ให้เมนูคลิกขวาเด้งทับตอนหมุน
  canvas.addEventListener('pointerdown', (e) => {
    if (combat.isLocked() || e.pointerType !== 'mouse' || e.button > 2) return;
    const left = e.button === 0;
    if (!left) e.preventDefault();
    orbit = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: !left };
    try {
      canvas.setPointerCapture(e.pointerId); // ลากออกนอกลานก็ยังหมุนต่อ
    } catch {
      // pointer หายไปก่อน (เช่น ปล่อยเมาส์เร็วมาก) → หมุนได้เฉพาะในกรอบลาน ไม่เป็นไร
    }
    if (!left) canvas.classList.add('is-orbiting');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (orbit?.id !== e.pointerId) return;
    if (!e.buttons || combat.isLocked()) return endOrbit(e); // ปล่อยนอกหน้าต่าง/เพิ่งล็อกเมาส์ → เลิกหมุน
    const dx = e.clientX - orbit.x;
    const dy = e.clientY - orbit.y;
    if (!orbit.moved) {
      if (Math.hypot(dx, dy) <= TAP_SLOP) return;
      orbit.moved = true;
      dragged = true;
      downAt = null; // ลากแล้ว ปล่อยปุ่มไม่นับเป็นคลิก
      cancelPress();
      canvas.classList.add('is-orbiting');
    }
    turnCamera(dx * orbitSpeed(), dy * orbitSpeed());
    duel.steer(dx, dy, camYaw, settings().sens / 100);
    orbit.x = e.clientX;
    orbit.y = e.clientY;
    placeCamera();
  });
  // เมาส์ไม่ได้ล็อก: กดท่าค้างแล้วชี้พื้น = เล็งไปจุดนั้น
  const aimRay = new THREE.Raycaster();
  const arenaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const spotOnGround = new THREE.Vector3();
  canvas.addEventListener('pointermove', (e) => {
    const entry = me();
    if (!entry || e.buttons || e.pointerType !== 'mouse' || combat.isLocked() || !duel.aiming()) return;
    const rect = canvas.getBoundingClientRect();
    aimRay.setFromCamera({ x: ((e.clientX - rect.left) / rect.width) * 2 - 1, y: 1 - ((e.clientY - rect.top) / rect.height) * 2 }, camera);
    if (aimRay.ray.intersectPlane(arenaPlane, spotOnGround)) duel.pointAt(spotOnGround.x - entry.pos.x, spotOnGround.z - entry.pos.z, e.clientX, e.clientY);
  });
  const endOrbit = (e) => {
    if (orbit?.id !== e.pointerId) return;
    orbit = null;
    canvas.classList.remove('is-orbiting');
  };
  canvas.addEventListener('pointerup', endOrbit);
  canvas.addEventListener('pointercancel', endOrbit);

  // นิ้วเดียวลาก = หมุนกล้อง (มือถือไม่มีคลิกขวา) · ต้องลากเกิน TAP_SLOP ก่อน ไม่งั้นแตะสั้นๆ เพื่อเดินจะกลายเป็นหมุน
  let swipe = null; // { id, x, y, moved }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return; // ถ่างนิ้วซูม = จอสัมผัสเท่านั้น
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    swipe = touches.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false } : null;
    if (touches.size === 2) pinchFrom = { dist: pinchDist(), zoom };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchFrom && touches.size === 2) {
      downAt = null; // กำลังถ่างนิ้ว → ปล่อยนิ้วแล้วอย่านับเป็นแตะเพื่อเดิน
      const distance = Math.max(1, pinchDist());
      setZoom(pinchFrom.zoom * (pinchFrom.dist / distance));
      if (mapView.active()) pinchFrom.dist = distance;
      return;
    }
    if (swipe?.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (!swipe.moved && Math.hypot(dx, dy) <= TAP_SLOP) return;
    swipe.moved = true;
    downAt = null; // ลากหมุนแล้ว ปล่อยนิ้วไม่ต้องเดิน
    turnCamera(dx * orbitSpeed(), dy * orbitSpeed());
    duel.steer(dx, dy, camYaw, settings().sens / 100);
    swipe.x = e.clientX;
    swipe.y = e.clientY;
    placeCamera();
  });
  const endTouch = (e) => {
    touches.delete(e.pointerId);
    if (swipe?.id === e.pointerId) swipe = null;
    if (touches.size < 2) pinchFrom = null;
  };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  // ---------- input: แตะพื้น = เดิน · แตะที่นั่ง = ไปนั่ง ----------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  // ลานประลองแบบไม่ล็อกเมาส์: คลิก = ตี · กดนิ่งค้าง = ชาร์จ (ลากก่อนครบเวลา = หมุนกล้อง ไม่ตี)
  const dragFight = (e) => settings().drag && duel.inArena() && e.pointerType === 'mouse';
  let press = null; // { timer, held }
  function cancelPress() {
    if (!press || press.held) return;
    clearTimeout(press.timer);
    press = null;
  }
  function endPress(tap) {
    if (!press) return;
    const { timer, held } = press;
    clearTimeout(timer);
    press = null;
    if (!held && tap) duel.attack(true);
    if (held || tap) duel.attackUp();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || combat.isLocked() || !dragFight(e)) return;
    endPress(false);
    const p = { held: false };
    p.timer = setTimeout(() => {
      p.held = true;
      duel.attack(true);
    }, PRESS_MS);
    press = p;
  });
  canvas.addEventListener('pointerup', () => endPress(true));
  canvas.addEventListener('pointercancel', () => endPress(false));
  window.addEventListener('blur', () => endPress(false));
  canvas.addEventListener('pointerdown', (e) => (downAt = e.button === 0 && !combat.isLocked() ? { x: e.clientX, y: e.clientY } : null));
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > TAP_SLOP || !me()) return;
    downAt = null;
    container.focus({ preventScroll: true });
    // ในลานประลองบนคอม: คลิกลาน = ล็อกเมาส์เข้าโหมดสู้ (ไม่ใช่คลิกเดิน)
    if (dragFight(e)) return; // ตีไปแล้วใน endPress
    if (duel.inArena() && e.pointerType === 'mouse') return combat.lock();
    if (mapView.active()) return;
    if (inSky() || duel.watching()) return; // คนดูแตะพื้นไม่เดิน
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    if (inPark() && parkour.pick(raycaster)) return;
    const seatHit = !duel.inArena() && raycaster.intersectObjects(mapId === 'roof' ? roof.seatHits : seatHits)[0];
    if (seatHit) {
      const index = seatHit.object.userData.seat;
      if (seatTaken(index)) return onNotice('ที่นั่งนี้มีคนนั่งแล้ว');
      walkTo = { x: SEATS[index].x, z: SEATS[index].z, seat: index };
      return;
    }
    const floorHit = raycaster.intersectObjects(mapId === 'roof' && !duel.inArena() ? roof.floor : floor).find(hit => duel.inArena() === Boolean(hit.object.userData.arenaFloor)); // บล็อกพื้น/ภูเขาทุกชั้น → แตะยอดเขาก็เดินไปได้
    if (floorHit) walkTo = { x: land.clampX(floorHit.point.x), z: land.clampZ(floorHit.point.z) };
  });

  // ---------- คีย์บอร์ด: รับทั้งหน้าเว็บ ไม่ต้องคลิกที่ลานก่อน ----------
  // ยกเว้น: กำลังพิมพ์ / โฟกัสอยู่ที่ตัวควบคุมที่ใช้ปุ่มเหล่านี้เอง
  // เดิน/กระโดด/ต่อย = ปุ่มที่ผู้เล่นตั้งเอง (keybinds.js) · ที่เหลือในลานฟังเพลงเป็นปุ่มตายตัว
  const MOVE_ACTIONS = new Set(['up', 'down', 'left', 'right']);
  const zoomIn = () => setZoom(zoom / ZOOM_STEP);
  const zoomOut = () => setZoom(zoom * ZOOM_STEP);
  const BOUND_ACTIONS = {
    jump: () => gesture('jump'),
    attack: () => gesture('punch'), // นอกลานประลอง ปุ่มโจมตี = ต่อย
  };
  const ACTION_KEYS = {
    KeyE: toggleSit,
    KeyC: () => setRest('sit'),
    KeyZ: () => setRest('lie'),
    KeyH: () => setRest('hello'),
    Equal: zoomIn, // ปุ่ม = / + ข้าง backspace
    NumpadAdd: zoomIn,
    Minus: zoomOut,
    NumpadSubtract: zoomOut,
    KeyR: resetView,
    KeyV: cycleQuality,
    KeyP: toggleFps,
  };
  const isTyping = (t) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  const ownsArrows = (t) => t instanceof HTMLElement && Boolean(t.closest('[role="tablist"], [role="radiogroup"]'));
  const isButton = (t) => t instanceof HTMLElement && /^(BUTTON|A|SUMMARY)$/.test(t.tagName);
  const canControl = (e) => me() && onScreen && !paused && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target);
  // แตะปุ่มสั้นมาก (กด-ปล่อยจบก่อนเฟรมถัดไป) ต้องยังเดินได้ ≥ 1 ก้าว → ค้างปุ่มไว้อย่างน้อย MIN_HOLD_MS
  const MIN_HOLD_MS = 110;
  const pressedAt = new Map();
  const releaseTimers = new Map();

  // ในลาน ถ้ากลิ้งใช้ Shift (ค่าเริ่มต้น) → Shift ไม่วิ่ง ไม่งั้นกดกลิ้งทีไรวิ่งค้างไปด้วย · ลานฟังเพลง Shift วิ่งเหมือนเดิม
  const shiftRuns = (e) => e.shiftKey && !(duel.inArena() && keyOf('roll').startsWith('Shift'));
  // ปุ่มตอนดู: Esc = เลิกดู · ปรับกล้อง/ภาพ/เต็มจอได้ · ปุ่มเดิน/กระโดด/ท่าทางไม่ทำอะไร
  const WATCH_KEYS = new Set(['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', 'KeyR', 'KeyV', 'KeyP']);
  function watchKey(e, action) {
    if (e.code === 'Escape') {
      // Esc ที่ใช้ปิดแผงไปแล้ว (lounge-panels.js สั่ง preventDefault) ไม่นับเป็นเลิกดู
      if (!e.repeat && !e.defaultPrevented) onDuelWatch?.(null);
      return;
    }
    if (isButton(e.target) && (e.code === 'Space' || e.code === 'Enter')) return; // กดปุ่มที่โฟกัสตามปกติ
    if (action === 'fullscreen') {
      if (!e.repeat) toggleCombatScreen();
    } else if (WATCH_KEYS.has(e.code)) {
      if (!e.repeat) ACTION_KEYS[e.code]();
    } else if (!MOVE_ACTIONS.has(action) && action !== 'jump') return;
    e.preventDefault(); // ปุ่มเดิน/กระโดดไม่ให้หน้าเว็บเลื่อน
  }
  window.addEventListener('keydown', (e) => {
    running = !mapView.active() && shiftRuns(e);
    if (tracks.open() || !canControl(e)) return;
    const action = actionOf(e.code);
    if (mapView.active()) {
      if (isButton(e.target) && (e.code === 'Space' || e.code === 'Enter')) return;
      if (e.code === 'Escape' && !e.defaultPrevented) mapView.exit();
      else if (!mapView.key(e.code, true)) return;
      return e.preventDefault();
    }
    if (!action && e.code === 'KeyM' && inPark() && !duel.inArena() && !duel.watching()) {
      if (!e.repeat) chart.open();
      return e.preventDefault();
    }
    if (chart.active()) return;
    if (duel.watching()) return watchKey(e, action);
    if (inPark() && !e.repeat && e.code === 'KeyF' && (!action || action === 'attack')
      && parkour.enter()) return e.preventDefault();
    if (duel.inArena()) {
      // Tab บนปุ่ม/แผงที่โฟกัสอยู่ = เลื่อนโฟกัสตามปกติ (คนใช้คีย์บอร์ด) ไม่ใช่ล็อกเป้า
      if (action === 'lockon' && e.code === 'Tab' && isButton(e.target)) return;
      if (action === 'fullscreen' && !isButton(e.target)) {
        if (!e.repeat) toggleCombatScreen();
        return e.preventDefault();
      }
      if (e.code === 'KeyT' && !action && !e.repeat && duel.closeTips()) return e.preventDefault(); // เข้าใจแล้ว ปิดการสอน
      if (duel.key(action, true, e.repeat)) return e.preventDefault();
    }
    // Space/Enter บนปุ่มที่โฟกัสอยู่ = กดปุ่มตามปกติ ไม่ใช่กระโดด
    const onButton = isButton(e.target) && (e.code === 'Space' || e.code === 'Enter');
    if (chainMate && e.code === 'KeyE') {
      haulHeld = true;
      return e.preventDefault();
    }
    if (action === 'jump' && !onButton) flyHeld = true;
    if (MOVE_ACTIONS.has(action)) {
      if (ownsArrows(e.target) && e.code.startsWith('Arrow')) return;
      clearTimeout(releaseTimers.get(action)); // กดซ้ำเร็วๆ อย่าให้การปล่อยครั้งก่อนมาตัด
      if (!keys.has(action)) pressedAt.set(action, performance.now());
      keys.add(action);
    } else if (BOUND_ACTIONS[action] && !onButton) {
      if (!e.repeat) BOUND_ACTIONS[action]();
    } else if (ACTION_KEYS[e.code] && !onButton) {
      if (!e.repeat) ACTION_KEYS[e.code]();
    } else return;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (mapView.active() && mapView.key(e.code, false)) return;
    running = shiftRuns(e);
    const action = actionOf(e.code);
    duel.key(action, false, false); // ปล่อยปุ่มบล็อก = ลดการ์ด
    if (action === 'jump') flyHeld = false;
    if (e.code === 'KeyE') haulHeld = false;
    if (!MOVE_ACTIONS.has(action)) return;
    const held = performance.now() - (pressedAt.get(action) ?? 0);
    if (held >= MIN_HOLD_MS) keys.delete(action);
    else releaseTimers.set(action, setTimeout(() => keys.delete(action), MIN_HOLD_MS - held));
  });
  const releaseKeys = () => {
    mapView.release();
    keys.clear();
    running = false;
    flyHeld = false;
    haulHeld = climbHeld = false;
    duel.cancelAim(); // ปุ่มที่ค้างอยู่จะไม่มีวันได้รับการปล่อย
    duel.block(false); // สลับหน้าต่างตอนยกการ์ดค้าง → ไม่ให้การ์ดค้าง
  };
  window.addEventListener('blur', releaseKeys);
  document.addEventListener('visibilitychange', releaseKeys);

  return {
    // ใช้ตอน ?debug=1: ดูตำแหน่งตัวละครทุกตัว
    debug: () => [...avatars.entries()].map(([id, e]) => ({ id, me: id === myId, x: +e.pos.x.toFixed(2), y: +e.pos.y.toFixed(2), z: +e.pos.z.toFixed(2), ry: +e.ry.toFixed(2), sit: e.sit, held: e.av.held(), fish: Boolean(e.fish), grounded: e.grounded, swim: e.swim, wing: e.av.wing()?.id ?? null })),
    // ใช้ตอน ?debug=1 / ทดสอบ: ย้ายตัวเราไปจุดนั้นทันที (pane ถูกซ่อน = เฟรมช้า เดินจริงไม่ทัน)
    // วัดเวลาวาดจริงต่อเฟรม (ms) โดยสั่งวาดติดกัน n เฟรมแล้วรอการ์ดจอทำเสร็จ (readPixels บังคับรอ)
    // ใช้ได้แม้ pane/แท็บถูกซ่อน (ตอนซ่อน rAF หยุด ป้าย FPS จึงวัดไม่ได้) · tris = จำนวนสามเหลี่ยมต่อเฟรม
    // จำลอง n เฟรมห่างกัน 16.7 ms แล้วจับเวลาทีละเฟรม (รวมรอ GPU) → ดูว่าเฟรมไหนพุ่ง
    debugFrames: (n = 120) => {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      const times = [];
      let t = Math.max(performance.now(), last);
      for (let i = 0; i < n; i += 1) {
        t += 1000 / 60;
        const t0 = performance.now();
        step(t);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        times.push(performance.now() - t0);
      }
      const sorted = [...times].sort((a, b) => a - b);
      return { avg: +(times.reduce((a, b) => a + b, 0) / n).toFixed(2), p50: +sorted[n >> 1].toFixed(2), max: +sorted[n - 1].toFixed(2), spikes: times.map((v, i) => [i, +v.toFixed(1)]).filter(([, v]) => v > 3 * sorted[n >> 1] && v > 8) };
    },
    debugPerf: (n = 30) => {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now();
      for (let i = 0; i < n; i += 1) render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = (performance.now() - t0) / n;
      return { ms: +ms.toFixed(2), fps: Math.round(1000 / ms), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, px: [renderer.domElement.width, renderer.domElement.height], bloom: Boolean(bloom?.composer) };
    },
    debugRender: () => ({ visible, asleep: sleeper.asleep(), calls: renderer.info.render.calls, frame: renderer.info.render.frame, cam: camera.position.toArray(), bloom: Boolean(bloom?.composer) }),
    debugAv: (id) => avatars.get(id ?? myId)?.av, // ตรวจท่า/กระดูกของโมเดล (เฉพาะ ?debug)
    debugScene: () => ({ scene, camera, renderer, render }), // ส่องใกล้ๆ ด้วยกล้องเอง (เฉพาะ ?debug)
    // ตั้งเวลา/อากาศปลอม (เฉพาะ ?debug): debugSky({ now: ms, weather: { code, cloud, wind, temp } }) · null = กลับของจริง
    debugSky: (next) => sky.override(next),
    debugSkyState: () => sky.state(),
    debugFx: () => fx, // ทดสอบเอฟเฟกต์ (เปิดได้เฉพาะ ?debug) · ประกายหายเร็วเกินกว่าจะจับภาพตอนตีจริง
    debugTrial: () => ({ ...parkour.trial, ...stride.state, active: parkour.active(), grounded: me()?.grounded }),
    debugParkour: (i) => parkour.debugAt(i), // วางตัวที่แท่นนั้นเพื่อดูภาพ (เซิร์ฟเวอร์ไม่นับเป็นการผ่าน)
    debugClimb: () => land.climb,
    debugMove: (x, z, y) => { // ใส่ y = ปล่อยตัวลงมาจากความสูงนั้น
      const entry = me();
      if (!entry) return;
      if (y !== undefined) Object.assign(entry, { grounded: false, vy: 0 }).pos.y = y;
      entry.pos.x = land.clampX(x);
      entry.pos.z = land.clampZ(z);
      entry.ry = Math.atan2(0, 1);
      sendPose(performance.now(), true);
    },
    tracks,
    debugDuel: () => duel.debugState(),
    debugPlay: (...args) => duel.debugPlay(...args),
    debugItems: () => [...ground.entries()].map(([id, g]) => ({ id, kind: g.kind, x: g.x, z: g.z })),
    // รายชื่อทั้งห้อง (ตอนเข้าห้อง/ต่อใหม่) — ล้างของเก่าทิ้งแล้ววาดใหม่หมด
    reset(list, you, items = [], duels = [], wins = {}, champ = null, map = DEFAULT_MAP) {
      duel.close(); // ต่อใหม่ = socket ใหม่ → แมตช์เดิม (ถ้ามี) server ปรับแพ้ไปแล้ว
      for (const id of [...avatars.keys()]) remove(id);
      showMap(map);
      myId = you;
      tracks.sync();
      lastSent = '';
      list.forEach(add);
      setItems(items);
      setWins(wins);
      setChampion(champ);
      for (const m of duels) duel.track(m); // เข้าห้องตอนมีคนประลองอยู่ → ซ่อนตัวคนที่อยู่ในลาน
    },
    setWins,
    setChampion,
    setWeather: (w) => sky.setWeather(w),
    setHour: (hour) => sky.setHour(hour),
    setSeason(season) { pickedSeason = season; },
    // server เปลี่ยนแมพของห้อง พร้อมจุดเกิดใหม่ของทุกคน
    setMap({ map, poses }) {
      const entry = me();
      if (entry) stopFishing(entry);
      if (inSky()) parkour.tick(null, true, performance.now()); // ปิดด่านบนเมฆก่อน แล้ว leaveSky คืนตัวกับกล้อง
      leaveSky();
      showMap(map);
      setItems([]);
      for (const { id, pose } of poses) {
        const other = avatars.get(id);
        if (!other) continue;
        Object.assign(other, { sit: null, rest: null, glide: false, fly: false, fish: false, swim: null, target: pose });
        if (id === myId && duel.inArena()) movedPose = pose;
        else if (id === myId || !duel.hides(id)) placeAt(other, pose);
      }
      if (!inLounge()) return;
      if (entry) onRest?.(null);
      resetView();
      snapCamera();
      lastSent = '';
      sendPose(performance.now(), true);
    },
    // เหตุการณ์ลานประลองจาก server (app.js ส่งต่อมา)
    duel: {
      start: (m) => duel.start(m),
      state: (m) => duel.state(m),
      hit: (ev) => duel.hit(ev),
      swing: (ev) => duel.swing(ev),
      shot: (ev) => duel.shot(ev),
      shotEnd: (ev) => duel.shotEnd(ev),
      end: (ev) => duel.end(ev),
      close: (ev) => duel.close(ev),
      pose: (ev) => duel.pose(ev),
      act: (ev) => duel.act(ev),
      skill: (ev) => duel.skill(ev),
      charge: (ev) => duel.charge(ev),
      parry: (ev) => duel.parry(ev),
      status: (ev) => duel.status(ev),
      dot: (ev) => duel.dot(ev),
      trap: (ev) => duel.trap(ev),
      trapEnd: (ev) => duel.trapEnd(ev),
      zone: (ev) => duel.zone(ev),
      orb: (ev) => duel.orb(ev),
      rift: (ev) => duel.rift(ev),
      pull: (ev) => duel.pull(ev),
      warp: (ev) => duel.warp(ev),
      kit: (ev) => duel.kit(ev),
      art: (ev) => duel.art(ev),
      six: (ev) => duel.six(ev),
      stamina: (values) => duel.stamina(values),
      dodge: (ev) => duel.dodge(ev),
      healed: (ev) => duel.healed(ev),
      left: (ev) => duel.left(ev),
      revive: (ev) => duel.revive(ev),
      revived: (ev) => duel.revived(ev),
      ko: (ev) => duel.ko(ev),
      heat: (ev) => duel.heat(ev),
      storm: (ev) => duel.storm(ev),
      inArena: () => duel.inArena(),
      practiceKey: (n) => duel.practiceKey(n),
      watch: (m) => duel.watch(m),
      unwatch: () => duel.unwatch(),
      watching: () => duel.watching(),
      matches: () => duel.matches(),
      players: () => duel.players(),
    },
    toggleFullscreen: toggleCombatScreen,
    add,
    remove,
    pose({ id, x, y, z, ry, sit, rest, glide, fly, fish, swim }) {
      const entry = avatars.get(id);
      if (!entry || id === myId) return;
      entry.target = { x, y: Number.isFinite(y) ? y : home.supportAt(x, z), z, ry };
      entry.sit = sit ?? null;
      entry.rest = rest ?? null;
      entry.glide = glide === true;
      entry.fly = fly === true;
      if (swim === 'dive' && entry.swim !== 'dive') splash(entry.pos.x, entry.pos.z, true);
      entry.swim = swim ?? null;
      if (fish === true && !entry.fish) entry.fishAt = performance.now(); // เพิ่งเหวี่ยงเบ็ด → เห็นทุ่นลอยไปตกน้ำ
      entry.fish = fish === true;
    },
    look(id, look) {
      const entry = avatars.get(id);
      if (!entry) return;
      entry.look = look;
      entry.av.setLook(look);
    },
    rename(id, name) {
      const entry = avatars.get(id);
      if (!entry) return;
      entry.name = name;
      entry.tag.rename(name);
      applyCrown(entry);
    },
    remoteGesture(id, type) {
      const entry = avatars.get(id);
      if (!entry || id === myId) return;
      entry.av.play(type);
      if (EMOTES[type]) entry.tag.emote(type);
      if (type === 'punch') checkPunched(entry);
    },
    softwareGpu, // CPU วาดอยู่ ของที่เปลืองเครื่อง (จอตัวอย่างสกิล) ให้ปิดไว้
    say(id, text) {
      avatars.get(id)?.tag.setTyping(false);
      avatars.get(id)?.tag.say(text);
    },
    typing: (id, on) => avatars.get(id)?.tag.setTyping(on),
    setItems,
    setHeld,
    dropHeld,
    gesture,
    toggleSit,
    toggleRest: setRest,
    setPaused(on) {
      paused = on;
      keys.clear();
    },
    setMyLook(look) {
      const entry = me();
      if (entry) entry.look = look;
      entry?.av.setLook(look);
      noticeFlyer();
    },
    setScreen(title, isPlaying) {
      music = isPlaying;
      screenTitle = title;
      drawScreen(title, isPlaying, mvOn);
    },
    // app.js วาง/เอาตัวเล่น YouTube ออกจากจอเวที → สลับจอระหว่างแบบตัวหนังสือกับพื้นมืดใต้วิดีโอ
    setMv(on) {
      if (mvOn === on) return;
      mvOn = on;
      drawScreen(screenTitle, music, on);
    },
    zoomBy(step) {
      setZoom(zoom * step);
    },
    resetView,
    // ใช้ตอน ?debug=1 / ทดสอบ: ดูมุมกล้องปัจจุบัน
    debugCamera: () => ({ yaw: +camYaw.toFixed(3), pitch: +camPitch.toFixed(3), y: +camera.position.y.toFixed(2) }),
    // ตั้งมุมกล้องตรงๆ (ใช้ทดสอบหน้าตาโมเดล · pane ลากเมาส์ขวาหมุนกล้องไม่ได้)
    debugView: (yaw, pitch) => {
      camYaw = yaw;
      camPitch = pitch;
      snapCamera();
    },
  };
}
