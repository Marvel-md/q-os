/* ============================================================ OS CORE ============================================================ */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
// With the kernel running, each signed-in user has separate browser storage
const NS = (() => { try { const u = location.protocol.startsWith('http') && localStorage.getItem('qos-user'); return u ? `qos.@${u}.` : 'qos.'; } catch { return 'qos.'; } })();
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(NS + k)); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch {} } };
const pct = v => { const p = v*100; return (p > 0 && p < 1 ? '<1' : p < 100 && p > 99.5 ? '>99' : Math.round(p)) + '%'; };
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

const OS = {
  space: store.get('space', 'research'), nerd: store.get('nerd', false), theme: store.get('theme2', 'pro'), temp: 15, qec: false,
  still: store.get('still', matchMedia('(prefers-reduced-motion:reduce)').matches), subs: {},
  on(ev, f) { (this.subs[ev] = this.subs[ev] || []).push(f); }, emit(ev, d) { (this.subs[ev] || []).forEach(f => f(d)); },
  // Illustrative noise curve: 0% at 15 mK rising to 25% at 1000 mK
  rawErr() { return .25 * Math.pow((this.temp - 15) / 985, .8); },
  // Error correction: majority vote over three copies fails when 2 or 3 of them fail
  err() { const e = this.rawErr(); return this.qec ? 3*e*e - 2*e*e*e : e; },
  health() { const e = this.err(); return e < .02 ? 0 : e < .1 ? 1 : 2; }
};
const L = (plain, nerd) => OS.nerd ? nerd : plain;
const chip = new Q.Reg(3, () => OS.err()); // the shared chip: Playground and Q-Shell both drive it

/* Dual language: any element with data-p / data-n swaps text (data-tp / data-tn swap its tooltip) */
function relabel(root = document) {
  $$('[data-p]', root).forEach(e => { e.innerHTML = OS.nerd ? e.dataset.n : e.dataset.p; });
  $$('[data-tp]', root).forEach(e => { e.title = OS.nerd ? e.dataset.tn : e.dataset.tp; });
}
const T = (p, n) => `data-p="${p.replace(/"/g, '&quot;')}" data-n="${n.replace(/"/g, '&quot;')}"`;
const TT = (p, n) => `data-tp="${p.replace(/"/g, '&quot;')}" data-tn="${n.replace(/"/g, '&quot;')}"`;

