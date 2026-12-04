// Procedural WebAudio sound engine: synthesizes ion thrust, resonance scan pings,
// slingshot harvest chimes, discovery chords, rover drill, and hull impacts offline.

export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let thrustGain = null;
  let thrustOsc = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, endFreq, duration, type = 'sine', volume = 0.14, delay = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playEvent(name) {
    if (muted) return;
    if (name === 'scan') {
      tone(660, 1180, 0.22, 'sine', 0.13);
      tone(990, 520, 0.34, 'triangle', 0.07, 0.12);
    } else if (name === 'slingshot') {
      tone(340, 880, 0.28, 'triangle', 0.16);
      tone(680, 1320, 0.24, 'sine', 0.11, 0.08);
    } else if (name === 'discovery') {
      tone(523.25, 523.25, 0.22, 'triangle', 0.14, 0);
      tone(659.25, 659.25, 0.24, 'triangle', 0.14, 0.09);
      tone(783.99, 1046.5, 0.38, 'sine', 0.15, 0.18);
    } else if (name === 'relic') {
      tone(440, 440, 0.18, 'triangle', 0.14, 0);
      tone(554.37, 554.37, 0.2, 'triangle', 0.14, 0.08);
      tone(659.25, 659.25, 0.24, 'sine', 0.15, 0.16);
      tone(880, 1318.5, 0.42, 'sine', 0.15, 0.25);
    } else if (name === 'impact') {
      tone(150, 46, 0.22, 'sawtooth', 0.18);
      tone(95, 38, 0.18, 'square', 0.1, 0.02);
    } else if (name === 'launch' || name === 'land' || name === 'dock') {
      tone(280, 560, 0.24, 'triangle', 0.12);
      tone(420, 630, 0.22, 'sine', 0.09, 0.08);
    } else if (name === 'upgrade') {
      tone(480, 720, 0.14, 'triangle', 0.13);
      tone(720, 960, 0.2, 'sine', 0.13, 0.08);
    } else if (name === 'victory') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => tone(f, f, 0.36, 'triangle', 0.14, idx * 0.11));
    } else if (name === 'over') {
      [392, 349.23, 293.66, 220].forEach((f, idx) => tone(f, f * 0.94, 0.32, 'sawtooth', 0.1, idx * 0.14));
    }
  }

  function setThrust(active) {
    if (muted || !ctx) {
      if (thrustGain && ctx) thrustGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      return;
    }
    if (!thrustOsc) {
      thrustOsc = ctx.createOscillator();
      thrustGain = ctx.createGain();
      thrustOsc.type = 'sawtooth';
      thrustOsc.frequency.value = 68;
      thrustGain.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      thrustOsc.connect(filter);
      filter.connect(thrustGain);
      thrustGain.connect(ctx.destination);
      thrustOsc.start();
    }
    thrustGain.gain.setTargetAtTime(active ? 0.045 : 0.0001, ctx.currentTime, 0.06);
  }

  return {
    playEvent,
    setThrust,
    toggleMute() {
      muted = !muted;
      if (muted) setThrust(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
