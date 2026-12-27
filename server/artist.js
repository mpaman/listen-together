// หน้าศิลปิน: เพลงทั้งหมดที่ YouTube Music จัดไว้ให้ศิลปินคนนั้น เรียงจากเพลงที่คนฟังมากสุด
// ทางหลัก (InnerTube) ไม่กินโควตา · โดนบล็อกค่อยค้นชื่อด้วย Data API ซึ่งแพง จึงจำผลไว้ทั้งวัน
import { artOf, flat, parseRow, runsOf } from './ytm-search.js';
import { parseClock } from './ytmusic.js';
import { isVideoId, thumbnailFor } from './youtube.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PARTIAL_MS = 10 * 60 * 1000;
const CACHE_MAX = 60; // คนละไม่เกิน 500 เพลง เก็บมากกว่านี้แรมของ Render ฟรีจะตึง
const PAGES_MAX = 5; // หน้าละ 100 เพลง
const isArtistId = (id) => typeof id === 'string' && /^UC[\w-]{22}$/.test(id);

// JSON ของ YouTube ซ้อนลึกและเปลี่ยนชั้นบ่อย จึงหาด้วยชื่อกล่องแทนการไล่ตามเส้นทางตายตัว
function findAll(node, key, out = []) {
  if (!node || typeof node !== 'object') return out;
  for (const [name, value] of Object.entries(node)) {
    if (name === key) out.push(value);
    else findAll(value, key, out);
  }
  return out;
}

/** ศิลปินของเพลงจากบรรทัดรอง · มีหลายคนให้คนที่ชื่อตรงก่อน */
export function artistIdIn(runs, name) {
  const people = (runs ?? []).map((run) => ({ text: run.text, id: run.navigationEndpoint?.browseEndpoint?.browseId })).filter((run) => isArtistId(run.id));
  return (people.find((run) => flat(run.text) === flat(name)) ?? people[0])?.id ?? null;
}

// แถวในเพลย์ลิสต์ "เพลงยอดนิยม" เก็บความยาวไว้คนละคอลัมน์กับแถวผลค้น
export function parseTopRow(row) {
  const title = runsOf(row, 0);
  const videoId = row?.playlistItemData?.videoId;
  const sec = parseClock(row?.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text);
  if (!isVideoId(videoId) || !title.length) return null;
  const art = artOf(row);
  return {
    videoId, title: title.map((run) => run.text).join(''), channel: runsOf(row, 1).map((run) => run.text).join(''),
    thumb: thumbnailFor(videoId), ...(sec > 0 && { sec }), ...(art && { art }),
  };
}

const unique = (songs) => [...new Map(songs.filter(Boolean).map((song) => [song.videoId, song])).values()];
const rowsIn = (items) => (items ?? []).map((item) => item.musicResponsiveListItemRenderer).filter(Boolean);
const nextToken = (items) => items?.at(-1)?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;

async function topSongs(call, browseId) {
  let items = findAll(await call('browse', { browseId }), 'musicPlaylistShelfRenderer')[0]?.contents;
  const songs = rowsIn(items).map(parseTopRow);
  for (let page = 1; page < PAGES_MAX && nextToken(items); page += 1) {
    // หน้าถัดไปพัง = ใช้เท่าที่ได้ ดีกว่าทิ้งร้อยเพลงแรก
    const more = await call('browse', { continuation: nextToken(items) }).catch(() => null);
    items = findAll(more, 'continuationItems')[0];
    songs.push(...rowsIn(items).map(parseTopRow));
  }
  return songs;
}

/** call = เรียก YouTube Music · songs(ชื่อ) = ค้นเพลงฟรี · paid(ชื่อ) = ค้นด้วยโควตา หรือ null เมื่องบหมด */
export function createArtists({ call, songs, paid, now = Date.now, log = console.error }) {
  const cache = new Map();

  async function idOf({ videoId, name }) {
    const queue = await call('music/get_queue', { videoIds: [videoId] });
    const direct = artistIdIn(findAll(queue, 'longBylineText')[0]?.runs, name);
    if (direct) return direct;
    const rows = findAll(await call('search', { query: name }), 'musicResponsiveListItemRenderer');
    const byName = rows.flatMap((row) => runsOf(row, 1)).filter((run) => flat(run.text) === flat(name));
    return artistIdIn(byName, name);
  }

  async function fromMusic(wanted) {
    const id = await idOf(wanted);
    if (!id) return null;
    const page = await call('browse', { browseId: id });
    const header = page.header?.musicImmersiveHeaderRenderer ?? page.header?.musicVisualHeaderRenderer;
    const name = header?.title?.runs?.[0]?.text ?? wanted.name;
    const shelf = findAll(page.contents, 'musicShelfRenderer')[0];
    const all = shelf?.title?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId ?? shelf?.bottomEndpoint?.browseEndpoint?.browseId;
    let found = all ? await topSongs(call, all) : [];
    if (all && !found.length) found = await topSongs(call, all); // บางครั้ง YouTube ตอบรายการว่างมา ถามซ้ำแล้วได้ครบ
    const partial = Boolean(all) && !found.length;
    // ศิลปินที่มีไม่กี่เพลงไม่มีเพลย์ลิสต์รวม ใช้แถวบนหน้าศิลปินต่อด้วยผลค้น
    if (!found.length) found = [...rowsIn(shelf?.contents).map((row) => parseTopRow(row) ?? parseRow(row)), ...ofArtist(await songs(name), name)];
    return { name, photo: artOf(header), songs: unique(found), ranked: Boolean(all) && !partial, partial };
  }

  const ofArtist = (items, name) => items.filter((item) => flat(`${item.channel} ${item.title}`).includes(flat(name)));

  async function load(wanted) {
    try {
      const found = await fromMusic(wanted);
      if (found?.songs.length) return found;
    } catch (err) {
      log('[artist:music]', err.message);
    }
    const items = await paid(wanted.name);
    return items && { name: wanted.name, photo: null, songs: unique(ofArtist(items, wanted.name)), ranked: false, partial: false };
  }

  /** null = หาไม่ได้ตอนนี้ (โดนบล็อกและงบโควตาหมด) */
  return function artist(wanted) {
    const key = flat(wanted.name);
    const hit = cache.get(key);
    if (hit && now() < hit.until) return hit.job;
    // เก็บตัวงานไว้ ไม่ใช่ผล · กดพร้อมกันหลายคนจะได้ยิงครั้งเดียว
    const entry = { until: now() + DAY_MS };
    const job = load(wanted).then((found) => {
      if (!found?.songs.length) cache.delete(key);
      else if (found.partial) entry.until = now() + PARTIAL_MS;
      return found;
    }, (err) => {
      cache.delete(key);
      throw err;
    });
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, Object.assign(entry, { job }));
    return job;
  };
}
