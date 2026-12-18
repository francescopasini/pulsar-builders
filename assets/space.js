/* Pulsar Builders — sky, signals and motion. One file shared by every page. */
{
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const body = document.body;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let seed = 1931;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

const mouse = { x: innerWidth / 2, y: innerHeight / 2, sx: 0, sy: 0, in: false };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; }, { passive: true });
document.addEventListener('pointerleave', () => { mouse.in = false; });

let W = innerWidth, H = innerHeight, DPR = Math.min(devicePixelRatio || 1, 2);
let lastY = scrollY, vel = 0;

/* ---------- sky: grainy plate, star-chart grid, 3D starfield with warp ---------- */
const sky = document.createElement('canvas');
sky.id = 'sky'; sky.setAttribute('aria-hidden', 'true');
body.prepend(sky);
const c = sky.getContext('2d');
const gridC = document.createElement('canvas');
const stars = [];
const NSTAR = innerWidth < 700 ? 420 : 900;
for (let i = 0; i < NSTAR; i++) stars.push({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: .05 + rnd() * .95, b: rnd(), r: rnd() < .08, tw: rnd() * TAU });

function drawDust() {
  const pad = 80;
  gridC.width = (W + pad * 2) * DPR; gridC.height = (H + pad * 2) * DPR;
  const g = gridC.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 4211; const rr = () => (s = s * 16807 % 2147483647) / 2147483647;
  const n = Math.round((W + pad * 2) * (H + pad * 2) / 900);
  for (let i = 0; i < n; i++) {
    const a = .08 + rr() ** 2 * .5;
    g.fillStyle = rr() < .12 ? `rgba(95,168,255,${a})` : `rgba(235,232,224,${a})`;
    g.fillRect(Math.round(rr() * (W + pad * 2)), Math.round(rr() * (H + pad * 2)), rr() < .06 ? 2 : 1, 1);
  }
}

// sky height = the large viewport (address bar hidden), so it never changes while scrolling on mobile
const lvh = document.createElement('div');
lvh.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
body.appendChild(lvh);
const skyH = () => Math.max(lvh.offsetHeight, innerHeight);
H = skyH();
function resize() {
  W = innerWidth; H = skyH(); DPR = Math.min(devicePixelRatio || 1, 2);
  sky.width = W * DPR; sky.height = H * DPR;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawDust();
  ridges.forEach(sizeRidge);
  measureDepth();
  if (route) buildRoute();
  if (flight) buildFlight();
  if (train) sizeTrain();
}