/* ---------- Glyphs ---------- */
const rays = (cx, cy, a, b, n = 8) => Array.from({ length: n }, (_, i) => { const t = i*2*Math.PI/n; return `M${(cx+a*Math.cos(t)).toFixed(1)} ${(cy+a*Math.sin(t)).toFixed(1)}L${(cx+b*Math.cos(t)).toFixed(1)} ${(cy+b*Math.sin(t)).toFixed(1)}`; }).join('');
const SUN = `<svg viewBox="0 0 20 20" role="img" aria-label="Sun"><circle cx="10" cy="10" r="10" fill="var(--sun)"/><circle cx="10" cy="10" r="3.4" fill="#5c3500"/><path d="${rays(10,10,5.2,7.6)}" stroke="#5c3500" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const MOON = `<svg viewBox="0 0 20 20" role="img" aria-label="Moon"><circle cx="10" cy="10" r="10" fill="var(--moon)"/><path d="M12.6 4.4a6 6 0 1 0 3.2 8.6 5 5 0 0 1-3.2-8.6z" fill="#fff"/></svg>`;
const ket = s => `|${s}⟩`;
const face = s => L([...s].map(c => c === '0' ? SUN : MOON).join(''), `<span class="mono">${ket(s)}</span>`);
const faceName = c => c === '0' ? 'Sun' : 'Moon';

const ICON = {
  tour: '<rect x="4" y="8" width="40" height="32" rx="7" fill="#fff" stroke="#12304a" stroke-width="2"/><path d="M4 15a7 7 0 0 1 7-7h26a7 7 0 0 1 7 7v3H4z" fill="#f5ae1b" stroke="#12304a" stroke-width="2"/><path d="M20 23.5v11l9-5.500z" fill="#4336a8"/>',
  play: '<ellipse cx="17" cy="25" rx="13" ry="15" fill="#f5ae1b" stroke="#12304a" stroke-width="2"/><ellipse cx="33" cy="25" rx="11" ry="15" fill="#4a3fb5" stroke="#12304a" stroke-width="2"/><circle cx="17" cy="25" r="4.500" fill="#7a4500"/><path d="M36 18a7.500 7.500 0 1 0 2 11 6.500 6.500 0 0 1-2-11z" fill="#fff"/>',
  race: '<path d="M10 43V6" stroke="#12304a" stroke-width="3" stroke-linecap="round"/><path d="M11 7h29l-6 9 6 9H11z" fill="#fff" stroke="#12304a" stroke-width="2"/><path d="M11 7h7v9h-7zM25 7h7v9h-7zM18 16h7v9h-7zM32 16h3l5 9h-8z" fill="#d92d6f"/>',
  safe: '<rect x="5" y="6" width="38" height="33" rx="6" fill="#4a3fb5" stroke="#12304a" stroke-width="2"/><path d="M11 39v4M37 39v4" stroke="#12304a" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="22.500" r="9" fill="#fff" stroke="#12304a" stroke-width="2"/><path d="M24 22.500l5-4M24 15v2M24 28v2M16.500 22.500h2" stroke="#12304a" stroke-width="2" stroke-linecap="round"/>',
  cat: '<path d="M6 21h36v18a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#f5ae1b" stroke="#12304a" stroke-width="2"/><path d="M14 21V8l6 4h8l6-4v13z" fill="#12304a"/><circle cx="20" cy="17" r="2" fill="#fff"/><circle cx="28" cy="17" r="2" fill="#fff"/><path d="M20 30h8" stroke="#7a4500" stroke-width="3" stroke-linecap="round"/>',
  pc: '<rect x="4" y="7" width="40" height="27" rx="5" fill="#fff" stroke="#12304a" stroke-width="2"/><path d="M17 42h14M24 34v8" stroke="#12304a" stroke-width="3" stroke-linecap="round"/><path d="M24 12v17M16.600 16.200l14.800 8.600M31.400 16.200l-14.800 8.600" stroke="#1583b8" stroke-width="2.600" stroke-linecap="round"/>',
  shell: '<rect x="4" y="7" width="40" height="34" rx="5" fill="#101a2b" stroke="#12304a" stroke-width="2"/><path d="M12 17l7 6-7 6M23 31h12" stroke="#ffd27a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
};
const LINE = {
  comp: '<path d="M2 7h4M12 7h10M2 17h12M20 17h2"/><rect x="6" y="4" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/><path d="M17 7v7"/><circle cx="17" cy="7" r="1.200" fill="currentColor"/>',
  algo: '<path d="M4 4h5v16H4zM9 4h5v16H9z"/><path d="M14.500 5.500l4.500-1.200 3 14.700-4.600 1z"/><path d="M6.500 8v.1M11.500 8v.1"/>',
  var: '<path d="M3 3v18h18"/><path d="M6 6c2 9 5 11 14 11"/><circle cx="10" cy="14" r="1.500"/><circle cx="16" cy="16.700" r="1.500"/>',
  dyn: '<path d="M2 12c2.500-9 5-9 7 0s4.500 9 6.500 0 3-6 6.500-3"/><path d="M2 20h20"/>',
  dev: '<rect x="6" y="6" width="12" height="12" rx="1.500"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/><circle cx="12" cy="12" r="2.500"/>',
  qec: '<path d="M12 2.500l8 3v6c0 5-3.400 8.400-8 10-4.600-1.600-8-5-8-10v-6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  pred: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M12 18l4.500-6M3 21h18M6.500 10.500l1.200 1.200M12 6v2"/><circle cx="12" cy="18" r="1.500"/>',
  why: '<circle cx="10.500" cy="10.500" r="7"/><path d="M15.500 15.500L21 21M7 11h1.500l1.500-3 2 5 1-2h1.500"/>',
  ops: '<path d="M7 3H4v18h3M17 3h3v18h-3"/><path d="M8.500 8.500h.1M12 8.500h.1M15.500 8.500h.1M8.500 12h.1M12 12h.1M15.500 12h.1M8.500 15.500h.1M12 15.500h.1M15.500 15.500h.1" stroke-width="2.200"/>',
  note: '<rect x="5" y="3" width="15" height="18" rx="1.500"/><path d="M3 7h4M3 12h4M3 17h4M11 9l2.500 2.500L11 14M15 14h2.500"/>',
  runs: '<path d="M9 3h6M10 3v6L4.500 18.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3"/><path d="M7.500 15h9"/>',
  cloud: '<path d="M7 18.500a4.500 4.500 0 0 1-.5-8.970A6 6 0 0 1 18 10.500a4 4 0 0 1-.5 8z"/><circle cx="12" cy="14" r="2"/><path d="M12 5V2M4 6l1.500 1.500M20 6l-1.500 1.500"/>',
  jobs: '<rect x="4" y="4" width="16" height="4" rx="1"/><rect x="4" y="10" width="16" height="4" rx="1"/><rect x="4" y="16" width="16" height="4" rx="1"/><path d="M7 6h.1M7 12h.1M7 18h.1"/>',
  files: '<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/>',
  term: '<rect x="3" y="4" width="18" height="16" rx="1.500"/><path d="M7 9l3 3-3 3M12.500 15H17"/>',
  edit: '<path d="M14 3H6.500A1.500 1.500 0 0 0 5 4.500v15A1.500 1.500 0 0 0 6.500 21h11a1.500 1.500 0 0 0 1.500-1.500V8z"/><path d="M14 3v5h5M8.500 12h7M8.500 16h5"/>',
  mon: '<rect x="3" y="4" width="18" height="13" rx="1.500"/><path d="M6 11h3l1.500-3.500 3 6L15 11h3M9 21h6M12 17v4"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="1.500"/><path d="M8 7h8M8.500 12h.1M12 12h.1M15.500 12h.1M8.500 16.500h.1M12 16.500h.1M15.500 16.500h.1" stroke-width="2"/>',
  set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>'
};
const pro = () => OS.theme === 'pro' || OS.theme === 'dark';
const icon = (k, c = '') => LINE[k] && (pro() || !ICON[k]) ? `<svg class="ln ${c}" viewBox="0 0 24 24" aria-hidden="true">${LINE[k]}</svg>` : `<svg class="${c}" viewBox="0 0 48 48" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- Animation loop: only draws canvases in visible windows ---------- */
const Loop = {
  items: [], t: 0, last: 0,
  add(cv, draw) { this.items.push({ cv, draw }); },
  drop(root) { this.items = this.items.filter(i => !root.contains(i.cv)); },
  tick(now) {
    const dt = Math.min(.05, (now - Loop.last)/1000 || 0); Loop.last = now; if (!OS.still) Loop.t += dt;
    for (const { cv, draw } of Loop.items) {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) continue;
      const win = cv.closest('.win'); if (win && win.classList.contains('gone')) continue;
      const d = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(w*d) || cv.height !== Math.round(h*d)) { cv.width = Math.round(w*d); cv.height = Math.round(h*d); }
      const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); draw(c, w, h, Loop.t, OS.still ? 0 : dt, dt);
    }
    requestAnimationFrame(Loop.tick);
  }
};
let C = {}; // theme colours for canvas drawing
function readColors() { ['ink','ink2','line','panel','panel2','act','act-ink','sun','sun-dk','moon','moon-dk','link','ok','bad','s1','s2','s3'].forEach(k => C[k] = cssv('--' + k)); }

