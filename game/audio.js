/* audio.js — every sound in Forge Clash is synthesized live with WebAudio.
   No audio files are shipped; each effect is a small oscillator / noise recipe. */

const SoundEngine = {
  ctx: null,
  muted: false,

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  noise(dur, vol, filterFreq) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t0);
  },

  punch() { this.noise(0.09, 0.35, 900); this.tone(160, 0.1, 'sine', 0.3, 60); },
  kick() { this.noise(0.14, 0.4, 600); this.tone(110, 0.16, 'sine', 0.35, 45); },
  special() { this.tone(880, 0.28, 'sawtooth', 0.16, 220); this.noise(0.2, 0.15, 3200); },
  block() { this.tone(1250, 0.06, 'square', 0.12, 900); this.noise(0.05, 0.12, 4000); },
  jump() { this.tone(280, 0.12, 'sine', 0.1, 520); },
  ko() { this.noise(0.5, 0.5, 400); this.tone(70, 0.5, 'sine', 0.4, 30); },
  bell() { this.tone(1568, 0.5, 'triangle', 0.22); this.tone(2093, 0.4, 'triangle', 0.12); },
  click() { this.tone(660, 0.05, 'square', 0.08); },
  roundWin() { this.tone(523, 0.14, 'triangle', 0.2); this.tone(659, 0.14, 'triangle', 0.2); this.tone(784, 0.3, 'triangle', 0.22); },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },
};