/* pulsar (home) */
const core = $('#core');
const catchers = $$('.catch');
// the beam is steered by scrolling: one full turn per ~1100px, eased, still when the page is still
let beam = .6, sScroll = scrollY;
const beamDeg = $('#beamdeg');
function steerBeam() {
  sScroll += (scrollY - sScroll) * .08;
  beam = .6 + sScroll / 1100 * TAU;
  if (beamDeg) { const d = String(Math.round(((beam * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0'); const txt = `beam ${d}°, steered by your scroll`; if (beamDeg.textContent !== txt) beamDeg.textContent = txt; }
}
function nearBeam(ang) {
  let d = ((ang - beam) % Math.PI + Math.PI) % Math.PI;
  return Math.min(d, Math.PI - d);
}

function drawSky(t) {
  c.clearRect(0, 0, W, H);
  c.drawImage(gridC, 0, 0, gridC.width, gridC.height, -80 - mouse.sx * 12, -80 - mouse.sy * 12, W + 160, H + 160);
  mouse.sx += ((mouse.x / W - .5) - mouse.sx) * .05;
  mouse.sy += ((mouse.y / H - .5) - mouse.sy) * .05;

  let pc = null;
  if (core) {
    steerBeam();
    const r = core.getBoundingClientRect();
    if (r.bottom > -200 && r.top < H + 200) pc = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  const speed = RM ? 0 : .0007 + Math.min(Math.abs(vel) * .00022, .028);
  const fov = Math.max(W, H) * .55;
  for (const s of stars) {
    const pz = s.z;
    s.z -= speed;
    if (s.z < .04) { s.z = 1; s.x = rnd() * 2 - 1; s.y = rnd() * 2 - 1; continue; }
    const k = fov / s.z;
    const sx = W / 2 + s.x * k * .9 - mouse.sx * 36 / s.z;
    const sy = H / 2 + s.y * k * .9 - mouse.sy * 36 / s.z;
    if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
    let a = (1 - s.z) * (.45 + .55 * s.b) * (.8 + .2 * Math.sin(t * .002 + s.tw));
    let size = Math.max(1, Math.round((1.15 - s.z) * 2.2 * (.6 + s.b * .6)));
    if (pc) {
      const near = nearBeam(Math.atan2(sy - pc.y, sx - pc.x));
      if (near < .14) { const f = 1 - near / .14; a = Math.min(1, a + f * .9); size += Math.round(f * 1.5); }
    }
    const col = s.r ? '95,168,255' : '235,232,224';
    if (speed > .004) {
      const k2 = fov / Math.min(1, pz + speed * 5);
      c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = size * .8;
      c.beginPath();
      c.moveTo(W / 2 + s.x * k2 * .9 - mouse.sx * 36 / pz, H / 2 + s.y * k2 * .9 - mouse.sy * 36 / pz);
      c.lineTo(sx, sy); c.stroke();
    } else {
      c.fillStyle = `rgba(${col},${a})`;
      c.fillRect(Math.round(sx), Math.round(sy), size, size);
      if (s.b > .985 && s.z < .55) {
        c.fillStyle = `rgba(${col},${a * .35})`;
        c.fillRect(Math.round(sx) - 5, Math.round(sy), 11 + size, 1);
        c.fillRect(Math.round(sx), Math.round(sy) - 5, 1, 11 + size);
      }
    }
  }

  if (pc) drawPulsar(pc, t);
}

function drawPulsar(p, t) {
  const L = Math.hypot(W, H) * 1.2;
  const a0 = beam;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    const a = a0 + k * Math.PI;
    for (const [w, al] of [[.085, .16], [.03, .22], [.008, .4]]) {
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, L);
      g.addColorStop(0, `rgba(214,226,255,${al})`); g.addColorStop(.35, `rgba(120,160,255,${al * .35})`); g.addColorStop(1, 'rgba(95,168,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(p.x, p.y);
      c.lineTo(p.x + Math.cos(a - w) * L, p.y + Math.sin(a - w) * L);
      c.lineTo(p.x + Math.cos(a + w) * L, p.y + Math.sin(a + w) * L);
      c.closePath(); c.fill();
    }
  }
  const flash = .55 + .45 * Math.abs(Math.cos(a0 - .9)) ** 12;
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 90);
  g.addColorStop(0, `rgba(255,255,255,${flash})`); g.addColorStop(.12, `rgba(150,180,255,${.7 * flash})`); g.addColorStop(.45, 'rgba(95,168,255,.12)'); g.addColorStop(1, 'rgba(95,168,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, 90, 0, TAU); c.fill();
  c.restore();
  for (const el of catchers) {
    const r = el.getBoundingClientRect();
    const near = nearBeam(Math.atan2(r.top + r.height / 2 - p.y, r.left + r.width / 2 - p.x));
    el.classList.toggle('lit', near < .09);
  }
}

/* ---------- ridge plots: stacked pulse profiles that answer the mouse ---------- */
const ridges = $$('canvas.ridge').map((cv, i) => {
  const r = { cv, g: cv.getContext('2d'), vis: true, sd: +(cv.dataset.seed || 7 + i), mx: .5, my: -1, hover: 0, shift: 0 };
  cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); r.mx = (e.clientX - b.left) / b.width; r.my = e.clientY - b.top; r.on = true; });
  cv.addEventListener('pointerleave', () => { r.on = false; });
  return r;
});
const ridgeIO = new IntersectionObserver(es => es.forEach(e => { const r = ridges.find(x => x.cv === e.target); if (r) r.vis = e.isIntersecting; }));
ridges.forEach(r => ridgeIO.observe(r.cv));

function sizeRidge(r) {
  const w = r.cv.clientWidth, h = r.cv.clientHeight;
  r.w = w; r.h = h;
  r.cv.width = w * DPR; r.cv.height = h * DPR;
  r.g.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = r.sd * 7919 % 2147483647 || 1;
  const rr = () => (s = s * 16807 % 2147483647) / 2147483647;
  const L = Math.max(14, Math.round(h / 8.5));
  const step = w < 600 ? 4 : 3;
  r.step = step;
  r.lines = [];
  for (let i = 0; i < L; i++) {
    const n = []; for (let j = 0; j <= w / step + 1; j++) n.push(rr());
    let amp = .35 + rr() * .65; if (rr() < .18) amp *= .2;
    r.lines.push({ n, amp, pc: .5 + (rr() - .5) * .05, wd: .022 + rr() * .02, ph: rr() * TAU });
  }
}

const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const bump = (u, c, w) => { const d = (u - c) / w; return Math.exp(-d * d); };
/* each page's header tells its own story:
   route  (case study)   a parcel travels each line, stopping at four checkpoints
   shield (why us)       noise on the left, clean regular pulses after the barrier
   focus  (how we work)  four bands: a vague wobble sharpens into a crisp pulse */
function ridgeY(r, mode, i, L, ln, j, u, t, breathe) {
  const nz = ln.n[j];
  if (mode === 'route') {
    let v = 0;
    for (const c of [.14, .38, .62, .86]) v += .22 * bump(u, c, .005);
    const pos = ((t * .00005 + i * .03) % 1.25) - .12;
    v += (.55 + ln.amp * .45) * (bump(u, pos, .022) + .4 * bump(u, pos - .028, .012));
    return v + nz * .035 + Math.sin(t * .003 + j * .7 + i) * .006;
  }
  if (mode === 'shield') {
    const b = .5 + r.shift * 2.2;
    const chaos = 1 - sstep(b - .015, b + .015, u);
    const wild = (nz - .5) * .9 + Math.sin(u * 90 + t * .006 * (1 + i % 3) + i * 3) * .25;
    const per = .072, ph = ((u - b) % per + per) % per;
    const clean = bump(ph, per / 2, .008) * .75 * breathe;
    return chaos * Math.max(0, wild + .35) * ln.amp + (1 - chaos) * (clean + nz * .012) + bump(u, b, .002) * 1.1;
  }
  if (mode === 'focus') {
    const q = i / (L - 1);
    const band = Math.floor(i * 4 / L) / 3;
    const wd = .2 * (1 - band) ** 2 + .011;
    const amp = .12 + 1.05 * band ** 1.2;
    const fuzz = (1 - band) ** 1.5 * (.09 * nz + .04 * Math.sin(t * .004 + j * .5 + i));
    return amp * bump(u, .5 + r.shift, wd) * breathe + fuzz + nz * .012;
  }
  const d1 = (u - ln.pc - r.shift) / ln.wd;
  const d2 = (u - ln.pc - r.shift - .03) / (ln.wd * .55);
  const pulse = (Math.exp(-(d1 * d1)) + .45 * Math.exp(-(d2 * d2))) * ln.amp * breathe;
  const env = Math.exp(-(((u - .5 - r.shift) / .22) ** 2));
  return pulse + (nz * .07 + Math.sin(t * .003 + j * .7 + i) * .015) * (.25 + env);
}

function drawRidge(r, t) {
  const { g, w, h, lines, step } = r;
  if (!w) return;
  const mode = r.cv.dataset.mode;
  r.hover += ((r.on ? 1 : 0) - r.hover) * .08;
  r.shift += (((r.on ? r.mx : .5) - .5) * .14 - r.shift) * .06;
  g.clearRect(0, 0, w, h);
  const L = lines.length;
  const bandGap = mode === 'focus' ? 3 : 0;
  const gap = h / (L + 7 + bandGap * 3);
  const peak = gap * 7.5;
  let hi = -1;
  if (r.on) {
    let best = 1e9;
    for (let i = 0; i < L; i++) { const y = gap * (i + 7 + bandGap * Math.floor(i * 4 / L)); const d = Math.abs(y - r.my); if (d < best) { best = d; hi = i; } }
  }
  /* work out every height first, then scale the whole plot so the tallest peak never leaves the canvas */
  const N = lines[0].n.length;
  if (!r.d || r.d.length !== L * N) r.d = new Float32Array(L * N);
  const d = r.d, Y0 = [];
  let need = 0;
  for (let i = 0; i < L; i++) {
    const ln = lines[i];
    const y0 = gap * (i + 7 + bandGap * Math.floor(i * 4 / L));
    Y0[i] = y0;
    const breathe = .7 + .3 * Math.sin(t * .0019 + ln.ph);
    const boost = 1 + r.hover * .9 * Math.exp(-(((i - hi) / 3) ** 2));
    const room = Math.max(1, y0 - 6);
    for (let j = 0; j < N; j++) {
      const v = ridgeY(r, mode, i, L, ln, j, j * step / w, t, breathe) * peak * boost;
      d[i * N + j] = v;
      if (v / room > need) need = v / room;
    }
  }
  const target = need > 1 ? 1 / need : 1;
  r.fit = Math.min(target, (r.fit || 1) + (target - (r.fit || 1)) * .05);
  const ys = new Float32Array(N);
  for (let i = 0; i < L; i++) {
    const y0 = Y0[i];
    for (let j = 0; j < N; j++) ys[j] = y0 - d[i * N + j] * r.fit;
    const ln = lines[i];
    g.beginPath(); g.moveTo(0, y0);
    for (let j = 0; j < ln.n.length; j++) g.lineTo(j * step, ys[j]);
    g.lineTo(w, y0); g.lineTo(w, h); g.lineTo(0, h); g.closePath();
    g.fillStyle = '#07080b'; g.fill();
    g.beginPath(); g.moveTo(0, y0);
    for (let j = 0; j < ln.n.length; j++) g.lineTo(j * step, ys[j]);
    g.strokeStyle = i === hi ? '#5fa8ff' : 'rgba(235,232,224,.82)';
    g.lineWidth = i === hi ? 1.6 : 1.1; g.lineJoin = 'round';
    g.stroke();
  }
}

/* ---------- depth: content flies forward as it nears you, and past you as it leaves ---------- */
const deps = $$('[data-depth]');
function measureDepth() {
  for (const el of deps) {
    el.style.transform = 'none';
    const b = el.getBoundingClientRect();
    el._top = b.top + scrollY; el._h = b.height;
    el.style.transform = '';
  }
}
function depth() {
  if (RM) return;
  for (const el of deps) {
    const top = el._top - scrollY, bot = top + el._h;
    const k = +el.dataset.depth || 1;
    const f = clamp((H - top) / (H * .55), 0, 1);
    const e = 1 - (1 - f) ** 3;
    let z = .78 + .22 * e, o = .3 + .7 * e, py = (1 - e) * 70 * k;
    const past = clamp(1 - bot / (H * .28), 0, 1);
    if (past > 0) { z += past * .1 * k; o -= past * .75; py -= past * 30 * k; }
    el.style.setProperty('--z', z.toFixed(4));
    el.style.setProperty('--o', o.toFixed(3));
    el.style.setProperty('--py', py.toFixed(1) + 'px');
  }
}

/* ---------- hover: tilt panels, drift satellites away from the cursor ---------- */
if (!RM) for (const p of $$('.panel')) {
  p.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const b = p.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
    p.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
    p.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
  });
  p.addEventListener('pointerleave', () => { p.style.setProperty('--rx', '0deg'); p.style.setProperty('--ry', '0deg'); });
}
const drifters = $$('[data-drift]').map(el => ({ el, dx: 0, dy: 0 }));
function drift() {
  for (const d of drifters) {
    const b = d.el.getBoundingClientRect();
    const cx = b.left + b.width / 2 - d.dx, cy = b.top + b.height / 2 - d.dy;
    let tx = 0, ty = 0;
    if (mouse.in && FINE && !RM) {
      const vx = cx - mouse.x, vy = cy - mouse.y, dist = Math.hypot(vx, vy) || 1, R = 260;
      if (dist < R) { const f = (1 - dist / R) ** 1.5 * 70; tx = vx / dist * f; ty = vy / dist * f; }
    }
    d.dx += (tx - d.dx) * .09; d.dy += (ty - d.dy) * .09;
    d.el.style.translate = `${d.dx.toFixed(1)}px ${d.dy.toFixed(1)}px`;
  }
}

