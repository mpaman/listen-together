// ห้องรอ 2v2 ในเมนูประลอง: ทีมแดง/น้ำเงินฝั่งละ 2 ช่อง กดเลือก/ย้าย/ออก · ครบ 4 คน server เริ่มแมตช์ให้เอง
// server เป็นคนตัดสิน (duel.js § ห้องรอ 2v2) · ชื่อมาจากคนอื่น ใส่เป็นข้อความเท่านั้น
import { CLASS_NAMES, TEAM_SIZE, TEAMS } from './arena-rules.js';

const $ = (id) => document.getElementById(id);

export function createTeamLobby({ socket, getPick, toast }) {
  let teams = [[], []]; // [[{ id, name, cls }], [...]]

  const mine = () => {
    const at = teams.findIndex((members) => members.some((p) => p.id === socket.id));
    return at < 0 ? null : at;
  };
  const count = () => teams.flat().length;
  const send = (team) => socket.emit('duel:team', { team, ...(team === null ? {} : getPick()) }, (res) => res?.error && toast(res.error));

  function slot(player) {
    const li = document.createElement('li');
    if (!player) {
      li.className = 'is-empty';
      li.textContent = 'ว่าง';
      return li;
    }
    li.textContent = `${player.name}${player.id === socket.id ? ' (คุณ)' : ''} · ${CLASS_NAMES[player.cls] ?? ''}`;
    li.title = li.textContent;
    return li;
  }
  function card(members, team) {
    const box = document.createElement('div');
    box.className = 'duel-team-card';
    box.dataset.team = String(team);
    const head = document.createElement('h5');
    const name = document.createElement('span');
    name.textContent = TEAMS[team].name;
    const total = document.createElement('span');
    total.textContent = `${members.length}/${TEAM_SIZE}`;
    head.append(name, total);
    const list = document.createElement('ul');
    list.append(...Array.from({ length: TEAM_SIZE }, (_, i) => slot(members[i])));
    const btn = document.createElement('button');
    btn.type = 'button';
    const here = mine() === team;
    const full = !here && members.length >= TEAM_SIZE;
    if (here) btn.textContent = 'ออกจากทีม';
    else if (full) btn.textContent = 'เต็มแล้ว';
    else btn.textContent = mine() === null ? 'เข้าทีมนี้' : 'ย้ายมาทีมนี้';
    btn.disabled = full;
    btn.setAttribute('aria-label', `${btn.textContent} (${TEAMS[team].name})`);
    btn.addEventListener('click', () => send(here ? null : team));
    box.append(head, list, btn);
    return box;
  }
  let drawn = '';
  function render() {
    const box = $('duel-team-cols');
    if (!box) return;
    // วาดใหม่เฉพาะตอนรายชื่อเปลี่ยน (renderDuelButton ถูกเรียกบ่อย วาดซ้ำจะทำให้โฟกัสคีย์บอร์ดหลุด)
    const key = JSON.stringify([socket.id, teams]);
    if (key === drawn) return;
    drawn = key;
    box.replaceChildren(...teams.map(card));
  }

  return {
    mine,
    count,
    render,
    update(next) {
      const before = new Set(teams.flat().map((p) => p.id));
      teams = next ?? [[], []];
      const joined = teams.flat().find((p) => !before.has(p.id) && p.id !== socket.id);
      if (joined && mine() === null) toast(`${joined.name} รอเล่น 2v2 (${count()}/4) กดปุ่มประลองเพื่อเข้าทีม`, 'sword');
    },
    reset(next) {
      teams = next ?? [[], []];
      render();
    },
    // เปลี่ยนอาชีพหรือสกิลระหว่างรอ → ส่งชุดใหม่ในทีมเดิม
    syncPick() {
      const team = mine();
      if (team === null) return;
      const me = teams[team].find((p) => p.id === socket.id);
      const { cls, skills } = getPick();
      if (me.cls !== cls || ['q', 'r', 'v'].some((slot) => me.skills?.[slot] !== skills?.[slot])) send(team);
    },
  };
}