/* ---------- Wallpaper: a true two-source interference pattern ---------- */
function wallpaper() {
  const cv = $('#wall'), W = cv.width = Math.ceil(innerWidth/2), H = cv.height = Math.ceil(innerHeight/2), c = cv.getContext('2d');
  if (pro()) { c.fillStyle = OS.theme === 'dark' ? '#121820' : '#e6ebf0'; c.fillRect(0, 0, W, H); return; }
  if (OS.theme === 'classic') { c.fillStyle = '#008080'; c.fillRect(0, 0, W, H); return; }
  const n = OS.theme === 'night', top = n ? [17,29,50] : [178,213,235], bot = n ? [42,42,88] : [250,233,196], hi = n ? [110,104,200] : [255,255,255], k = n ? .3 : .6;
  const im = c.createImageData(W, H), a = W*.40, b = W*.60, y0 = H*1.04, lam = Math.max(13, W/52);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r1 = Math.hypot(x-a, y-y0), r2 = Math.hypot(x-b, y-y0), amp = Math.cos(Math.PI*(r1-r2)/lam), wave = .5 + .5*Math.cos(Math.PI*(r1+r2)/lam);
    const I = amp*amp*wave*k*Math.max(.12, 1 - Math.min(r1, r2)/(H*1.25)), f = y/H, o = (y*W+x)*4;
    for (let j = 0; j < 3; j++) { const g = top[j] + (bot[j]-top[j])*f*f; im.data[o+j] = g + (hi[j]-g)*I; }
    im.data[o+3] = 255;
  }
  c.putImageData(im, 0, 0);
}