/* ---------- reticle cursor ---------- */
let ret = null, dot = null, rs = { x: mouse.x, y: mouse.y, w: 30, h: 30 }, lockEl = null;
if (FINE && !RM) {
  ret = document.createElement('div'); ret.id = 'ret'; ret.setAttribute('aria-hidden', 'true');
  ret.innerHTML = '<i></i><i></i><i></i><i></i>';
  dot = document.createElement('div'); dot.id = 'dot'; dot.setAttribute('aria-hidden', 'true');
  body.append(ret, dot); body.classList.add('reticle-on');
  document.addEventListener('pointerover', e => {
    const el = e.target.closest('a,button');
    const b = el && el.getBoundingClientRect();
    lockEl = b && b.width < 420 && b.height < 160 ? el : null;
  });
}
const pad2 = n => String(Math.floor(n)).padStart(2, '0');
function reticle() {
  if (!ret) return;
  let tx, ty, tw, th;
  if (lockEl && lockEl.isConnected) {
    const b = lockEl.getBoundingClientRect(), p = 7;
    tx = b.left - p; ty = b.top - p; tw = b.width + p * 2; th = b.height + p * 2;
    ret.classList.add('lock');
  } else {
    tw = th = 22; tx = mouse.x - 11; ty = mouse.y - 11;
    ret.classList.remove('lock');
  }
  rs.x += (tx - rs.x) * .32; rs.y += (ty - rs.y) * .32; rs.w += (tw - rs.w) * .25; rs.h += (th - rs.h) * .25;
  ret.style.transform = `translate(${rs.x.toFixed(1)}px,${rs.y.toFixed(1)}px)`;
  ret.style.width = rs.w.toFixed(1) + 'px'; ret.style.height = rs.h.toFixed(1) + 'px';
  ret.style.opacity = mouse.in ? 1 : 0;
  dot.style.transform = `translate(${mouse.x - 2}px,${mouse.y - 2}px)`; dot.style.opacity = mouse.in ? 1 : 0;
}

