// หน้า "ฟังกับเพื่อน": เปิดห้องจากเพลงที่ฟังอยู่ เข้าห้องที่เปิดอยู่ ชวนเพื่อน และออกกลับไปฟังคนเดียว
import { isRoomId, normalizeRoomId, suggestRoomName } from './room-name.js';
import { move, pop } from './motion.js';
import { setCover } from './cover.js';
import { songName } from './song-name.js';
import { renderLobby } from './ui.js';

const $ = (id) => document.getElementById(id);
const REFRESH_MS = 15_000;

/** ask = { rooms() → Promise, roomId(), name() } · on = { enter(id), leave(), name(text), chat(), game() } */
export function createFriends({ ask, on }) {
  let timer = 0;
  let open = false;

  function note(text, isError = false) {
    $('room-note').textContent = text;
    $('room-note').classList.toggle('is-error', isError);
  }

  // คนที่ยังไม่ล็อกอินต้องมีชื่อก่อน เพื่อนจะได้รู้ว่าใคร
  function named() {
    if (!$('friend-name').value.trim()) $('friend-name').value = ask.name();
    const typed = $('friend-name').value.trim() || ask.name();
    if (typed) {
      on.name(typed);
      return true;
    }
    note('ใส่ชื่อก่อน เพื่อนจะได้รู้ว่าใคร', true);
    $('friend-name').focus();
    return false;
  }

  function enter(id) {
    if (named()) on.enter(id);
  }

  async function refresh() {
    const { rooms } = await ask.rooms().catch(() => ({ rooms: [] }));
    renderLobby(rooms.filter((room) => room.id !== ask.roomId()), enter);
  }

  $('room-name').value = suggestRoomName();
  $('room-name').addEventListener('input', () => note(''));
  $('room-dice').addEventListener('click', () => {
    $('room-name').value = suggestRoomName();
    note('');
    move($('room-dice').firstElementChild, [{ transform: 'rotate(-180deg)' }, { transform: 'none' }]);
  });
  $('room-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = normalizeRoomId($('room-name').value);
    if (!isRoomId(id)) {
      note('ชื่อห้องต้องมีตัวอักษรหรือตัวเลขอย่างน้อย 2 ตัว', true);
      return $('room-name').focus();
    }
    note('');
    enter(id);
  });
  for (const id of ['leave-room', 'side-leave']) $(id).addEventListener('click', on.leave);
  $('open-chat').addEventListener('click', on.chat);
  $('game-open-phone').addEventListener('click', on.game);
  $('copy-link').addEventListener('click', async () => {
    const url = location.href.replace(/[?&]debug=1/, '');
    try {
      await navigator.clipboard.writeText(url);
      $('copy-hint').textContent = 'คัดลอกแล้ว ส่งให้เพื่อนได้เลย';
      pop($('copy-link').firstElementChild);
      setTimeout(() => { $('copy-hint').textContent = 'คัดลอกลิงก์ชวนเพื่อน'; }, 2400);
    } catch {
      prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', url);
    }
  });

  return {
    show(visible) {
      open = visible;
      clearInterval(timer);
      if (!visible) return;
      if (!$('friend-name').value) $('friend-name').value = ask.name();
      refresh();
      timer = setInterval(() => !document.hidden && refresh(), REFRESH_MS);
    },
    /** เปลี่ยนห้องหรือเปลี่ยนเพลงแล้ว ให้หน้านี้ตามทัน */
    update(item, id) {
      $('room-id').textContent = id ?? '';
      $('sheet-room').textContent = id ?? '';
      $('side-room').textContent = id ? `ห้อง ${id}` : 'กับเพื่อน';
      $('lobby-title').textContent = id ? 'ห้องอื่นที่เปิดอยู่' : 'ห้องที่เปิดอยู่ตอนนี้';
      $('start-cover').hidden = !item;
      if (item && $('start-cover').dataset.video !== item.videoId) {
        $('start-cover').dataset.video = item.videoId;
        setCover($('start-cover'), item.videoId, 176);
      }
      $('start-title').textContent = item ? songName(item) : 'เปิดห้องฟังด้วยกัน';
      $('start-note').textContent = item ? 'เปิดห้องจากเพลงนี้ คิวของคุณตามเข้าไปด้วย' : 'ทุกคนได้ยินพร้อมกัน และช่วยกันเพิ่มเพลงได้';
    },
    refresh: () => open && refresh(),
  };
}
