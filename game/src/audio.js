// Embervale — all sound is synthesised with WebAudio oscillators and filtered
// noise. No audio files, no network: every effect is built here at run time.
'use strict';

const AudioFX = (function () {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowFreq || 1200;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    setMuted(m) { muted = m; },
    unlock() { ensure(); },
    chop() { noise(0.09, 0.16, 900); tone(140, 0.08, 'triangle', 0.1, 70); },
    swing() { noise(0.12, 0.06, 2400); },
    hit() { tone(220, 0.1, 'square', 0.08, 110); noise(0.08, 0.1, 700); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
    eat() { tone(420, 0.12, 'sine', 0.1, 300); tone(540, 0.1, 'sine', 0.08, 380); },
    build() { tone(180, 0.16, 'triangle', 0.12, 240); tone(320, 0.2, 'triangle', 0.08, 420); },
    denied() { tone(160, 0.18, 'square', 0.06, 110); },
    hurt() { tone(300, 0.2, 'sawtooth', 0.1, 90); noise(0.15, 0.1, 500); },
    wolfDown() { tone(500, 0.25, 'triangle', 0.1, 120); },
    howl() { tone(420, 1.1, 'sine', 0.05, 640); tone(430, 1.1, 'sine', 0.04, 660); },
    beacon() { tone(392, 0.4, 'triangle', 0.1); tone(523, 0.5, 'triangle', 0.1); tone(659, 0.7, 'triangle', 0.1); },
  };
})();
