// Procedural WebAudio sound engine: ion thrust, scan pings, slingshot chimes, discovery chords, impacts.

export function createAudioEngine() {
  let ctx = null, muted = false, thrustGain = null, thrustOsc = null;
  function ensure() {
    if (muted) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f0, f1, dur, type = 'sine', vol = 0.14, delay = 0) {
    const c = ensure(); if (!c) return;
    const now = c.currentTime + delay, osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g); g.connect(c.destination); osc.start(now); osc.stop(now + dur + 0.02);
  }
  function playEvent(name) {
    if (muted) return;
    if (name === 'scan') { tone(660, 1180, 0.22, 'sine', 0.13); tone(990, 520, 0.34, 'triangle', 0.07, 0.12); }
    else if (name === 'slingshot') { tone(340, 880, 0.28, 'triangle', 0.16); tone(680, 1320, 0.24, 'sine', 0.11, 0.08); }
    else if (name === 'discovery') { tone(523, 523, 0.22, 'triangle', 0.14); tone(659, 659, 0.24, 'triangle', 0.14, 0.09); tone(784, 1046, 0.38, 'sine', 0.15, 0.18); }
    else if (name === 'relic') { [440, 554, 659, 880].forEach((f, i) => tone(f, i === 3 ? 1318 : f, 0.24 + i * 0.05, i < 2 ? 'triangle' : 'sine', 0.15, i * 0.08)); }
    else if (name === 'impact') { tone(150, 46, 0.22, 'sawtooth', 0.18); tone(95, 38, 0.18, 'square', 0.1, 0.02); }
    else if (name === 'launch' || name === 'land' || name === 'dock') { tone(280, 560, 0.24, 'triangle', 0.12); tone(420, 630, 0.22, 'sine', 0.09, 0.08); }
    else if (name === 'upgrade') { tone(480, 720, 0.14, 'triangle', 0.13); tone(720, 960, 0.2, 'sine', 0.13, 0.08); }
    else if (name === 'victory') [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.36, 'triangle', 0.14, i * 0.11));
    else if (name === 'over') [392, 349, 294, 220].forEach((f, i) => tone(f, f * 0.94, 0.32, 'sawtooth', 0.1, i * 0.14));
  }
  function setThrust(active) {
    if (muted || !ctx) { if (thrustGain && ctx) thrustGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); return; }
    if (!thrustOsc) {
      thrustOsc = ctx.createOscillator(); thrustGain = ctx.createGain();
      thrustOsc.type = 'sawtooth'; thrustOsc.frequency.value = 68; thrustGain.gain.value = 0.0001;
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 210;
      thrustOsc.connect(flt); flt.connect(thrustGain); thrustGain.connect(ctx.destination); thrustOsc.start();
    }
    thrustGain.gain.setTargetAtTime(active ? 0.045 : 0.0001, ctx.currentTime, 0.06);
  }
  return { playEvent, setThrust, toggleMute() { muted = !muted; if (muted) setThrust(false); return muted; }, isMuted() { return muted; } };
}