/* ---------- language: the page's <html lang> picks the strings ---------- */
const IT = document.documentElement.lang === 'it';
const T = (en, it) => IT ? it : en;

/* ---------- free demo request: a three-step form ---------- */
// Where requests go, first match wins:
// 1. GOOGLE_FORM: answers land in the "Pulsar Builders - Free demo request" Google Form (Drive folder
//    "Pulsar Builders"). Each finished step is saved as its own row, so half-filled requests are kept too:
//    rows with the same Request ID come from the same visitor, and Stage says how far they got.
//    Leave id empty to skip.
// 2. FORM_ENDPOINT: a form service endpoint such as https://formspree.io/f/xxxx.
const GOOGLE_FORM = {
  id: '1FAIpQLSclLpjJBtnriAubiDKEBWYQ6bbTyabP9rPglBj5MTUlNNqCMA',
  email: 'entry.2125723608', when: 'entry.2031606951', description: 'entry.786965891',
  request: 'entry.2051025974', stage: 'entry.502775067',
};
const FORM_ENDPOINT = '';
const demo = document.createElement('dialog');
demo.id = 'demo'; demo.setAttribute('aria-labelledby', 'demo-title');
demo.innerHTML = `
  <form id="demo-form" novalidate>
    <div class="d-top"><span class="d-prog" aria-hidden="true"><i></i><i></i><i></i></span><span class="d-count" id="demo-count">${T('Step 1 of 3', 'Passo 1 di 3')}</span><button type="button" class="d-x" aria-label="${T('Close', 'Chiudi')}">×</button></div>
    <section class="d-step" data-step="0">
      <h2 id="demo-title">${T('Where should we send your demo?', 'Dove ti mandiamo la demo?')}</h2>
      <label for="demo-email">${T('Your work email', 'La tua email di lavoro')}</label>
      <input id="demo-email" name="email" type="email" autocomplete="email" placeholder="${T('name@company.com', 'nome@azienda.it')}" required>
      <p class="d-err" id="demo-email-err" role="alert"></p>
    </section>
    <section class="d-step" data-step="1" hidden>
      <h2>${T('When do you need the app?', 'Quando ti serve l\'app?')}</h2>
      <div class="d-opts" role="radiogroup" aria-label="${T('When do you need the app?', 'Quando ti serve l\'app?')}">
        <label><input type="radio" name="when" value="Now" id="demo-when-now"><span><b>${T('Now', 'Subito')}</b>${T('The problem is already costing us', 'Il problema ci costa già')}</span></label>
        <label><input type="radio" name="when" value="Soon" id="demo-when-soon"><span><b>${T('Soon', 'Presto')}</b>${T('In the next few months', 'Nei prossimi mesi')}</span></label>
        <label><input type="radio" name="when" value="Haven't decided" id="demo-when-undecided"><span><b>${T("Haven't decided", "Non ho ancora deciso")}</b>${T('Just exploring for now', 'Per ora mi sto informando')}</span></label>
      </div>
      <p class="d-err" id="demo-when-err" role="alert"></p>
    </section>
    <section class="d-step" data-step="2" hidden>
      <h2>${T('What should it do?', 'Cosa deve fare?')}</h2>
      <label for="demo-desc">${T('A few sentences: what your team does, and where the work gets stuck', 'Qualche frase: di cosa si occupa il tuo team e dove il lavoro si inceppa')}</label>
      <textarea id="demo-desc" name="description" rows="5" maxlength="800" placeholder="${T('We take orders by phone and email, then retype them into a spreadsheet. Stock is never up to date.', 'Prendiamo gli ordini per telefono e per email, poi li ricopiamo in un foglio Excel. Il magazzino non è mai aggiornato.')}"></textarea>
      <p class="d-err" id="demo-desc-err" role="alert"></p>
    </section>
    <section class="d-step d-done" data-step="3" hidden>
      <h2>${T("Thanks, we're on it", "Grazie, ci pensiamo noi")}</h2>
      <p id="demo-done-msg"></p>
    </section>
    <div class="d-nav"><button type="button" class="btn small d-back">${T('Back', 'Indietro')}</button><button type="submit" class="btn primary d-next">${T('Next →', 'Avanti →')}</button></div>
  </form>`;