/* ---------- Window manager ---------- */
const APPS = {}; // id -> { name:[plain,nerd], desc, w, h, build(body, win), nerd }
const WM = {
  z: 10, open: {},
  small: () => innerWidth <= 760,
  launch(id) {
    if (this.open[id]) { this.show(id); return this.open[id]; }
    const a = APPS[id], el = document.createElement('section'), n = Object.keys(this.open).length;
    el.className = 'win gone'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', a.name[0]); el.dataset.id = id;
    el.innerHTML = `<header class="tbar">${icon(id, 'app')}<b ${T(...a.name)}></b>
      <button class="tb" data-a="min" aria-label="Minimize" title="Minimize"><svg viewBox="0 0 14 14"><path d="M2 11h10"/></svg></button>
      <button class="tb" data-a="max" aria-label="Maximize" title="Maximize or restore"><svg viewBox="0 0 14 14"><rect x="2" y="2" width="10" height="10"/></svg></button>
      <button class="tb x" data-a="close" aria-label="Close" title="Close"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button></header><div class="wbody"></div><div class="grip"></div>`;
    const D = $('#desk'), W = D.clientWidth, H = D.clientHeight, w = Math.min(a.w, W-16), h = Math.min(a.h, H-16);
    const left = W - w > 260 ? 130 + (W - w - 130)/2 : (W - w)/2;
    Object.assign(el.style, { width: w+'px', height: h+'px', left: Math.max(4, Math.min(W-w-4, left + (n%5)*26 - 40))+'px', top: Math.max(4, Math.min(H-h-4, (H-h)/2 + (n%5)*22 - 30))+'px' });
    if (this.small() || a.lab) el.classList.add('max');
    D.appendChild(el); this.open[id] = el; this.applyMax(el);
    this.wire(el, id); a.build($('.wbody', el), el); relabel(el);
    el.offsetWidth; this.show(id); return el;
  },
  applyMax(el) {
    if (el.classList.contains('max')) { el._r = el._r || [el.style.left, el.style.top, el.style.width, el.style.height]; Object.assign(el.style, { left: 0, top: 0, width: '100%', height: '100%' }); }
    else if (el._r) { [el.style.left, el.style.top, el.style.width, el.style.height] = el._r; el._r = null; }
  },
  toggleMax(el) { el.classList.add('anim'); el.classList.toggle('max'); this.applyMax(el); setTimeout(() => el.classList.remove('anim'), 220); },
  show(id) { this.open[id].classList.remove('gone'); this.focus(id); },
  focus(id) { const el = this.open[id]; if (!el) return; el.style.zIndex = ++this.z; $$('.win').forEach(w => w.classList.toggle('focus', w === el)); this.top = id; tasks(); },
  min(id) { this.open[id].classList.add('gone'); this.next(); },
  async close(id, force) { const el = this.open[id]; if (!el) return; if (!force && APPS[id].canClose && !(await APPS[id].canClose())) return; if (!this.open[id]) return; delete this.open[id]; el.classList.add('gone'); el._dead = true; if (APPS[id].stop) APPS[id].stop(); Loop.drop(el); setTimeout(() => el.remove(), 170); this.next(); },
  next() { const v = Object.entries(this.open).filter(([, e]) => !e.classList.contains('gone')).sort((a, b) => b[1].style.zIndex - a[1].style.zIndex)[0]; if (v) this.focus(v[0]); else { this.top = null; tasks(); } },
  wire(el, id) {
    el.addEventListener('pointerdown', () => { if (this.top !== id) this.focus(id); }, true);
    el.addEventListener('focusin', () => { if (this.top !== id && !el.classList.contains('gone')) this.focus(id); });
    const bar = $('.tbar', el);
    bar.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'min') this.min(id); else if (b.dataset.a === 'close') this.close(id); else this.toggleMax(el); });
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) this.toggleMax(el); });
    const drag = (h, move) => h.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.button || el.classList.contains('max')) return;
      h.setPointerCapture(e.pointerId); const s = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }, D = $('#desk');
      const mv = v => move(s, v.clientX - s.x, v.clientY - s.y, D.clientWidth, D.clientHeight), up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    drag(bar, (s, dx, dy, W, H) => { el.style.left = Math.max(100 - s.w, Math.min(W - 100, s.l + dx)) + 'px'; el.style.top = Math.max(0, Math.min(H - 42, s.t + dy)) + 'px'; });
    drag($('.grip', el), (s, dx, dy, W, H) => { el.style.width = Math.max(300, Math.min(W - s.l, s.w + dx)) + 'px'; el.style.height = Math.max(220, Math.min(H - s.t, s.h + dy)) + 'px'; });
  }
};
const pinned = () => OS.space === 'research' ? (Kernel.on ? ['cloud', 'jobs', 'files', 'term', 'comp'] : ['comp', 'algo', 'note', 'runs']) : ['play', 'race', 'cat', 'pc'];
const visible = () => Object.keys(APPS).sort((a, b) => !!APPS[b].kern - !!APPS[a].kern).filter(k => APPS[k].kern ? Kernel.on : OS.space === 'research' ? APPS[k].lab : !APPS[k].lab && (!APPS[k].nerd || OS.nerd));
function tasks() {
  $('#tasks').classList.toggle('many', Object.keys(WM.open).length > 5); const PN = pinned(), ids = [...PN, ...Object.keys(WM.open).filter(k => !PN.includes(k) && (APPS[k].kern || !!APPS[k].lab === (OS.space === 'research')))];
  $('#tasks').innerHTML = ids.map(k => { const o = WM.open[k], n = L(...APPS[k].name); return `<button class="task ${o ? 'open' : ''} ${WM.top === k ? 'on' : ''}" data-id="${k}" title="${n}" aria-label="${n}">${icon(k)}<span>${n}</span></button>`; }).join('');
}
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('off'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('off'), 2600); }

