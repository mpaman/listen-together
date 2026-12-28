// เสียงลมสั้นสองชั้นตอนกางปีก สร้างเมื่อผู้เล่นเปิดเสียงเองเท่านั้น
export function skySound(button) {
  let audio;
  let enabled = false;
  button.onclick = () => {
    if (!audio) audio = new AudioContext();
    enabled = !enabled;
    if (enabled) audio.resume();
    else audio.suspend();
    button.setAttribute('aria-pressed', String(enabled));
  };
  function play() {
    if (!enabled) return;
    const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 1.25), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = 2*Math.random()-1;
    function air(delay, start, end, length) {
      const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
      const now = audio.currentTime + delay;
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(start, now);
      filter.frequency.exponentialRampToValueAtTime(end, now+length);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.21, now+length*.28);
      gain.gain.exponentialRampToValueAtTime(.0001, now+length);
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start(now);
      source.stop(now + length);
    }
    air(0,360,3600,.55);
    air(.43,1950,155,1.2);
  }
  return play;
}
