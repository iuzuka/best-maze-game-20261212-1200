// Lentera Labirin — audio.js
// One job: every sound the game makes, from WebAudio oscillators only.
// No audio files, no network. Silent until the player first interacts.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setMuted(v) { muted = v; },
    get muted() { return muted; },
    step() { tone(340, 0.05, 'sine', 0.05); },
    bump() { tone(140, 0.08, 'square', 0.05, 0, 90); }, // walked into a wall
    key() { tone(880, 0.09, 'sine', 0.09); tone(1318, 0.12, 'sine', 0.08, 0.07); },
    door() { tone(220, 0.14, 'triangle', 0.10, 0, 440); tone(440, 0.16, 'triangle', 0.08, 0.10, 660); },
    oil() { tone(523, 0.10, 'sine', 0.08); tone(784, 0.14, 'sine', 0.07, 0.06); },
    compass() { tone(1046, 0.10, 'sine', 0.07); tone(1568, 0.16, 'sine', 0.06, 0.08); },
    spike() { tone(220, 0.18, 'sawtooth', 0.09, 0, 110); },
    deadEnd() { tone(98, 0.35, 'sine', 0.07, 0, 82); }, // low cue: this way is a dead end
    lanternOut() { tone(330, 0.4, 'sine', 0.08, 0, 110); },
    levelClear() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'sine', 0.09, i * 0.09));
    },
    win() {
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.22, 'sine', 0.09, i * 0.11));
    },
  };
}