/* ---------- Settings that touch the whole OS ---------- */
function setTheme(t) { OS.theme = t; store.set('theme2', t); document.documentElement.dataset.theme = t; readColors(); wallpaper(); desktop(); tasks(); Object.entries(WM.open).forEach(([k, w]) => { const s = $('.tbar svg', w); if (s) s.outerHTML = icon(k, 'app'); }); OS.emit('theme'); }
function setSpace(s) { OS.space = s; store.set('space', s); document.body.classList.toggle('research', s === 'research'); $$('#space [data-s]').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === s)); desktop(); tasks(); tray(); }
function setNerd(v) { OS.nerd = v; store.set('nerd', v); document.body.classList.toggle('nerd', v); $('#mode').setAttribute('aria-checked', v); relabel(); desktop(); tasks(); tray(); OS.emit('lang'); }
function setNoise(temp, qec = OS.qec) { OS.temp = temp; OS.qec = qec; chip.update(); tray(); OS.emit('noise'); }
function tray() {
  if (OS.space === 'research') { $('#temp').innerHTML = `<span class="dot" style="background:var(--${Dev.on() ? 's2' : 'ok'})"></span><span class="tempt">${Dev.name()}</span>`; $('#temp').title = 'Current device model. Click to change it.'; return; }
  const h = OS.health();
  $('#temp').innerHTML = `<span class="dot" style="background:var(--${['ok','sun','bad'][h]})"></span><span class="tempt">${L(['Chip is cold','Chip is warm','Chip is hot'][h], OS.temp + ' mK')}</span>`;
  $('#temp').title = L('Chip Freezer: how calm your quantum chip is. Click to adjust.', `Mixing chamber ${OS.temp} mK, effective error ${(OS.err()*100).toFixed(1)}%. Click to adjust.`);
}
function desktop() {
  $('.icons').innerHTML = visible().map(k => `<button class="dicon" data-id="${k}" title="${L(...APPS[k].desc)}">${icon(k)}${L(...APPS[k].name)}</button>`).join('');
  $('#start').classList.toggle('wide', Kernel.on); $('#start').innerHTML = `<h3 style="padding:2px 9px 8px">${Kernel.on ? esc(Kernel.user) : OS.space === 'research' ? 'Q-OS Research' : 'Q-OS Learn'}</h3>` + (Kernel.on ? [['System', visible().filter(k => APPS[k].kern)], [OS.space === 'research' ? 'Labs' : 'Learn', visible().filter(k => !APPS[k].kern)]] : [['', visible()]]).map(([h, l]) => `<div>${h ? `<h4>${h}</h4>` : ''}${l.map(k => `<button class="mi" data-id="${k}">${icon(k)}<span><b>${L(...APPS[k].name)}</b><small>${L(...APPS[k].desc)}</small></span></button>`).join('')}</div>`).join('') +
    `<div class="row" style="border-top:1px solid var(--line);margin-top:8px;padding-top:10px"><button class="btn sm" id="m-help">Q-Help</button><button class="btn sm" id="m-min">Show desktop</button><button class="btn sm" id="m-restart">${OS.space === 'research' ? 'Close all windows' : 'Restart'}</button>${Kernel.on ? `<span class="sp"></span><button class="btn sm" id="m-out">Sign out</button>${Kernel.admin ? '<button class="btn sm" id="m-off">Shut down</button>' : ''}` : ''}</div>`;
}