body.append(demo);
const dForm = $('#demo-form', demo), dSteps = $$('.d-step', demo), dBack = $('.d-back', demo), dNext = $('.d-next', demo);
let dStep = 0, dReq = '', dLast = '', dSent = false;
function dData() { return { email: $('#demo-email', demo).value.trim(), when: dForm.when.value, description: $('#demo-desc', demo).value.trim() }; }
// save what the visitor has filled in so far; skipped if nothing changed since the last save
function dSave(stage) {
  if (!GOOGLE_FORM.id) return true;
  const d = dData();
  if (!d.email) return true;
  const sig = JSON.stringify([d, stage]);
  if (sig === dLast) return true;
  dLast = sig;
  if (window.pbTrack && stage !== 'Sent') pbTrack('demo_step', { stage });
  const fd = new URLSearchParams();
  fd.append(GOOGLE_FORM.email, d.email);
  if (d.when) fd.append(GOOGLE_FORM.when, d.when);
  if (d.description) fd.append(GOOGLE_FORM.description, d.description);
  fd.append(GOOGLE_FORM.request, dReq);
  fd.append(GOOGLE_FORM.stage, stage);
  const url = `https://docs.google.com/forms/d/e/${GOOGLE_FORM.id}/formResponse`;
  // sendBeacon still delivers when the visitor closes the tab mid-form
  if (navigator.sendBeacon && navigator.sendBeacon(url, fd)) return true;
  try { fetch(url, { method: 'POST', mode: 'no-cors', body: fd, keepalive: true }); return true; } catch (e) { return false; }
}
function dLeft() { if (!dSent && dStep > 0) dSave(`Left at step ${dStep + 1} of 3`); }
demo.addEventListener('close', dLeft);
addEventListener('pagehide', () => { if (demo.open) dLeft(); });
function dShow(i) {
  dStep = i;
  dSteps.forEach((s, k) => { s.hidden = k !== i; });
  $$('.d-prog i', demo).forEach((el, k) => el.classList.toggle('on', k <= Math.min(i, 2)));
  $('#demo-count', demo).textContent = i < 3 ? T(`Step ${i + 1} of 3`, `Passo ${i + 1} di 3`) : T('Sent', 'Inviata');
  dBack.style.visibility = i > 0 && i < 3 ? 'visible' : 'hidden';
  dNext.textContent = i === 2 ? T('Send request →', 'Invia richiesta →') : i === 3 ? T('Close', 'Chiudi') : T('Next →', 'Avanti →');
  const f = dSteps[i].querySelector('input,textarea');
  if (f) setTimeout(() => f.focus(), 30);
}
function dErr(id, msg) { $('#' + id, demo).textContent = msg; return !msg; }
function dValid(i) {
  if (i === 0) {
    const v = $('#demo-email', demo).value.trim();
    return dErr('demo-email-err', !v ? T('Enter your email address', 'Inserisci il tuo indirizzo email') : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : T("That email address doesn't look right", 'Questo indirizzo email non sembra corretto'));
  }
  if (i === 1) return dErr('demo-when-err', dForm.when.value ? '' : T('Pick one of the three', 'Scegli una delle tre opzioni'));
  if (i === 2) {
    const v = $('#demo-desc', demo).value.trim();
    return dErr('demo-desc-err', v.length < 15 ? T('Write a sentence or two so we know where to start', 'Scrivi una o due frasi, così sappiamo da dove partire') : '');
  }
  return true;
}
$('#demo-email', demo).addEventListener('input', () => dErr('demo-email-err', ''));
$('#demo-desc', demo).addEventListener('input', () => dErr('demo-desc-err', ''));
dForm.addEventListener('change', e => {
  if (e.target.name === 'when') { dErr('demo-when-err', ''); setTimeout(() => { if (dStep === 1) { dSave('Step 2 of 3: timing'); dShow(2); } }, 250); }
});
dBack.addEventListener('click', () => dShow(Math.max(0, dStep - 1)));
$('.d-x', demo).addEventListener('click', () => demo.close());
demo.addEventListener('click', e => { if (e.target === demo) demo.close(); });
dForm.addEventListener('submit', async e => {
  e.preventDefault();
  if (dStep === 3) { demo.close(); return; }
  if (!dValid(dStep)) return;
  if (dStep < 2) { dSave(dStep === 0 ? 'Step 1 of 3: email' : 'Step 2 of 3: timing'); dShow(dStep + 1); return; }
  const data = dData();
  const msg = $('#demo-done-msg', demo);
  if (GOOGLE_FORM.id) {
    if (!dSave('Sent')) { dErr('demo-desc-err', T("Couldn't send your request. Check your connection and try again.", 'Non siamo riusciti a inviare la richiesta. Controlla la connessione e riprova.')); return; }
    dSent = true;
    if (window.pbTrack) pbTrack('generate_lead', { timing: data.when });
    msg.textContent = T(`We'll write to ${data.email} to set up a short call, then build your demo.`, `Scriveremo a ${data.email} per fissare una breve chiamata, poi prepareremo la tua demo.`);
  } else if (FORM_ENDPOINT) {
    dNext.disabled = true; dNext.textContent = 'Sending…';
    try {
      const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error(String(r.status));
      msg.textContent = T(`We'll write to ${data.email} to set up a short call, then build your demo.`, `Scriveremo a ${data.email} per fissare una breve chiamata, poi prepareremo la tua demo.`);
    } catch (err) {
      dNext.disabled = false; dNext.textContent = 'Send request →';
      dErr('demo-desc-err', T("Couldn't send your request. Check your connection and try again.", 'Non siamo riusciti a inviare la richiesta. Controlla la connessione e riprova.'));
      return;
    }
    dNext.disabled = false;
  }
  dShow(3);
});
function openDemo() {
  dForm.reset();
  dReq = Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  dLast = ''; dSent = false;
  if (window.pbTrack) pbTrack('demo_open');
  $$('.d-err', demo).forEach(el => { el.textContent = ''; });
  dShow(0);
  demo.showModal();
}

/* ---------- page transitions ---------- */
const st = document.createElement('div'); st.id = 'static'; body.append(st);
setTimeout(() => body.classList.remove('tuning'), 700);
function go(href) {
  if (RM) { location.href = href; return; }
  body.classList.add('leaving');
  setTimeout(() => { location.href = href; }, 330);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a && a.hasAttribute('data-demo') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); openDemo(); return; }
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || a.target) return;
  const href = a.getAttribute('href') || '';
  if (!/^[\w-]+\.html$/.test(href)) return;
  e.preventDefault(); go(a.href);
});
addEventListener('pageshow', () => body.classList.remove('leaving'));

