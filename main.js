/* ============================================================
   Pitch Dark Portfolio · the torch, the cat, the switch.
   Ravi Paribrajak · @Ravi_Paribrajak
   ============================================================ */
(() => {
  'use strict';

  /* ---------- knobs ---------- */
  const CONFIG = {
    padEveryMs: 3400,      // lights on: the pad turns a page this often
    channelEveryMs: 3600,  // lights on: the monitor changes channel this often
    drainSeconds: 16,      // torch on → nearly dead
    beam: 0.112,           // beam radius as a share of the screen diagonal
    lag: 10,               // beam follow speed (lower = more lag)
    eyesDelayMs: 2600,     // after the torch turns on, the eyes show up
    catReturnMs: 7000,     // after the cat runs, it hides somewhere else
    dustDensity: 5200      // one mote per N px² (lower = more dust)
  };

  /* ---------- elements ---------- */
  const $ = s => document.querySelector(s);
  const body = document.body;
  const room = $('#room');
  const cTint = $('#tint'), cDark = $('#dark'), cFx = $('#fx');
  const xTint = cTint.getContext('2d'), xDark = cDark.getContext('2d'), xFx = cFx.getContext('2d');
  const eyesEl = $('#eyes'), runner = $('#runner'), switchEl = $('#switch');
  const hintEl = $('#hint'), toastEl = $('#toast'), helpEl = $('#help');
  const nameEl = $('#name');
  const SITE = window.SITE || {}, WORK = window.WORK || [];

  /* ---------- build the wall from data.js ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tilts = [-.6, .5, -.3, .7, -.5, .4, -.7, .3];
  $('#grid').innerHTML = WORK.map((w, i) => `
    <li class="card" data-slug="${esc(w.slug)}" style="--r:${tilts[i % tilts.length]}deg;--tag:${esc(w.tag || '#888')}">
      <a href="${esc(w.url)}" target="_blank" rel="noopener" aria-label="${esc(w.title)}: watch the Short">
        <div class="art">
          <img src="${esc(w.poster)}" alt="" style="object-position:${esc(w.pos || '50% 50%')}" decoding="async">
          ${w.preview ? `<video muted loop playsinline preload="none" data-src="${esc(w.preview)}" style="object-position:${esc(w.pos || '50% 50%')}"></video>` : ''}
          <span class="views">▶ ${esc(w.views)}</span>
        </div>
        <div class="body">
          <p class="type"><i></i>${esc(w.kind)}</p>
          <h3>${esc(w.title)} <span aria-hidden="true">↗</span></h3>
          <p class="line">${esc(w.card)}</p>
        </div>
      </a>
    </li>`).join('');
  const pawCard = document.querySelector('.card[data-slug="pawtrol"]');
  if (pawCard) pawCard.appendChild($('#litCatTpl').content.cloneNode(true));
  document.querySelectorAll('[data-link="youtube"]').forEach(a => { a.href = SITE.youtube || '#'; });
  $('#codeBtn').href = SITE.codeUrl || SITE.youtube || '#';
  if (SITE.wallMeta) $('#wallMeta').textContent = SITE.wallMeta;
  const cards = [...document.querySelectorAll('.card')];

  // hover a card (or point the torch at it) and its Short plays
  cards.forEach(card => {
    const v = card.querySelector('video');
    if (!v) return;
    card.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      if (!v.src) v.src = v.dataset.src;
      v.currentTime = 0;
      const p = v.play(); if (p) p.then(() => card.classList.add('playing')).catch(() => {});
    });
    card.addEventListener('pointerleave', () => { card.classList.remove('playing'); v.pause(); });
  });
  const spotEls = [...document.querySelectorAll('.spot')];
  const A = window.TorchAudio;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const params = new URLSearchParams(location.search);

  if (params.has('clean')) hintEl.classList.add('gone');

  /* ---------- state ---------- */
  const S = {
    torchOn: false, onAt: 0,
    lit: false, room: 0, busy: false,
    battery: 1, drain: true, boost: 0,
    tx: innerWidth / 2, ty: innerHeight / 2,   // where the hand points
    x: innerWidth / 2, y: innerHeight / 2,     // where the beam actually is
    I: 0, rScale: 1, ang: 0, stretch: 1,
    dropUntil: 0, dropDepth: 1, nextDropOk: 0,
    swallowClick: false, muted: false,
    touchDown: false, lastTouchT: 0, lastInputTouch: isTouch
  };

  /* ---------- sizes ---------- */
  let W = 0, H = 0, R = 120;
  const RES_LOW = 0.5;    // gradients are soft: half-res is invisible and fast
  let fxScale = 1;

  function sizeCanvas(c, x, s) {
    c.width = Math.max(1, Math.round(W * s));
    c.height = Math.max(1, Math.round(H * s));
    c.style.width = W + 'px'; c.style.height = H + 'px';
    x.setTransform(s, 0, 0, s, 0, 0);
  }
  function resize() {
    W = innerWidth; H = innerHeight;
    fxScale = Math.min(window.devicePixelRatio || 1, 1.5);
    sizeCanvas(cTint, xTint, RES_LOW);
    sizeCanvas(cDark, xDark, RES_LOW);
    sizeCanvas(cFx, xFx, fxScale);
    R = clamp(Math.hypot(W, H) * CONFIG.beam * (W < 760 ? 1.12 : 1), 95, 260);
    seedDust();
    measure();
  }

  /* layout cache (so the frame loop never forces layout) */
  let cardBoxes = [], nameBox = null, spots = [], padBox = null, benchBox = null, crtBox = null;
  const flipEl = $('#flipbook'), benchEl = $('#bench'), crtEl = $('#crt'), terminalEl = $('#terminal');
  const padCast = $('#padCast'), benchCast = $('#benchCast');
  function measure() {
    const sx = scrollX, sy = scrollY;
    cardBoxes = cards.map(el => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left + sx + r.width / 2, y: r.top + sy + r.height / 2 };
    });
    const n = nameEl.getBoundingClientRect();
    nameBox = { x: n.left + sx + n.width / 2, y: n.top + sy + n.height / 2 };
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height, cx: r.left + sx + r.width / 2, cy: r.top + sy + r.height / 2 }; };
    padBox = box(flipEl); benchBox = box(benchEl); crtBox = box(crtEl);
    spots = spotEls.map(el => ({ name: el.dataset.spot, x: el.offsetLeft, y: el.offsetTop }));
    if (isTouch || W < 760) {           // on phones start with the one on the first screen
      const i = spots.findIndex(s => s.name === 'shelf');
      if (i > 0) spots.unshift(spots.splice(i, 1)[0]);
    }
    roomW = room.offsetWidth;
  }
  let roomW = 0;

  /* ---------- the light profile ---------- */
  // [distance / R, light]: flat hotspot, gentle beam, hard LED edge, faint spill
  const PROFILE = [[0, 1], [.28, 1], [.5, .93], [.78, .78], [.95, .66], [1.03, .5], [1.12, .24], [1.28, .1], [1.7, .045], [2.2, .015], [2.6, 0]];
  const PMAX = 2.6;
  function L(d) {
    if (d >= PMAX) return 0;
    for (let i = 1; i < PROFILE.length; i++) {
      if (d <= PROFILE[i][0]) {
        const [d0, v0] = PROFILE[i - 1], [d1, v1] = PROFILE[i];
        return v0 + (v1 - v0) * (d - d0) / (d1 - d0);
      }
    }
    return 0;
  }
  // distance of a viewport point from the beam centre, in beam radii (accounts for the ellipse)
  function beamDist(px, py) {
    const dx = px - S.x, dy = py - S.y, c = Math.cos(S.ang), s = Math.sin(S.ang);
    const u = (dx * c + dy * s) / S.stretch, v = -dx * s + dy * c;
    return Math.hypot(u, v) / (R * S.rScale);
  }

  /* smooth value noise for the flicker */
  const P = new Float32Array(512).map(() => Math.random());
  function vnoise(x) {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return P[i & 511] + (P[(i + 1) & 511] - P[i & 511]) * u;
  }

  const mix = (a, b, t) => a + (b - a) * t;
  const rgb = (c1, c2, t, a = 1) => `rgba(${mix(c1[0], c2[0], t) | 0},${mix(c1[1], c2[1], t) | 0},${mix(c1[2], c2[2], t) | 0},${a})`;

  /* ---------- dust ---------- */
  let dust = [];
  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,246,228,1)'); gr.addColorStop(.25, 'rgba(255,236,205,.8)');
    gr.addColorStop(.6, 'rgba(255,220,180,.18)'); gr.addColorStop(1, 'rgba(255,210,170,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  })();
  function seedDust() {
    const n = Math.round(clamp(W * H / CONFIG.dustDensity, 80, 460));
    dust = Array.from({ length: n }, () => {
      const big = Math.random() < .11;
      return {
        x: Math.random() * W, y: Math.random() * H,
        vx: rnd(-7, 7), vy: rnd(-5, 4),
        s: big ? rnd(7, 16) : rnd(1.6, 4.4),
        a: big ? rnd(.1, .22) : rnd(.45, 1),
        ph: rnd(0, 6.28), f: rnd(.25, 1.1)
      };
    });
  }

  /* ---------- drawing ---------- */
  function beamTransform(g) {
    g.translate(S.x, S.y); g.rotate(S.ang); g.scale(S.stretch, 1);
  }

  function drawDark() {
    const g = xDark;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (!S.torchOn || S.I <= .002) return;
    const Rm = R * S.rScale * PMAX;
    g.globalCompositeOperation = 'destination-out';
    g.save(); beamTransform(g);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, Rm);
    const I = Math.min(1, S.I);
    for (const [d, v] of PROFILE) gr.addColorStop(d / PMAX, `rgba(0,0,0,${(v * I).toFixed(4)})`);
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, Rm, 0, Math.PI * 2); g.fill();
    g.restore();
    g.globalCompositeOperation = 'source-over';
  }

  function drawTint(warm) {
    const g = xTint;
    g.clearRect(0, 0, W, H);
    if (!S.torchOn) return;
    const Rm = R * S.rScale * PMAX;
    g.save(); beamTransform(g);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, Rm);
    gr.addColorStop(0, rgb([255, 248, 236], [255, 214, 160], warm));
    gr.addColorStop(.3 / PMAX, rgb([255, 240, 214], [255, 200, 138], warm));
    gr.addColorStop(.8 / PMAX, rgb([255, 216, 168], [255, 170, 100], warm));
    gr.addColorStop(1.1 / PMAX, rgb([255, 186, 120], [255, 140, 70], warm));
    gr.addColorStop(1.6 / PMAX, rgb([255, 160, 92], [240, 112, 50], warm));
    gr.addColorStop(1, rgb([250, 140, 70], [230, 96, 40], warm));
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, Rm, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  function drawFx(t, dt, warm) {
    const g = xFx;
    g.clearRect(0, 0, W, H);
    if (!S.torchOn || S.I <= .01) return;
    const r = R * S.rScale, I = S.I;

    // bloom: makes the hotspot read on camera
    g.save(); beamTransform(g);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.3);
    const b = 1 + S.boost * .8;
    gr.addColorStop(0, `rgba(255,236,206,${(.2 * I * b).toFixed(3)})`);
    gr.addColorStop(.16, `rgba(255,224,182,${(.11 * I * b).toFixed(3)})`);
    gr.addColorStop(.42, `rgba(255,196,130,${(.05 * I).toFixed(3)})`);
    gr.addColorStop(.47, `rgba(255,190,120,${(.035 * I).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,170,100,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, r * 2.3, 0, Math.PI * 2); g.fill();
    g.restore();

    // dust motes floating in the air, lit only where the beam passes
    const c = Math.cos(S.ang), s = Math.sin(S.ang);
    for (const p of dust) {
      p.x += (p.vx + Math.sin(t * p.f + p.ph) * 4) * dt;
      p.y += (p.vy + Math.cos(t * p.f * .8 + p.ph) * 3) * dt;
      if (p.x < -20) p.x += W + 40; else if (p.x > W + 20) p.x -= W + 40;
      if (p.y < -20) p.y += H + 40; else if (p.y > H + 20) p.y -= H + 40;
      const dx = p.x - S.x, dy = p.y - S.y;
      const u = (dx * c + dy * s) / S.stretch, v = -dx * s + dy * c;
      const d = Math.hypot(u, v) / r;
      if (d > 1.2) continue;
      const tw = .65 + .35 * Math.sin(t * 2.3 * p.f + p.ph * 3);   // motes catch the light as they tumble
      const a = p.a * L(d) * I * tw;
      if (a < .02) continue;
      g.globalAlpha = Math.min(1, a);
      g.drawImage(sprite, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    }
    g.globalAlpha = 1;
  }

  // shadows fall away from the torch: the thing that makes it feel physical
  let shadowsAreLit = false;
  function updateShadows() {
    const sx = scrollX, sy = scrollY, I = Math.min(1, S.I);
    for (const b of cardBoxes) {
      const dx = b.x - sx - S.x, dy = b.y - sy - S.y, dist = Math.hypot(dx, dy) || 1;
      const len = Math.min(30, 5 + dist * .035);
      const st = b.el.style;
      st.setProperty('--sx', (dx / dist * len).toFixed(1) + 'px');
      st.setProperty('--sy', (dy / dist * len).toFixed(1) + 'px');
      st.setProperty('--sb', (10 + dist * .028).toFixed(1) + 'px');
      st.setProperty('--sa', (.62 * I).toFixed(2));
    }
    const dx = nameBox.x - sx - S.x, dy = nameBox.y - sy - S.y, dist = Math.hypot(dx, dy) || 1;
    const len = Math.min(26, 4 + dist * .03);
    const st = nameEl.style;
    st.setProperty('--tsx', (dx / dist * len).toFixed(1) + 'px');
    st.setProperty('--tsy', (dy / dist * len).toFixed(1) + 'px');
    st.setProperty('--tsb', (6 + dist * .02).toFixed(1) + 'px');
    st.setProperty('--tsa', (.5 * I).toFixed(2));

    // soft cast shadows behind the pad and the monitor (transform + opacity only: cheap)
    for (const [b, el, k] of [[padBox, padCast, .9], [benchBox, benchCast, 1.3]]) {
      const ddx = b.cx - sx - S.x, ddy = b.cy - sy - S.y, dd = Math.hypot(ddx, ddy) || 1;
      const l = Math.min(46, (8 + dd * .045) * k);
      el.style.transform = `translate(${(ddx / dd * l).toFixed(1)}px, ${(ddy / dd * l).toFixed(1)}px)`;
      el.style.opacity = (.75 * I).toFixed(2);
    }
    // the monitor turns a little toward the torch, and the torch glints on its glass
    const mx = clamp((S.x - (benchBox.cx - sx)) / W, -1, 1), my = clamp((S.y - (benchBox.cy - sy)) / H, -1, 1);
    terminalEl.style.setProperty('--look-x', (mx * 7).toFixed(2) + 'deg');
    terminalEl.style.setProperty('--look-y', (-my * 5).toFixed(2) + 'deg');
    const gx = (S.x - (crtBox.x - sx)) / crtBox.w * 100, gy = (S.y - (crtBox.y - sy)) / crtBox.h * 100;
    crtEl.style.setProperty('--gx', gx.toFixed(1) + '%');
    crtEl.style.setProperty('--gy', gy.toFixed(1) + '%');
    crtEl.style.setProperty('--ga', (gx > -30 && gx < 130 && gy > -40 && gy < 140 ? .9 * I : 0).toFixed(2));
    shadowsAreLit = false;
  }
  function overheadShadows() {
    if (shadowsAreLit) return;
    for (const b of cardBoxes) ['--sx', '--sy', '--sb', '--sa'].forEach(k => b.el.style.removeProperty(k));
    ['--tsx', '--tsy', '--tsb', '--tsa'].forEach(k => nameEl.style.removeProperty(k));
    [padCast, benchCast].forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
    ['--look-x', '--look-y'].forEach(k => terminalEl.style.removeProperty(k));
    ['--gx', '--gy', '--ga'].forEach(k => crtEl.style.removeProperty(k));
    shadowsAreLit = true;
  }

  /* ---------- the spiral pad ---------- */
  const sheetEl = $('#sheet'), stackEl = $('#paperStack');
  const PAD = { words: (SITE.padWords && SITE.padWords.length) ? SITE.padWords : ['things.'], i: 0, last: 0, busy: false, beamSince: 0 };
  function setSheet() {
    $('#sheetWord').textContent = PAD.words[PAD.i];
    $('#sheetIndex').textContent = `${String(PAD.i + 1).padStart(2, '0')} / ${String(PAD.words.length).padStart(2, '0')}`;
  }
  setSheet();
  function flipPad(vol = 1) {
    if (PAD.busy) return;
    PAD.busy = true; PAD.last = performance.now();
    const old = sheetEl.cloneNode(true);
    old.removeAttribute('id'); old.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    old.classList.add('turning-sheet');
    PAD.i = (PAD.i + 1) % PAD.words.length;
    setSheet();
    stackEl.appendChild(old);
    if (vol > 0) A.flip(vol, padBox ? clamp(((padBox.cx - scrollX) / W) * 2 - 1, -1, 1) : 0);
    setTimeout(() => { old.remove(); PAD.busy = false; }, 640);
  }
  flipEl.addEventListener('click', () => flipPad(1));
  // in the dark, the pad only turns its page while the torch is on it
  function stepPad(nowT) {
    if (S.lit) {
      if (nowT - PAD.last > CONFIG.padEveryMs) flipPad(.45);
      return;
    }
    if (!S.torchOn || !padBox || S.I < .35) { PAD.beamSince = 0; return; }
    const on = beamDist(padBox.cx - scrollX, padBox.cy - scrollY) < .75;
    if (!on) { PAD.beamSince = 0; return; }
    if (!PAD.beamSince) PAD.beamSince = nowT;
    if (nowT - PAD.beamSince > 500 && nowT - PAD.last > 2300) flipPad(1);
  }

  /* ---------- the Workbench monitor ---------- */
  const crtPhoto = $('#crtPhoto'), crtPoster = $('#crtPoster');
  const CH = { i: 0, last: 0 };
  const channels = [{ photo: true, name: SITE.name || 'Ravi Paribrajak', sub: 'Developer & creator' }]
    .concat(WORK.map(w => ({ poster: w.poster, pos: w.pos || '50% 50%', name: w.title, sub: `${w.kind} · ${w.views} views` })));
  function setChannel(i, { sound = false, zap = false } = {}) {
    CH.i = (i + channels.length) % channels.length;
    const c = channels[CH.i];
    $('#chCode').textContent = 'CH ' + String(CH.i + 1).padStart(2, '0');
    $('#chName').textContent = c.name;
    $('#chSub').textContent = c.sub;
    crtPhoto.hidden = !c.photo;
    crtPoster.hidden = !!c.photo;
    if (!c.photo) { crtPoster.src = c.poster; crtPoster.style.objectPosition = c.pos; }
    if (zap) { crtEl.classList.remove('zap'); void crtEl.offsetWidth; crtEl.classList.add('zap'); }
    if (sound) A.zap();
    CH.last = performance.now();
  }
  function monitorOn() { crtEl.classList.remove('zap'); crtEl.classList.add('on'); setChannel(0); A.crtOn(); }
  function monitorOff() { crtEl.classList.remove('on', 'zap'); }
  $('#chPrev').addEventListener('click', e => { e.stopPropagation(); if (S.lit) setChannel(CH.i - 1, { sound: true, zap: true }); else A.click(); });
  $('#chNext').addEventListener('click', e => { e.stopPropagation(); if (S.lit) setChannel(CH.i + 1, { sound: true, zap: true }); else A.click(); });
  function stepMonitor(nowT) {
    if (S.lit && nowT - CH.last > CONFIG.channelEveryMs) setChannel(CH.i + 1, { sound: true, zap: true });
  }

  /* ---------- the cat ---------- */
  const cat = { state: 'waiting', spot: 0, x: 0, y: 0, timer: 0, nextBlink: 0, armedAt: 0, run: null };

  function placeEyes() {
    const sp = spots[cat.spot % spots.length];
    cat.x = sp.x; cat.y = sp.y;
    eyesEl.style.left = cat.x + 'px';
    eyesEl.style.top = cat.y + 'px';
  }
  function showEyes(nowT) {
    placeEyes();
    // don't pop up right inside the beam
    if (S.torchOn && beamDist(cat.x - scrollX, cat.y - scrollY) < 1.8) { cat.timer = nowT + 900; return; }
    eyesEl.classList.remove('fast', 'blink');
    eyesEl.classList.add('show');
    cat.state = 'idle';
    cat.armedAt = nowT + 700;
    cat.nextBlink = nowT + rnd(1200, 2600);
  }
  function hideCatNow() {
    eyesEl.classList.add('fast'); eyesEl.classList.remove('show', 'blink');
    runner.className = 'runner'; cat.run = null;
  }
  function blink(nowT) {
    eyesEl.classList.add('blink');
    setTimeout(() => eyesEl.classList.remove('blink'), 120);
    if (Math.random() < .3) setTimeout(() => {
      eyesEl.classList.add('blink'); setTimeout(() => eyesEl.classList.remove('blink'), 110);
    }, 260);
    cat.nextBlink = nowT + rnd(2200, 4800);
  }
  function flee(nowT) {
    cat.state = 'flee';
    // eyes snap shut and vanish
    eyesEl.classList.add('fast', 'blink');
    setTimeout(() => eyesEl.classList.remove('show', 'blink'), 90);

    const dir = cat.x < roomW / 2 ? -1 : 1;           // run for the nearest wall
    const headX = dir > 0 ? 96 : 24, headY = 27;       // where the head sits in the 120×70 svg
    const x0 = cat.x - headX, y0 = cat.y - headY;
    const x1 = dir > 0 ? roomW + 60 : -200;
    cat.run = { dir, x0, y0, x1, start: nowT + 340, dur: 560 + Math.abs(x1 - x0) * .25 };
    runner.style.transform = `translate(${x0}px, ${y0}px) scaleX(${dir})`;
    runner.className = 'runner show hiss';

    const pan = clamp(((cat.x - scrollX) / W) * 2 - 1, -1, 1);
    A.hiss(pan);
    setTimeout(() => A.scamper(pan, dir), 300);
  }
  function stepCat(nowT) {
    if (S.lit) return;
    if (cat.state === 'waiting' || cat.state === 'away') {
      if (S.torchOn && cat.timer && nowT > cat.timer) showEyes(nowT);
      return;
    }
    if (cat.state === 'idle') {
      const ex = cat.x - scrollX, ey = cat.y - scrollY;
      // pupils follow the light
      eyesEl.style.setProperty('--look', clamp((S.x - ex) / 240, -1, 1) * 3 + 'px');
      if (nowT > cat.nextBlink) blink(nowT);
      if (S.torchOn && nowT > cat.armedAt && S.I > .18 && beamDist(ex, ey) < .85) flee(nowT);
      return;
    }
    if (cat.state === 'flee' && cat.run) {
      const r = cat.run;
      if (nowT < r.start) return;
      if (!runner.classList.contains('run')) runner.className = 'runner show run';
      const p = clamp((nowT - r.start) / r.dur, 0, 1);
      const e = p * p * (1.6 - .6 * p);                  // quick launch, keeps accelerating
      const x = r.x0 + (r.x1 - r.x0) * e;
      const y = r.y0 - Math.abs(Math.sin(p * Math.PI * 6)) * 7;
      runner.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scaleX(${r.dir})`;
      if (p >= 1) {
        runner.className = 'runner';
        cat.run = null;
        cat.state = 'away';
        cat.spot = (cat.spot + 1) % spots.length;
        cat.timer = nowT + CONFIG.catReturnMs;
      }
    }
  }

  /* ---------- torch ---------- */
  function torchOn() {
    if (S.torchOn) return;
    S.torchOn = true;
    S.onAt = performance.now();
    S.x = S.tx; S.y = S.ty;          // the beam lands where you clicked
    A.click();
    hintEl.classList.add('gone');
    if (cat.state === 'waiting') cat.timer = S.onAt + CONFIG.eyesDelayMs;
  }

  function shake() {
    if (!S.torchOn || S.lit) return;
    S.battery = 1;
    S.boost = 1;
    S.dropUntil = 0;
    S.nextDropOk = performance.now() + 1500;
    A.rattle();
  }

  /* ---------- room lights ---------- */
  function setRoom(v) {
    S.room = v;
    const o = (1 - v).toFixed(3);
    cTint.style.opacity = o; cDark.style.opacity = o; cFx.style.opacity = o;
    eyesEl.style.visibility = v > .02 ? 'hidden' : '';
  }
  function finishLit() {
    S.lit = true; S.busy = false;
    setRoom(1);
    body.classList.add('lit'); body.classList.remove('dark');
    hideCatNow(); cat.state = 'lit';
    overheadShadows();
    setTimeout(() => { if (S.lit) monitorOn(); }, 260);
    PAD.last = performance.now();
    A.setBuzz(0);
  }
  function lightsOn(instant = false) {
    if (S.lit || S.busy) return;
    A.init();
    A.clunk();
    switchEl.classList.add('on');
    if (!S.torchOn) { S.torchOn = true; S.onAt = performance.now(); hintEl.classList.add('gone'); }
    if (instant) { finishLit(); A.humOn(); return; }
    S.busy = true;
    // fluorescent tube strike: flick… flick… flick-ON
    const seq = [[110, .5], [60, 0], [70, .85], [90, 0], [45, .3], [230, 0], [60, .9], [40, .6], [0, 1]];
    let t = 40;
    seq.forEach(([d, v]) => {
      t += d;
      setTimeout(() => { if (!S.busy) return; setRoom(v); if (v > .25) A.tink(v); }, t);
    });
    setTimeout(() => { if (!S.busy) return; finishLit(); A.humOn(); }, t + 30);
  }
  function lightsOff(silent = false) {
    if (!S.lit && !S.busy) return;
    S.busy = false; S.lit = false;
    if (!silent) A.clunk();
    A.humOff();
    switchEl.classList.remove('on');
    monitorOff();
    setRoom(0);
    body.classList.add('dark'); body.classList.remove('lit');
    measure();
    cat.state = 'away';
    cat.spot = (cat.spot + 1) % spots.length;
    cat.timer = performance.now() + 2600;
  }

  function reset() {
    lightsOff(true);
    S.torchOn = false; S.battery = 1; S.boost = 0; S.dropUntil = 0; S.I = 0;
    hideCatNow();
    cat.state = 'waiting'; cat.spot = 0; cat.timer = 0;
    A.setBuzz(0);
    window.scrollTo(0, 0);
  }

  switchEl.addEventListener('click', e => {
    e.preventDefault();
    if (S.lit || S.busy) lightsOff(); else lightsOn();
  });

  /* ---------- input ---------- */
  // mouse shake: count fast direction reversals
  const shk = { x: 0, y: 0, t: 0, dx: 0, dy: 0, hits: [], last: 0 };
  function trackShake(x, y, t) {
    const dt = Math.max(1, t - shk.t);
    const mx = x - shk.x, my = y - shk.y;
    const speed = Math.hypot(mx, my) / dt * 1000;
    if (Math.abs(mx) > 4) {
      const d = Math.sign(mx);
      if (shk.dx && d !== shk.dx && speed > 700) shk.hits.push(t);
      shk.dx = d;
    }
    if (Math.abs(my) > 4) {
      const d = Math.sign(my);
      if (shk.dy && d !== shk.dy && speed > 700) shk.hits.push(t);
      shk.dy = d;
    }
    shk.x = x; shk.y = y; shk.t = t;
    shk.hits = shk.hits.filter(h => t - h < 650);
    if (shk.hits.length >= 4 && t - shk.last > 1000) { shk.last = t; shk.hits = []; shake(); }
  }

  addEventListener('pointermove', e => {
    S.tx = e.clientX; S.ty = e.clientY;
    S.lastInputTouch = e.pointerType === 'touch';
    if (S.lastInputTouch) S.lastTouchT = performance.now();
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') trackShake(e.clientX, e.clientY, e.timeStamp);
  }, { passive: true });

  addEventListener('pointerdown', e => {
    A.init();
    S.tx = e.clientX; S.ty = e.clientY;
    S.lastInputTouch = e.pointerType === 'touch';
    if (S.lastInputTouch) { S.touchDown = true; S.lastTouchT = performance.now(); }
    if (!S.torchOn && !S.lit) {
      torchOn();
      S.swallowClick = true;           // the first click only switches the torch on
    }
  });
  addEventListener('pointerup', () => { S.touchDown = false; });
  addEventListener('pointercancel', () => { S.touchDown = false; });

  addEventListener('click', e => {
    if (S.swallowClick) { S.swallowClick = false; e.preventDefault(); e.stopPropagation(); return; }
    const a = e.target.closest('a');
    if (a && a.getAttribute('href') === '#') e.preventDefault();
  }, true);

  // phones: tilt to aim, shake for new batteries (iOS needs a tap to ask permission)
  const tilt = { asked: false, on: false, base: null };
  function askSensors() {
    if (tilt.asked || !isTouch) return;
    tilt.asked = true;
    const DOE = window.DeviceOrientationEvent, DME = window.DeviceMotionEvent;
    const startOrient = () => { addEventListener('deviceorientation', onOrient); tilt.on = true; };
    const startMotion = () => addEventListener('devicemotion', onMotion);
    if (DOE && typeof DOE.requestPermission === 'function') DOE.requestPermission().then(r => r === 'granted' && startOrient()).catch(() => {});
    else if (DOE) startOrient();
    if (DME && typeof DME.requestPermission === 'function') DME.requestPermission().then(r => r === 'granted' && startMotion()).catch(() => {});
    else if (DME) startMotion();
  }
  addEventListener('touchend', askSensors, { passive: true });

  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    const t = performance.now();
    // while a finger is down (and just after), re-anchor tilt around the finger
    if (!tilt.base || S.touchDown || t - S.lastTouchT < 1200) {
      tilt.base = { b: e.beta, g: e.gamma, x: S.tx, y: S.ty };
      return;
    }
    S.tx = clamp(tilt.base.x + (e.gamma - tilt.base.g) / 22 * W * .5, 0, W);
    S.ty = clamp(tilt.base.y + (e.beta - tilt.base.b) / 22 * H * .5, 0, H);
  }
  const mshk = { hits: [], last: 0 };
  function onMotion(e) {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    const mag = Math.hypot(a.x, a.y || 0, a.z || 0);
    const t = performance.now();
    if (Math.abs(mag - 9.8) > 13) mshk.hits.push(t);
    mshk.hits = mshk.hits.filter(h => t - h < 700);
    if (mshk.hits.length >= 3 && t - mshk.last > 1000) { mshk.last = t; mshk.hits = []; shake(); }
  }

  /* ---------- keys (filming controls) ---------- */
  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 900);
  }
  function setMuted(m) {
    S.muted = m; A.setMuted(m);
    body.classList.toggle('muted', m);
  }
  $('#muteBtn').addEventListener('click', e => { e.stopPropagation(); setMuted(!S.muted); });

  function toggleFullscreen() {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  }

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key.toLowerCase()) {
      case 'r': reset(); toast('reset'); break;
      case 'h': body.classList.toggle('nocursor'); toast(body.classList.contains('nocursor') ? 'cursor hidden' : 'cursor visible'); break;
      case 'b': S.drain = !S.drain; if (!S.drain) { S.battery = 1; } toast('battery drain ' + (S.drain ? 'on' : 'off')); break;
      case 'l': A.init(); if (S.lit) lightsOff(); else lightsOn(true); break;
      case 'f': toggleFullscreen(); break;
      case 'm': setMuted(!S.muted); toast(S.muted ? 'muted' : 'sound on'); break;
      case '?': case '/': helpEl.hidden = !helpEl.hidden; break;
      case 'escape': helpEl.hidden = true; break;
      default: return;
    }
  });

  addEventListener('resize', resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure);

  /* ---------- frame loop ---------- */
  let last = performance.now(), firstFrame = true;

  function frame(nowT) {
    const dt = Math.min(.05, (nowT - last) / 1000);
    last = nowT;
    const t = nowT / 1000;

    // beam follows the hand with a little lag
    const k = 1 - Math.exp(-dt * CONFIG.lag);
    S.x += (S.tx - S.x) * k;
    S.y += (S.ty - S.y) * k;

    // held from below the screen: the spot stretches the further up it lands
    const hx = W * .5, hy = H * 1.3;
    const vx = S.x - hx, vy = S.y - hy;
    S.ang = Math.atan2(vy, vx);
    S.stretch = 1 + .2 * clamp(Math.hypot(vx, vy) / (H * 1.3), 0, 1.3);

    // battery, flicker, boost
    if (S.torchOn && !S.lit && S.drain) S.battery = Math.max(.06, S.battery - dt / CONFIG.drainSeconds);
    S.boost *= Math.exp(-dt * 1.1);
    const lvl = S.battery;
    const low = clamp((.55 - lvl) / .55, 0, 1);
    const n = vnoise(t * 11) * .6 + vnoise(t * 29 + 13) * .4;
    const flickAmt = .035 + .42 * Math.pow(low, 1.2);
    let I = (.34 + .66 * Math.pow(lvl, .55)) * (1 - flickAmt * n);

    let dropping = false;
    if (S.torchOn && !S.lit && lvl < .42 && nowT > S.nextDropOk && nowT > S.dropUntil) {
      if (Math.random() < dt * (.8 + low * 7)) {
        S.dropUntil = nowT + rnd(35, 70 + low * 160);
        S.dropDepth = rnd(.08, .55);
        S.nextDropOk = S.dropUntil + rnd(60, 400);
      }
    }
    if (nowT < S.dropUntil) { I *= S.dropDepth; dropping = true; }

    // switching on: a quick stutter as the contact catches
    if (S.torchOn) {
      const since = nowT - S.onAt;
      if (since < 45) I *= .35; else if (since < 85) I *= .95; else if (since < 120) I *= .55;
    }
    S.I = S.torchOn ? Math.min(1.15, I * (1 + .3 * S.boost)) : 0;
    S.rScale = .7 + .3 * Math.pow(lvl, .5) + .14 * S.boost;
    const warm = clamp(low * 1.1 - S.boost * .4, 0, 1);

    A.setBuzz(S.torchOn && !S.lit ? Math.max(0, flickAmt * n - .05) * 1.6 + (dropping ? .55 : 0) : 0);

    // phones: hold the beam near the top/bottom edge to look further
    if (S.lastInputTouch && S.touchDown && !S.lit && S.torchOn) {
      const edge = H * .12;
      if (S.ty > H - edge) scrollBy(0, (S.ty - (H - edge)) / edge * 900 * dt);
      else if (S.ty < edge) scrollBy(0, -(edge - S.ty) / edge * 900 * dt);
    }

    if (S.room < 1) {
      drawDark();
      drawTint(warm);
      drawFx(t, dt, warm);
      if (S.torchOn && !S.lit) updateShadows();
    } else if (S.lit) {
      overheadShadows();
    }
    if (firstFrame) { cDark.style.background = 'transparent'; firstFrame = false; }

    stepCat(nowT);
    stepPad(nowT);
    stepMonitor(nowT);
    requestAnimationFrame(frame);
  }

  resize();
  setRoom(0);
  requestAnimationFrame(frame);

  // a tiny API for poking at it from the console
  window.torch = { CONFIG, state: S, lightsOn, lightsOff, reset, shake };
})();