/* ---------- Q-Help ---------- */
const HELP = [
  ['tour,play', ['What is a Quantum Coin?', 'What is a qubit?'], ['It’s a coin with a Sun side and a Moon side. A normal coin always shows one of them. A Quantum Coin can also be <em>spinning</em>, a genuine blend of both, until someone peeks. Then it lands on one side.', 'A two-level quantum system with state α|0⟩ + β|1⟩, where |α|² + |β|² = 1. Sun is |0⟩ and Moon is |1⟩. The coin’s tilt shows relative phase, which a plain probability cannot capture.']],
  ['play,tour,cat', ['What are Magic Twins?', 'What is entanglement?'], ['Two coins that share one answer. Neither has decided yet, but when you peek they agree, however far apart they are. You can’t use this to send a message, because you never get to choose which side comes up.', 'A joint state that can’t be written as a product of single-qubit states, e.g. (|00⟩+|11⟩)/√2. The links you see come from the negativity of the partial transpose. No-signalling still holds: each local marginal is maximally mixed.']],
  ['play', ['Why did my coin stop when I peeked?', 'Why does measurement collapse the state?'], ['Looking forces the coin to pick a side, and the spin is used up. Press Run 100 Tries to repeat the whole recipe from the start and see how often each result turns up.', 'Projective measurement returns basis state k with probability |αₖ|² and leaves the register in |k⟩. Repeated shots re-prepare the circuit each time, so sampling does not consume the definition.']],
  ['pc,play', ['Why do quantum chips need a freezer?', 'Why run at 15 mK?'], ['Heat jostles the coins until they forget what they were doing. Superconducting chips are kept colder than outer space. Open My Quantum PC and warm yours up to see the coins wobble.', 'At ~5 GHz, hf/k ≈ 240 mK, so 15 mK keeps thermal excitation negligible. Here the slider drives an illustrative depolarizing channel plus readout error, from 0% to 25%. Real chips have some error even at 15 mK.']],
  ['race', ['Is quantum faster at everything?', 'Where is there a proven speed-up?'], ['No. It helps with certain puzzles, such as searching or some chemistry and code-breaking problems. For email, video or spreadsheets, a normal computer is better.', 'Grover gives a provable quadratic query speed-up for unstructured search, and Shor is super-polynomial against the best known classical factoring. There is no proven exponential speed-up for NP-hard problems such as the travelling salesman.']],
  ['safe', ['Is the safe really unbreakable?', 'How secure is BB84?'], ['The key exchange is protected by physics: a spy has to touch the particles, and touching them leaves marks. Real equipment can still have flaws, and you need to be sure who you’re talking to.', 'BB84 is information-theoretically secure given an authenticated classical channel and ideal devices. Intercept-resend causes a 25% QBER in the sifted key, above the ~11% abort threshold.']],
  ['cat', ['How do I win the Cat Box?', 'What does Scan Wave compute?'], ['Find four awake cats before you disturb three sleeping ones. Scan Wave shows the odds for a box and its neighbours. The number on an opened box counts sleepy-looking neighbours still closed.', 'It reads |α|² straight from the simulated state. That is a simulator privilege: on real hardware one copy of an unknown state never reveals its amplitudes.']],
  ['play,pc,shell', ['Is this a real quantum computer?', 'What is actually being simulated?'], ['It’s a faithful simulation running in your browser. The odds come from real quantum maths, not a script. Real machines matter when there are far too many coins for a normal computer to follow.', 'An exact 3 or 4 qubit statevector plus the full density matrix, in double precision, with depolarizing channels after every gate. Random outcomes use Math.random().']]
];
function renderHelp() {
  const top = WM.top || '', list = [...(OS.space === 'research' ? RHELP : HELP)].sort((a, b) => b[0].split(',').includes(top) - a[0].split(',').includes(top));
  $('#help').innerHTML = `<div class="row"><h3>Q-Help</h3><span class="sp"></span><button class="tb" id="h-x" aria-label="Close help"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div>` +
    list.map((h, i) => `<details ${i ? '' : 'open'}><summary>${L(...h[1])}</summary><p>${L(...h[2])}</p></details>`).join('') + (OS.space === 'research' ? '' : `<button class="btn" style="margin-top:12px;width:100%" id="h-tour">Take the 1-minute tour</button>`);
}
function pop(id, v) { ['start', 'help', 'notes'].forEach(k => { const on = k === id && v; $('#' + k).hidden = !on; $('#b-' + k).setAttribute('aria-expanded', on); }); if (id === 'help' && v) renderHelp(); if (id === 'notes' && v) Notes.draw(); if (v) $('#' + id + (id === 'start' ? ' .mi' : id === 'help' ? ' summary' : ' button')).focus({ preventScroll: true }); }
function restart() { Object.keys(WM.open).forEach(k => WM.close(k)); if (OS.space === 'research') { pop('start', false); setTimeout(() => WM.launch('comp'), 200); return; } chip.n = 3; chip.reset(); setNoise(15, false); OS.emit('chip'); pop('start', false); setTimeout(() => WM.launch('tour'), 200); toast('Q-OS restarted. Circuit cleared and freezer back to 15 mK.'); }