/* ---------- tuner dial ---------- */
const tuner = $('.tuner');
const tn = { na: 0, nt: 0, cur: -1, drag: false };
if (tuner) {
  const links = $$('a', tuner), n = links.length;
  const CX = 140, CY = 140, R = 92;
  const DEG = n === 5 ? [170, 136, 90, 44, 10] : links.map((_, i) => 170 - i * (160 / (n - 1)));
  const ang = i => i < 0 ? Math.PI : DEG[i] * Math.PI / 180; // no page of the dial open (home, privacy): needle rests flat
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 280 168'); svg.setAttribute('aria-hidden', 'true');
  const arc = (r, op, w) => `<path d="M${CX - r} ${CY} A${r} ${r} 0 0 1 ${CX + r} ${CY}" fill="none" stroke="#ebe8e0" stroke-opacity="${op}" stroke-width="${w}"/>`;
  const ticks = links.map((_, i) => { const t = ang(i); return `<circle cx="${CX + Math.cos(t) * R}" cy="${CY - Math.sin(t) * R}" r="2.2" fill="#ebe8e0"/>`; }).join('');
  svg.innerHTML = `<path d="M${CX - R - 42} ${CY} A${R + 42} ${R + 42} 0 0 1 ${CX + R + 42} ${CY} Z" fill="rgba(7,8,11,.82)"/>
    ${arc(R, .25, 2)}${arc(R * .68, .5, 2)}${arc(R * .36, .9, 2)}${ticks}
    <g id="needle"><line x1="${CX}" y1="${CY}" x2="${CX + R - 8}" y2="${CY}" stroke="#5fa8ff" stroke-width="2" stroke-linecap="round"/></g>
    <circle cx="${CX}" cy="${CY}" r="7" fill="#5fa8ff"/>`;
  tuner.prepend(svg);
  const setFreq = () => {};
  links.forEach((a, i) => {
    const t = ang(i);
    // each label hugs its dot from the outside: beside it on the flanks, above it at the top
    const ux = Math.cos(t), uy = Math.sin(t), LR = R + 8;
    a.style.setProperty('--lx', CX + ux * LR + 'px');
    a.style.setProperty('--ly', CY - uy * LR + 'px');
    a.style.setProperty('--tx', (-50 + 50 * ux).toFixed(1) + '%');
    a.style.setProperty('--ty', (-50 - 50 * uy).toFixed(1) + '%');
    if (a.getAttribute('aria-current') === 'page') tn.cur = i;
    a.addEventListener('pointerenter', () => { tn.nt = ang(i); setFreq(i); });
    a.addEventListener('pointerleave', () => { if (!tn.drag) { tn.nt = ang(tn.cur); setFreq(tn.cur); } });
  });
  tn.na = tn.nt = ang(tn.cur); setFreq(tn.cur);
  tn.needle = $('#needle', svg); tn.CX = CX; tn.CY = CY;
  const toAngle = e => {
    const b = svg.getBoundingClientRect();
    const x = (e.clientX - b.left) * 280 / b.width - CX, y = CY - (e.clientY - b.top) * 168 / b.height;
    return clamp(Math.atan2(Math.max(y, 0), x), 10 * Math.PI / 180, 170 * Math.PI / 180);
  };
  const nearest = a => { let best = 0; links.forEach((_, i) => { if (Math.abs(ang(i) - a) < Math.abs(ang(best) - a)) best = i; }); return best; };
  tuner.addEventListener('pointerdown', e => {
    if (tuner.classList.contains('mini') && !tuner.classList.contains('open') && e.pointerType !== 'mouse' && innerWidth > 760) { e.preventDefault(); e.stopPropagation(); tuner.classList.add('open'); }
  }, true);
  document.addEventListener('pointerdown', e => { if (!tuner.contains(e.target)) tuner.classList.remove('open'); });
  svg.addEventListener('pointerdown', e => { tn.drag = true; svg.setPointerCapture(e.pointerId); tn.nt = toAngle(e); setFreq(nearest(tn.nt)); });
  svg.addEventListener('pointermove', e => { if (tn.drag) { tn.nt = toAngle(e); setFreq(nearest(tn.nt)); } });
  svg.addEventListener('pointerup', () => {
    if (!tn.drag) return; tn.drag = false;
    const i = nearest(tn.nt); tn.nt = ang(i);
    if (i !== tn.cur) go(links[i].href);
  });
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const i = clamp(nearest(tn.nt) + (e.deltaY > 0 ? 1 : -1), 0, n - 1);
    tn.nt = ang(i); setFreq(i);
    clearTimeout(tn.wt); tn.wt = setTimeout(() => { if (i !== tn.cur) go(links[i].href); }, 700);
  }, { passive: false });
}
function needle() {
  if (!tn.needle) return;
  const atBottom = scrollY + H >= document.documentElement.scrollHeight - 120;
  tuner.classList.toggle('mini', scrollY > H * .35 && !atBottom);
  tn.na += (tn.nt - tn.na) * .16;
  tn.needle.setAttribute('transform', `rotate(${(-tn.na * 180 / Math.PI).toFixed(2)} ${tn.CX} ${tn.CY})`);
}

