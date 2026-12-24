// ห่อ YouTube IFrame Player API ให้เหลือแค่คำสั่งที่เราใช้
// docs: https://developers.google.com/youtube/iframe_api_reference

// error ที่แปลว่า "เพลงนี้เล่นในเว็บอื่นไม่ได้" (เป็นทุกเครื่องเหมือนกัน จึงข้ามทั้งห้องได้)
const BLOCKED_ERRORS = new Set([100, 101, 150]);

// ตัวเล่นหลักกับตัวอ่านวิทยุขอพร้อมกันได้ → ต้องรอตัวเดียวกัน ไม่งั้น callback ทับกันแล้วตัวแรกรอตลอดไป
let apiJob = null;
export const loadApi = () => (apiJob ??= requestApi());

function requestApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.append(tag);
  });
}

// ค่าของผู้ชมใน YouTube อาจเปิดคำบรรยายไว้เอง และพารามิเตอร์ cc_load_policy สั่งได้แค่ให้เปิด
// จึงเอาโมดูลคำบรรยายออกทุกครั้งที่มันโหลดขึ้นมา · unloadModule ไม่มีในเอกสารของ YouTube จึงต้องเช็กก่อนเรียก
function hideCaptions(player) {
  player.unloadModule?.('captions');
}

export async function createPlayer(elementId, { onEnded, onBlocked }) {
  const YT = await loadApi();
  let loadedVideoId = null;

  const yt = await new Promise((resolve) => {
    const instance = new YT.Player(elementId, {
      width: '100%',
      height: '100%',
      playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0 },
      events: {
        onReady: () => resolve(instance),
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.PLAYING) hideCaptions(instance);
          if (e.data === YT.PlayerState.ENDED) onEnded();
        },
        onApiChange: () => hideCaptions(instance),
        onError: (e) => BLOCKED_ERRORS.has(e.data) && onBlocked(),
      },
    });
  });

  return {
    states: YT.PlayerState,
    loadedVideoId: () => loadedVideoId,
    load(videoId, startSeconds, autoplay) {
      loadedVideoId = videoId;
      const args = { videoId, startSeconds: Math.max(0, startSeconds) };
      if (autoplay) yt.loadVideoById(args);
      else yt.cueVideoById(args);
    },
    // getVideoData ไม่มีในเอกสารของ YouTube จึงต้องยอมให้ไม่มีค่า
    author: () => yt.getVideoData?.()?.author ?? '',
    unload() {
      loadedVideoId = null;
      yt.stopVideo();
    },
    play: () => yt.playVideo(),
    pause: () => yt.pauseVideo(),
    seek: (seconds) => yt.seekTo(Math.max(0, seconds), true),
    unmute: () => yt.unMute(),
    mute: () => yt.mute(),
    isMuted: () => yt.isMuted?.() ?? false,
    setVolume: (level) => yt.setVolume(level), // 0..100 · iPhone Safari ไม่สนค่านี้ (ใช้ปุ่มเสียงเครื่อง) แต่ mute ยังได้
    state: () => yt.getPlayerState(),
    currentTime: () => yt.getCurrentTime() ?? 0,
    duration: () => yt.getDuration() ?? 0,
    // ตอนเปลี่ยนเพลง duration() ยังเป็นของคลิปเก่าอยู่ครู่หนึ่ง ใครจะจดความยาวต้องเช็คตัวนี้ก่อน
    isLoaded: (videoId) => String(yt.getVideoUrl?.() ?? '').includes(videoId),
  };
}