function boot() {
  document.body.classList.toggle('nerd', OS.nerd);
  $('#b-start').onclick = () => pop('start', $('#start').hidden); $('#b-help').onclick = () => pop('help', $('#help').hidden); $('#b-notes').onclick = () => pop('notes', $('#notes').hidden); $('#b-notes').hidden = !Kernel.on;
  $('#mode').onclick = () => setNerd(!OS.nerd); $('#temp').onclick = () => WM.launch(OS.space === 'research' ? 'dev' : 'pc');
  $('#space').onclick = e => { const b = e.target.closest('[data-s]'); if (b && b.dataset.s !== OS.space) { pop('', false); Object.values(WM.open).forEach(w => w.classList.add('gone')); setSpace(b.dataset.s); WM.launch(b.dataset.s === 'research' ? 'comp' : store.get('seen', false) ? 'play' : 'tour'); } };
  const launch = e => { const b = e.target.closest('[data-id]'); if (b) { pop('start', false); WM.launch(b.dataset.id); } };
  $('.icons').onclick = launch;
  $('#start').onclick = e => { const id = e.target.id; if (id === 'm-help') pop('help', true); else if (id === 'm-restart') restart(); else if (id === 'm-out') Kernel.logout(); else if (id === 'm-off') Kernel.shutdown(); else if (id === 'm-min') { Object.values(WM.open).forEach(w => w.classList.add('gone')); WM.next(); pop('start', false); } else launch(e); };
  $('#start').onkeydown = e => { if (!/Arrow(Up|Down)/.test(e.key)) return; e.preventDefault(); const b = $$('#start button'), i = b.indexOf(document.activeElement); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); };
  $('#help').onclick = e => { if (e.target.closest('#h-x')) pop('help', false); if (e.target.id === 'h-tour') { pop('help', false); WM.launch('tour'); } };
  $('#tasks').onclick = e => { const b = e.target.closest('.task'); if (!b) return; const k = b.dataset.id, w = WM.open[k]; if (w && WM.top === k && !w.classList.contains('gone')) WM.min(k); else WM.launch(k); };
  addEventListener('pointerdown', e => { if (!e.target.closest('.pop,dialog,#b-start,#b-help,#b-notes,#mode,#space')) pop('', false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { const k = !$('#start').hidden ? 'start' : !$('#help').hidden ? 'help' : !$('#notes').hidden ? 'notes' : ''; if (k) { pop('', false); $('#b-' + k).focus(); } } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { wallpaper(); const D = $('#desk'); Object.values(WM.open).forEach(w => { if (WM.small() && !w.classList.contains('max')) { w.classList.add('max'); WM.applyMax(w); } else if (!w.classList.contains('max')) { w.style.left = Math.min(w.offsetLeft, D.clientWidth - 100) + 'px'; w.style.top = Math.min(w.offsetTop, D.clientHeight - 42) + 'px'; } }); }, 120); });
  OS.on('lang', () => { if (!$('#help').hidden) renderHelp(); });
  const clock = () => $('.clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); clock(); setInterval(clock, 5000);
  setNerd(OS.nerd); setSpace(OS.space); setTheme(OS.theme); requestAnimationFrame(Loop.tick);
  WM.launch(Kernel.on ? 'cloud' : OS.space === 'research' ? 'comp' : store.get('seen', false) ? 'play' : 'tour');
}