/* ---------- home: pulse trains, steady vs ad hoc ---------- */
const train = $('#train');
let trainTicks = [];
function sizeTrain() {
  const w = train.clientWidth, h = train.clientHeight;
  train.width = w * DPR; train.height = h * DPR;
  train.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 77; const rr = () => (s = s * 16807 % 2147483647) / 2147483647;
  trainTicks = []; let x = 0;
  while (x < w + 400) { x += 18 + rr() * 70; trainTicks.push({ x, h: .2 + rr() * .8, miss: rr() < .22 }); }
}
function drawTrain(t) {
  const g = train.getContext('2d'), w = train.clientWidth, h = train.clientHeight;
  g.clearRect(0, 0, w, h);
  const rows = [h * .42, h * .9], amp = h * .24;
  g.strokeStyle = 'rgba(235,232,224,.25)'; g.lineWidth = 1;
  rows.forEach(y => { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); });
  const jerk = (t * .04 + Math.sin(t * .0011) * 40 + Math.sin(t * .0037) * 18) % (w + 300);
  g.strokeStyle = 'rgba(235,232,224,.75)';
  for (const k of trainTicks) {
    if (k.miss) continue;
    const x = ((k.x - jerk) % (w + 300) + w + 300) % (w + 300) - 100;
    g.beginPath(); g.moveTo(x, rows[0]); g.lineTo(x, rows[0] - amp * k.h); g.stroke();
  }
  const sp = 46, off = (t * .045) % sp;
  g.strokeStyle = '#5fa8ff'; g.lineWidth = 1.5;
  for (let x = -off; x < w; x += sp) { g.beginPath(); g.moveTo(x, rows[1]); g.lineTo(x, rows[1] - amp * .85); g.stroke(); }
}

/* ---------- work: the shipment route as a constellation ---------- */
const route = $('#route');
let routePts = [], comet = [];
const STEPS = [
  [T('The hospital asks', "L'ospedale chiede"), T('for more medicine', 'altri farmaci')],
  [T('A coordinator prepares', 'Un coordinatore prepara'), T('prices every line', 'dà un prezzo a ogni riga')],
  [T('A manager approves', 'Un responsabile approva'), T('or sends it back', 'o la rimanda indietro')],
  [T('The courier delivers', 'Il corriere consegna'), T('ships, then confirms', 'spedisce e conferma')],
];
function buildRoute() {
  const w = route.clientWidth, h = route.clientHeight;
  const wide = w >= 620;
  const m = Math.max(96, w * .1);
  routePts = STEPS.map((_, i) => wide
    ? { x: m + i * (w - 2 * m) / 3, y: h * (i % 2 ? .36 : .64) }
    : { x: 30 + (i % 2) * 26, y: 40 + i * (h - 90) / 3 });
  const lab = routePts.map((p, i) => {
    const [a, b] = STEPS[i];
    if (wide) {
      const up = i % 2 === 1, y = up ? p.y - 52 : p.y + 40;
      return `<text x="${p.x}" y="${y}" text-anchor="middle" class="rt">${a}</text><text x="${p.x}" y="${y + 20}" text-anchor="middle" class="rs">${b}</text>`;
    }
    return `<text x="${p.x + 30}" y="${p.y - 2}" class="rt">${a}</text><text x="${p.x + 30}" y="${p.y + 18}" class="rs">${b}</text>`;
  }).join('');
  const line = routePts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
  const starsSvg = routePts.map((p, i) => `<g class="node" data-i="${i}"><circle cx="${p.x}" cy="${p.y}" r="16" fill="none" stroke="rgba(235,232,224,.22)"/><line x1="${p.x - 11}" y1="${p.y}" x2="${p.x + 11}" y2="${p.y}" stroke="rgba(235,232,224,.5)"/><line x1="${p.x}" y1="${p.y - 11}" x2="${p.x}" y2="${p.y + 11}" stroke="rgba(235,232,224,.5)"/><circle class="core" cx="${p.x}" cy="${p.y}" r="4.5" fill="#ebe8e0"/></g>`).join('');
  let trail = '';
  for (let i = 0; i < 16; i++) trail += `<circle r="${(4.5 * (1 - i / 16)).toFixed(2)}" fill="#5fa8ff" opacity="${(1 - i / 16).toFixed(2)}"/>`;
  route.innerHTML = `<path d="${line}" fill="none" stroke="rgba(235,232,224,.28)" stroke-dasharray="2 6"/>${starsSvg}${lab}<g id="comet">${trail}</g>`;
  comet = $$('#comet circle', route);
}
function routeAt(p) {
  const i = Math.min(2, Math.floor(p)), f = p - i, a = routePts[i], b = routePts[i + 1];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}
function drawRoute(t) {
  if (!routePts.length) return;
  const cyc = 7000, u = (t % cyc) / cyc;
  const p = clamp(u * 1.15, 0, 1) * 3;
  comet.forEach((el, i) => { const q = routeAt(Math.max(0, p - i * .025)); el.setAttribute('cx', q.x.toFixed(1)); el.setAttribute('cy', q.y.toFixed(1)); });
  $$('.node', route).forEach((g, i) => g.classList.toggle('hit', Math.abs(p - i) < .12 || (i === 3 && u > .87)));
}

/* ---------- work: sample app screen, statuses advancing ---------- */
const mock = $('#mock');
const STAGES = IT ? ['Richiesta', 'Prezzata', 'Approvata', 'Spedita', 'Consegnata'] : ['Requested', 'Priced', 'Approved', 'Shipped', 'Delivered'];
const mockRows = [['SH-2041', 'Riverside Clinic', 3], ['SH-2042', 'Northgate General', 1], ['SH-2043', "St. Brigid's", 0], ['SH-2044', 'Hôpital Lumière', 4], ['SH-2045', 'Ospedale Aurora', 2]];
let mockNo = 2046;
function renderMock(changed) {
  mock.innerHTML = mockRows.map(([id, h, s], i) => `<tr${i === changed ? ' class="bump"' : ''}><td>${id}</td><td>${h}</td><td><span class="meter">${STAGES.map((_, k) => `<i class="${k <= s ? (k === 4 ? 'on ha' : 'on') : ''}"></i>`).join('')}</span>${STAGES[s]}</td></tr>`).join('');
}
if (mock) {
  renderMock(-1);
  if (!RM) setInterval(() => {
    const open = mockRows.map((r, i) => r[2] < 4 ? i : -1).filter(i => i >= 0);
    let i;
    if (!open.length || Math.random() < .12) { i = mockRows.findIndex(r => r[2] === 4); if (i < 0) i = 0; mockRows[i] = ['SH-' + mockNo++, mockRows[i][1], 0]; }
    else { i = open[Math.floor(Math.random() * open.length)]; mockRows[i][2]++; }
    renderMock(i);
  }, 1700);
}

