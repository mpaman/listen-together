// เลือกเพลงมาเติมคิวตอนโหมด "แนวเดียวกัน" — รวมทุกขั้นไว้ที่เดียว ลองทีละขั้น ขั้นไหนพัง/ได้ไม่ครบก็ไปขั้นถัดไป
//   ขั้น 0 (เสมอ): คิว "เพลงถัดไป" ของ YouTube Music (ytmusic.js) — ใกล้ YouTube ที่สุด ไม่กินโควตา แต่เป็น API ไม่ทางการ
//   ขั้น 2 (มี LASTFM_API_KEY): ถาม Last.fm ว่าเพลงไหนคล้าย → เอาศิลปินใหม่ LASTFM_SHARE เพลง → ค้นหาคลิปใน YouTube ทีละเพลง
//   ขั้น 1: ค้นจากชื่อศิลปินตั้งต้น เติมให้ครบ → ได้ทั้ง "ศิลปินใหม่ที่เข้ากัน" + "ศิลปินที่ฟังอยู่"
// ขั้น 1/2 ใช้โควตา Data API → ทำเฉพาะเมื่อ useYouTube (มี key และงบวันนี้ยังเหลือ)
// deps ส่งเข้ามา (ไม่ import ตรง) จะได้ test ได้โดยไม่ยิงเน็ต
import { chooseSimilar, bestMatch } from './lastfm.js';
import { artistKey, buildContext, pickInOrder, pickSeed, rankCandidates, scoreCandidate, searchQueryFor, withCandidates } from './taste.js';

export const LASTFM_SHARE = 2; // ใน 3 เพลงที่เติม เป็นศิลปินใหม่จาก Last.fm กี่เพลง
// โควตา YouTube (หน่วย): search = 100 · ถามความยาว = 1
export const UNITS_SEARCH = 100;
export const UNITS_LENGTH = 1;

export function estimateUnits(useLastfm) {
  const stage1 = UNITS_SEARCH + UNITS_LENGTH;
  return useLastfm ? stage1 + LASTFM_SHARE * UNITS_SEARCH + UNITS_LENGTH : stage1;
}

// คืน { picks, seedArtist, units, fromLastfm, fromYtMusic }
// pinned = เพลงที่คนกด "ต่อแนวจากเพลงนี้" → ใช้เป็นเพลงตั้งต้นตรงๆ ไม่ให้ระบบเลือก · blocked = ศิลปินที่กด "ไม่เอาแนวนี้"
export async function pickAutofill({ seed, history, queue, lastSeedArtist, count, pinned = null, blocked = [] }, deps) {
  const {
    search, keepSongLength, suggestCandidates, findSimilar, upNext,
    useLastfm, useYouTube = true, onError = () => {}, rand = Math.random,
  } = deps;
  const base = pinned ?? pickSeed(history, seed, lastSeedArtist, rand, blocked);
  let ctx = buildContext(history, queue, base, blocked);
  const picks = [];
  let units = 0;
  // เพลงที่เลือกแล้วนับเป็น "เคยเห็น" → รอบถัดไปไม่เลือกเพลงเดียวกันคนละคลิปซ้ำ
  const take = (item) => {
    picks.push(item);
    ctx.excludeVideoIds.add(item.videoId);
    ctx = withCandidates({ ...ctx, seen: [...ctx.seen, item] }, []);
  };
  const done = (fromLastfm) => ({ picks, seedArtist: artistKey(base), units, fromLastfm, fromYtMusic });

  // ขั้น 0: ได้ครบก็จบเลย ไม่ต้องแตะโควตา
  if (upNext) {
    try {
      for (const item of pickInOrder(await upNext(base), ctx, count)) take(item);
    } catch (err) {
      onError(err, 'ytmusic'); // พัง/เปลี่ยนรูปแบบ → ไปต่อขั้นที่ใช้ API ทางการ
    }
  }
  const fromYtMusic = picks.length;
  if (picks.length >= count || !useYouTube) return done(0);
  const need = count - picks.length;

  if (useLastfm) {
    try {
      const { artist, similar } = await findSimilar(base);
      const wanted = chooseSimilar(similar, ctx, artist, Math.min(LASTFM_SHARE, need), rand);
      const found = [];
      for (const want of wanted) {
        units += UNITS_SEARCH;
        const match = bestMatch(await search(`${want.artist} ${want.track}`), want, (r) => scoreCandidate(r, ctx));
        if (match && !ctx.excludeVideoIds.has(match.videoId)) found.push(match);
      }
      if (found.length) {
        units += UNITS_LENGTH;
        for (const item of await keepSongLength(found)) take(item);
      }
    } catch (err) {
      onError(err, 'lastfm'); // Last.fm/ค้นพัง → ไปต่อด้วยขั้น 1
    }
  }
  const fromLastfm = picks.length - fromYtMusic;

  const familiar = [];
  if (picks.length < count) {
    units += UNITS_SEARCH + UNITS_LENGTH;
    const cands = await suggestCandidates(searchQueryFor(base, ctx.artists), ctx.excludeVideoIds);
    familiar.push(...rankCandidates(cands, ctx, count - picks.length, rand));
  }
  // สลับ ใหม่-คุ้น-ใหม่ ไม่ให้ศิลปินแปลกหน้ามาติดกันหมด (เพลงจากขั้น 0 อยู่หน้าสุดตามเดิม)
  const discovered = picks.splice(fromYtMusic);
  while (discovered.length || familiar.length) {
    if (discovered.length) take(discovered.shift());
    if (familiar.length) take(familiar.shift());
  }
  return done(fromLastfm);
}
