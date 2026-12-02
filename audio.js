/* ============================================================
   TorchAudio — every sound is synthesised with Web Audio.
   No audio files. Starts on the first click (browser rule).
   ============================================================ */
window.TorchAudio = (() => {
  let ctx = null, master = null, out = null;
  let white = null, brown = null;
  let buzzGain = null, hum = null, ambGain = null;
  let muted = false;

  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function makeNoise(seconds, type) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    return buf;
  }

  function src(buf = white, loop = false) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = loop;
    return s;
  }
  function filter(type, freq, q = 1, gain = 0) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q; f.gain.value = gain;
    return f;
  }
  function gainNode(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function panner(p = 0) {
    if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); return s; }
    return gainNode(1);
  }
  // percussive envelope
  function env(g, t, attack, peak, hold, release) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.setValueAtTime(Math.max(peak, 0.0002), t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  }
  function noiseHit(t, { type = 'bandpass', freq = 2000, q = 1, peak = .4, attack = .001, hold = 0, release = .05, pan = 0, dest = master } = {}) {
    const s = src(); const f = filter(type, freq, q); const g = gainNode(); const p = panner(pan);
    env(g, t, attack, peak, hold, release);
    s.connect(f).connect(g).connect(p).connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + attack + hold + release + .05);
  }
  function tone(t, { type = 'sine', f0 = 440, f1 = null, peak = .2, attack = .002, hold = 0, release = .1, pan = 0, dest = master } = {}) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + attack + hold + release);
    const g = gainNode(); const p = panner(pan);
    env(g, t, attack, peak, hold, release);
    o.connect(g).connect(p).connect(dest);
    o.start(t); o.stop(t + attack + hold + release + .05);
  }

  /* ---------- beds ---------- */
  function startAmbience() {
    // low room tone + a little air
    ambGain = gainNode(0);
    const b = src(brown, true); const lp = filter('lowpass', 260, .7);
    b.connect(lp).connect(ambGain);
    const a = src(white, true); const bp = filter('bandpass', 4500, .4); const ag = gainNode(.006);
    a.connect(bp).connect(ag).connect(ambGain);
    ambGain.connect(master);
    b.start(); a.start(0, 1);
    ambGain.gain.setTargetAtTime(.32, now(), 1.2);
  }

  function startBuzz() {
    // the dying-battery buzz: a filtered 100 Hz saw plus crackle, gated per frame
    buzzGain = gainNode(0);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
    const bp = filter('bandpass', 1500, .8);
    o.connect(bp).connect(buzzGain);
    const c = src(white, true); const hp = filter('highpass', 3000, .7); const cg = gainNode(.35);
    c.connect(hp).connect(cg).connect(buzzGain);
    buzzGain.connect(master);
    o.start(); c.start();
  }

  /* ---------- public ---------- */
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = gainNode(muted ? 0 : 1);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .2;
    out = gainNode(.9);
    master.connect(comp).connect(out).connect(ctx.destination);
    white = makeNoise(2, 'white');
    brown = makeNoise(4, 'brown');
    startAmbience();
    startBuzz();
  }

  function setMuted(m) {
    muted = m;
    if (master) master.gain.setTargetAtTime(m ? 0 : 1, now(), .03);
  }

  // torch button: press + release
  function click() {
    if (!ctx) return;
    const t = now() + .01;
    [[0, 3600, .55], [.05, 2400, .38]].forEach(([dt, f, v]) => {
      noiseHit(t + dt, { freq: f, q: 4, peak: v, release: .03 });
      tone(t + dt, { f0: 520, f1: 160, peak: v * .35, release: .05 });
    });
  }

  // 0..1 flicker activity, called every frame
  function setBuzz(v) {
    if (!ctx || !buzzGain) return;
    buzzGain.gain.setTargetAtTime(Math.min(.14, Math.max(0, v) * .14), now(), .012);
  }

  // shake: batteries rattling in the tube
  function rattle() {
    if (!ctx) return;
    const t = now();
    for (let i = 0; i < 6; i++) {
      const tt = t + i * rnd(.035, .055);
      noiseHit(tt, { freq: rnd(2800, 4800), q: 6, peak: rnd(.18, .3), release: .025, pan: rnd(-.3, .3) });
      tone(tt, { type: 'triangle', f0: rnd(1800, 2600), peak: .04, release: .03 });
    }
    // and it catches: a bright little click
    setTimeout(() => click(), 330);
  }

  function hiss(pan = 0) {
    if (!ctx) return;
    const t = now();
    const s = src(); const hp = filter('highpass', 2300, .7); const pk = filter('peaking', 6200, 1.2, 9);
    const g = gainNode(); const p = panner(pan);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(.55, t + .03);
    g.gain.setTargetAtTime(.3, t + .05, .1);
    g.gain.setTargetAtTime(.0001, t + .42, .05);
    const trem = gainNode(1);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 31; const lg = gainNode(.35);
    lfo.connect(lg).connect(trem.gain);
    s.connect(hp).connect(pk).connect(g).connect(trem).connect(p).connect(master);
    s.start(t); s.stop(t + .8); lfo.start(t); lfo.stop(t + .8);
    // throaty growl under it
    tone(t, { type: 'sawtooth', f0: 170, f1: 120, peak: .05, attack: .03, hold: .2, release: .15, pan });
  }

  function scamper(pan = 0, dir = 1) {
    if (!ctx) return;
    const t = now();
    for (let i = 0; i < 11; i++) {
      const tt = t + i * .058 + rnd(0, .018);
      const p = pan + dir * i * .08;
      const v = .32 * (1 - i / 13);
      noiseHit(tt, { type: 'lowpass', freq: rnd(700, 1300), q: 1.5, peak: v, release: .04, pan: p });
      noiseHit(tt + .006, { freq: rnd(3000, 5000), q: 5, peak: v * .25, release: .015, pan: p });
    }
  }

  // the light switch
  function clunk() {
    if (!ctx) return;
    const t = now() + .005;
    noiseHit(t, { freq: 2300, q: 1.6, peak: .8, release: .03 });
    noiseHit(t + .028, { freq: 4200, q: 3, peak: .4, release: .02 });
    tone(t, { f0: 120, f1: 48, peak: .75, release: .2 });
    tone(t, { type: 'triangle', f0: 420, f1: 180, peak: .12, release: .06 });
  }

  // fluorescent tube strike
  function tink(level = 1) {
    if (!ctx) return;
    const t = now();
    tone(t, { f0: rnd(2400, 2700), peak: .07 * level, release: .12 });
    tone(t, { f0: rnd(3900, 4300), peak: .035 * level, release: .09 });
    noiseHit(t, { type: 'highpass', freq: 5000, peak: .12 * level, release: .02 });
    tone(t, { type: 'sawtooth', f0: 100, peak: .05 * level, release: .07 });
  }

  // a page of the spiral pad turning
  function flip(level = 1, pan = 0) {
    if (!ctx) return;
    const t = now();
    noiseHit(t, { freq: 1800, q: .7, peak: .22 * level, attack: .02, hold: .05, release: .14, pan });
    noiseHit(t + .1, { type: 'highpass', freq: 3500, peak: .08 * level, attack: .01, release: .06, pan });
    noiseHit(t + .2, { type: 'lowpass', freq: 900, peak: .12 * level, release: .05, pan });
  }

  // the Workbench CRT: thunk, static, and the 15 kHz-ish whine settling
  function crtOn() {
    if (!ctx) return;
    const t = now();
    tone(t, { f0: 90, f1: 40, peak: .5, release: .25 });
    noiseHit(t + .02, { type: 'highpass', freq: 2500, peak: .25, attack: .005, hold: .12, release: .3 });
    tone(t + .05, { f0: 11800, f1: 11500, peak: .012, attack: .05, hold: .5, release: .6 });
  }
  // changing channel
  function zap() {
    if (!ctx) return;
    const t = now();
    noiseHit(t, { type: 'highpass', freq: 1800, peak: .16, attack: .002, hold: .06, release: .08 });
    tone(t, { type: 'square', f0: 900, f1: 300, peak: .025, release: .05 });
  }

  // ballast hum: 50 Hz mains, so 100 Hz hum
  function humOn() {
    if (!ctx || hum) return;
    const t = now();
    const g = gainNode(0);
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 100;
    const lp = filter('lowpass', 420, .8);
    const o2 = ctx.createOscillator(); o2.frequency.value = 200; const g2 = gainNode(.35);
    const o3 = ctx.createOscillator(); o3.frequency.value = 50; const g3 = gainNode(.6);
    const o4 = ctx.createOscillator(); o4.frequency.value = 8800; const g4 = gainNode(.012);
    o1.connect(lp).connect(g); o2.connect(g2).connect(g); o3.connect(g3).connect(g); o4.connect(g4).connect(g);
    g.connect(master);
    [o1, o2, o3, o4].forEach(o => o.start(t));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.09, t + .05);
    g.gain.setTargetAtTime(.045, t + .1, .6);
    hum = { g, oscs: [o1, o2, o3, o4] };
  }
  function humOff() {
    if (!ctx || !hum) return;
    const t = now(), h = hum; hum = null;
    h.g.gain.cancelScheduledValues(t);
    h.g.gain.setTargetAtTime(.0001, t, .07);
    h.oscs.forEach(o => { try { o.frequency.setTargetAtTime(o.frequency.value * .85, t, .2); o.stop(t + .6); } catch (e) {} });
  }

  return { init, setMuted, click, flip, crtOn, zap, setBuzz, rattle, hiss, scamper, clunk, tink, humOn, humOff, get ready() { return !!ctx; } };
})();