/* ---------- process: flight path follows the scroll ---------- */
const flight = $('#flight');
const flightSec = $('.flight');
const flightSteps = $$('.flight .steps li');
let fl = null;
function buildFlight() {
  const w = flight.clientWidth, h = flight.clientHeight;
  if (!w || !h) { fl = null; return; }
  const ys = [.1, .37, .63, .9].map(f => f * h), xs = [.3, .72, .28, .7].map(f => f * w);
  let d = `M${xs[0]} ${ys[0]}`;
  for (let i = 1; i < 4; i++) { const my = (ys[i - 1] + ys[i]) / 2; d += ` C${xs[i - 1]} ${my} ${xs[i]} ${my} ${xs[i]} ${ys[i]}`; }
  const nodes = xs.map((x, i) => `<g class="fnode"><circle cx="${x}" cy="${ys[i]}" r="20" fill="#07080b" stroke="rgba(235,232,224,.35)"/><text x="${x}" y="${ys[i] + 5}" text-anchor="middle">${['I', 'II', 'III', 'IV'][i]}</text></g>`).join('');
  flight.innerHTML = `<path id="fpath" d="${d}" fill="none" stroke="rgba(235,232,224,.25)" stroke-dasharray="3 7"/><path id="fdone" d="${d}" fill="none" stroke="#5fa8ff" stroke-width="1.5"/>${nodes}<circle id="ftok" r="7" fill="#5fa8ff"/><circle id="ftok2" r="18" fill="none" stroke="#5fa8ff" opacity=".5"/>`;
  const path = $('#fpath', flight);
  fl = { path, len: path.getTotalLength(), done: $('#fdone', flight), tok: $('#ftok', flight), tok2: $('#ftok2', flight), nodes: $$('.fnode', flight), stops: [0, 1, 2, 3].map(i => i / 3) };
  fl.done.style.strokeDasharray = fl.len;
}
function drawFlight(t) {
  if (!flightSec) return;
  const b = flightSec.getBoundingClientRect();
  const p = clamp((H * .55 - b.top) / (b.height - H * .45), 0, 1);
  flightSec.style.setProperty('--p', p.toFixed(4));
  flightSteps.forEach((li, i) => li.classList.toggle('on', p >= i / 3 - .04));
  if (!fl) return;
  const q = fl.path.getPointAtLength(p * fl.len);
  fl.tok.setAttribute('cx', q.x); fl.tok.setAttribute('cy', q.y);
  fl.tok2.setAttribute('cx', q.x); fl.tok2.setAttribute('cy', q.y);
  fl.tok2.setAttribute('r', 14 + 6 * Math.sin(t * .006));
  fl.done.style.strokeDashoffset = fl.len * (1 - p);
  fl.nodes.forEach((n, i) => n.classList.toggle('on', p >= fl.stops[i] - .02));
}

/* ---------- contact: copy address ---------- */
for (const b of $$('[data-copy]')) b.addEventListener('click', async () => {
  const label = b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
  catch { const s = $(b.dataset.select); if (s) getSelection().selectAllChildren(s); b.textContent = 'Selected, press copy'; }
  setTimeout(() => { b.textContent = label; }, 1800);
});

/* ---------- loop ---------- */
let rzT;
let rzW = innerWidth;
// mobile browsers fire resize when the address bar slides in/out: only rebuild when the width really changes
addEventListener('resize', () => { if (innerWidth === rzW && skyH() === H) return; rzW = innerWidth; clearTimeout(rzT); rzT = setTimeout(resize, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
resize();
/* moons are lit from the pulsar: the bright side faces it, the shadow falls away from it */
const moons = $$('.sat i');
function moonLight() {
  if (!core || !moons.length) return;
  const cb = core.getBoundingClientRect(), cx = cb.left + cb.width / 2, cy = cb.top + cb.height / 2;
  for (const m of moons) {
    const b = m.getBoundingClientRect();
    const dx = cx - (b.left + b.width / 2), dy = cy - (b.top + b.height / 2), d = Math.hypot(dx, dy) || 1;
    m.style.setProperty('--lx', (dx / d).toFixed(3));
    m.style.setProperty('--ly', (dy / d).toFixed(3));
  }
}
function frame(t) {
  const y = scrollY; vel += ((y - lastY) - vel) * .2; lastY = y;
  drawSky(RM ? 1200 : t);
  for (const r of ridges) if (r.vis) drawRidge(r, RM ? 0 : t);
  depth(); drift(); reticle(); needle(); moonLight();
  if (train) drawTrain(RM ? 0 : t);
  if (route) drawRoute(RM ? 2600 : t);
  drawFlight(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- case study screenshots: click to enlarge ---------- */
const shotBtns = $$('.shot-btn');
if (shotBtns.length) {
  const box = document.createElement('dialog');
  box.id = 'shotbox';
  box.innerHTML = `<div class="app-bar"><span class="dots"><i></i><i></i><i></i></span><span class="t"></span><button type="button">${T('Close', 'Chiudi')} ✕</button></div><img alt="">`;
  body.appendChild(box);
  const img = $('img', box), title = $('.t', box);
  $('button', box).addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  shotBtns.forEach(b => b.addEventListener('click', () => {
    const s = $('img', b);
    img.src = s.currentSrc || s.src; img.alt = s.alt;
    title.textContent = $('figcaption', b.closest('figure')).textContent;
    box.showModal();
  }));
}
}
