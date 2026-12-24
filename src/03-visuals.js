/* ============================================================ COINS, BLOCH SPHERES, CIRCUIT ============================================================ */
const TAU = Math.PI*2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
function drawFace(c, R, moon) {
  const g = c.createRadialGradient(-R*.3, -R*.35, R*.1, 0, 0, R*1.05);
  g.addColorStop(0, moon ? C.moon : '#ffd873'); g.addColorStop(.55, moon ? C.moon : C.sun); g.addColorStop(1, moon ? C['moon-dk'] : C['sun-dk']);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
  c.strokeStyle = moon ? 'rgba(255,255,255,.45)' : 'rgba(255,250,225,.75)'; c.lineWidth = R*.045; c.beginPath(); c.arc(0, 0, R*.86, 0, TAU); c.stroke();
  if (moon) {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R*.46, Math.PI*.22, Math.PI*1.5, false); c.arc(R*.2, -R*.13, R*.36, Math.PI*1.36, Math.PI*.36, true); c.closePath(); c.fill();
    for (const [x, y, r] of [[.42,-.42,.055],[.6,-.08,.04],[.36,.02,.035]]) { c.beginPath(); c.arc(x*R, y*R, r*R, 0, TAU); c.fill(); }
  } else {
    c.fillStyle = c.strokeStyle = '#6b3c00'; c.beginPath(); c.arc(0, 0, R*.27, 0, TAU); c.fill(); c.lineWidth = R*.09; c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i < 8; i++) { const a = i*TAU/8; c.moveTo(Math.cos(a)*R*.42, Math.sin(a)*R*.42); c.lineTo(Math.cos(a)*R*.62, Math.sin(a)*R*.62); } c.stroke();
  }
}
function drawCoin(c, x, y, R, ang, tilt) {
  const cs = Math.cos(ang), sn = Math.sin(ang), th = R*.085*sn, moon = cs < 0, k = Math.max(.012, Math.abs(cs));
  c.save(); c.translate(x, y); c.rotate(tilt);
  c.fillStyle = moon ? C['sun-dk'] : C['moon-dk'];
  const st = Math.ceil(Math.abs(th)*2) || 1; for (let i = 0; i <= st; i++) { c.beginPath(); c.ellipse(-th + 2*th*i/st, 0, R*k, R, 0, 0, TAU); c.fill(); }
  c.translate(moon ? -th : th, 0); c.scale(k, 1); drawFace(c, R, moon); c.restore();
}
/* Coin motion comes straight from the register: time spent on each side = its probability,
   lean = phase, jitter = lost purity, lock-step = entanglement. */
class CoinView {
  constructor(cv, reg, opt = {}) { this.reg = reg; this.opt = opt; this.cs = []; this.cv = cv; this.yaw = -.5; Loop.add(cv, (c, w, h, t, dt, real) => this.draw(c, w, h, t, dt, real)); }
  layout(w, h) { const n = this.reg.n, gap = w/n, R = Math.min(gap*.34, h*(this.opt.big ? .33 : .27)); return { n, R, cx: i => gap*(i+.5), cy: h*(this.opt.cy || .5) }; }
  hit(px) { return Math.max(0, Math.min(this.reg.n-1, Math.floor(px/this.cv.clientWidth*this.reg.n))); }
  draw(c, w, h, t, dt, real) {
    const r = this.reg, { n, R, cx, cy } = this.layout(w, h); this.pos = [];
    if (this.opt.mode && this.opt.mode() === 'bloch') return this.spheres(c, w, h, dt);
    const lead = {}; // who each coin keeps time with
    if (r.group) r.group.forEach(q => lead[q] = [r.group[0], 1]); 
    [...r.links].sort((a, b) => b.s - a.s).forEach(p => { if (lead[p.j] === undefined) { lead[p.i] = lead[p.i] || [p.i, 1]; lead[p.j] = [lead[p.i][0], p.corr]; } });
    for (let q = 0; q < n; q++) {
      const s = this.cs[q] = this.cs[q] || { ang: 0, tilt: 0, wob: 0, u: q*.37, lift: 0 }, b = r.bloch[q], p0 = (1 + b.z)/2;
      const ownSpin = p0 > .001 && p0 < .999, heat = Math.min(1, r.mix*1.15);
      let off = q*.37; if (lead[q]) { const [m, k] = lead[q]; off = m*.37 + (k > .02 ? 0 : k < -.02 ? .5 : .25); }
      // Pure heat on a resting coin should jitter it, not spin it
      const pureish = Math.hypot(b.x, b.y) > .02 || lead[q] || r.mix < .001; let want;
      if (!ownSpin || !pureish) want = p0 >= .5 ? 0 : Math.PI;
      else { const u = ((t*.62 + off) % 1 + 1) % 1; want = u < p0 ? -Math.PI/2 + Math.PI*u/p0 : Math.PI/2 + Math.PI*(u-p0)/(1-p0); if (OS.still) want = Math.PI/2 - (p0-.5)*2.2 - .28; }
      s.ang += wrap(want - s.ang)*Math.min(1, real*13);
      const ph = Math.hypot(b.x, b.y) > .05 ? Math.atan2(b.y, b.x) : 0; s.tilt += (ph/Math.PI*.5 - s.tilt)*Math.min(1, real*8);
      const j = heat*R*.17, jx = j*(Math.sin(t*17+q*5) + Math.sin(t*29+q*2))*.6, jy = j*(Math.sin(t*23+q*3) + Math.cos(t*13+q))*.6, jr = heat*.3*Math.sin(t*11+q*4);
      this.pos.push({ x: cx(q)+jx, y: cy+jy, rot: s.tilt+jr, ang: s.ang });
    }
    for (const p of this.pos) { c.fillStyle = C.ink; c.globalAlpha = .13; c.beginPath(); c.ellipse(p.x, cy+R*1.27, R*(.35+.5*Math.abs(Math.cos(p.ang))), R*.1, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
    if (r.group) this.ribbon(c, r.group.map(q => this.pos[q]), Math.min(...r.group.map(q => r.rest[q])), t, R, cy, true);
    r.links.forEach(l => this.ribbon(c, [this.pos[l.i], this.pos[l.j]], l.s, t, R, cy, false));
    const sel = this.opt.sel && this.opt.sel();
    this.pos.forEach((p, q) => {
      if (q === sel) { c.strokeStyle = C.act; c.lineWidth = 3; c.setLineDash([7, 6]); c.beginPath(); c.arc(cx(q), cy, R*1.17, 0, TAU); c.stroke(); c.setLineDash([]); }
      drawCoin(c, p.x, p.y, R, p.ang, p.rot); this.name(c, cx(q), h, q);
    });
  }
  name(c, x, h, q) { c.fillStyle = C.ink; c.font = `600 15px ${cssFont}`; c.textAlign = 'center'; c.fillText(L((this.opt.names || [])[q] || `Coin ${q+1}`, `q${q}`), x, h - 12); }
  ribbon(c, ps, s, t, R, cy, group) {
    const top = cy - R*1.35, go = () => { c.beginPath(); ps.slice(1).forEach((b, i) => { const a = ps[i]; c.moveTo(a.x, a.y - R*.9); c.bezierCurveTo(a.x + (b.x-a.x)*.2, top - R*.35, b.x - (b.x-a.x)*.2, top - R*.35, b.x, b.y - R*.9); }); };
    c.save(); c.lineCap = 'round'; c.strokeStyle = C.link; const a = .35 + .65*Math.min(1, s);
    c.globalAlpha = a*.2; c.lineWidth = 16; go(); c.stroke(); c.globalAlpha = a*.35; c.lineWidth = 9; go(); c.stroke(); c.globalAlpha = a; c.lineWidth = 3.5; go(); c.stroke();
    if (group) { c.setLineDash([2, 9]); c.strokeStyle = C.panel2; c.lineWidth = 2; go(); c.stroke(); c.setLineDash([]); }
    c.fillStyle = C.panel2; c.strokeStyle = C.link; c.lineWidth = 2.5;
    ps.slice(1).forEach((b, i) => { const a0 = ps[i]; for (const d of [0, .5]) { const u = (t*.35 + d) % 1, v = 1-u, x0 = a0.x, x3 = b.x, x1 = x0+(x3-x0)*.2, x2 = x3-(x3-x0)*.2, y0 = a0.y-R*.9, y3 = b.y-R*.9, y1 = top-R*.35; c.beginPath(); c.arc(v*v*v*x0+3*v*v*u*x1+3*v*u*u*x2+u*u*u*x3, v*v*v*y0+3*v*v*u*y1+3*v*u*u*y1+u*u*u*y3, 4.5, 0, TAU); c.fill(); c.stroke(); } });
    c.restore();
  }
  spheres(c, w, h, dt) {
    if (!this.grab) this.yaw += dt*.12; const { n, R: R0, cx, cy } = this.layout(w, h), R = R0*.98, pt = .38, cyw = Math.cos(this.yaw), syw = Math.sin(this.yaw), r = this.reg;
    const P = (x, y, z) => { const X = x*cyw - y*syw, Y = x*syw + y*cyw; return [X*R, -(z*Math.cos(pt) - Y*Math.sin(pt))*R, Y*Math.cos(pt) + z*Math.sin(pt)]; }; // depth > 0 is far
    this.vec = this.vec || []; const sel = this.opt.sel && this.opt.sel();
    r.links.forEach(l => { c.strokeStyle = C.link; c.globalAlpha = .4 + .6*l.s; c.lineWidth = 3; c.beginPath(); c.moveTo(cx(l.i), cy-R); c.quadraticCurveTo((cx(l.i)+cx(l.j))/2, cy-R*1.6, cx(l.j), cy-R); c.stroke(); c.globalAlpha = 1; });
    if (r.group) { c.strokeStyle = C.link; c.lineWidth = 3; c.setLineDash([3, 6]); r.group.slice(1).forEach((q, i) => { const a = cx(r.group[i]), b = cx(q); c.beginPath(); c.moveTo(a, cy-R); c.quadraticCurveTo((a+b)/2, cy-R*1.6, b, cy-R); c.stroke(); }); c.setLineDash([]); }
    for (let q = 0; q < n; q++) {
      const b = r.bloch[q], v = this.vec[q] = this.vec[q] || { x: 0, y: 0, z: 1 }; for (const k of 'xyz') v[k] += (b[k]-v[k])*.18;
      c.save(); c.translate(cx(q), cy); const g = c.createRadialGradient(-R*.3, -R*.4, 1, 0, 0, R); g.addColorStop(0, C.panel2); g.addColorStop(1, C.panel); c.fillStyle = g; c.strokeStyle = q === sel ? C.act : C.ink2; c.lineWidth = q === sel ? 3 : 1.5; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.stroke();
      const ring = f => { for (let i = 0; i < 48; i++) { const a = P(...f(i*TAU/48)), d = P(...f((i+1)*TAU/48)); c.globalAlpha = a[2] > 0 ? .22 : .7; c.strokeStyle = C.ink2; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); c.stroke(); } c.globalAlpha = 1; };
      ring(a => [Math.cos(a), Math.sin(a), 0]); ring(a => [Math.cos(a), 0, Math.sin(a)]);
      c.font = `600 12px ${cssFont}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const [t2, x, y, z] of [['|0⟩',0,0,1.27],['|1⟩',0,0,-1.27],['x',1.2,0,0],['y',0,1.2,0]]) { const p = P(x, y, z); c.fillStyle = C.ink; c.globalAlpha = p[2] > .2 ? .55 : 1; c.fillText(t2, p[0], p[1]); } c.globalAlpha = 1;
      const e = P(v.x, v.y, v.z), len = Math.hypot(v.x, v.y, v.z); c.strokeStyle = c.fillStyle = v.z >= 0 ? C['sun-dk'] : C.moon; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(e[0], e[1]); c.stroke(); c.beginPath(); c.arc(e[0], e[1], len < .05 ? 5 : 7, 0, TAU); c.fill();
      c.restore(); c.textBaseline = 'alphabetic'; this.name(c, cx(q), h, q);
    }
  }
}
const cssFont = 'Figtree,"Segoe UI",sans-serif';

function circuitSVG(reg) {
  const X0 = 62, dx = 52, dy = 52, W = Math.max(480, X0 + (reg.ops.length+1)*dx), H = reg.n*dy + 14; let s = '';
  for (let q = 0; q < reg.n; q++) { const y = 32 + q*dy; s += `<text x="6" y="${y+5}" font-size="14" font-weight="600" fill="var(--ink)">q${q} |0⟩</text><path d="M${X0-6} ${y}H${W-8}" stroke="var(--ink2)" stroke-width="1.500"/>`; }
  reg.ops.forEach((o, i) => {
    const x = X0 + 20 + i*dx, y = q => 32 + q*dy;
    if (o.g === 'M') s += `<g class="gate" data-i="${i}"><title>Measurement: ${ket(reg.label(o.r))}. Click to remove.</title><rect x="${x-17}" y="12" width="34" height="${reg.n*dy-14}" fill="var(--sun)" stroke="var(--sun-dk)" stroke-width="2"/>${Array.from({ length: reg.n }, (_, q) => `<text x="${x}" y="${y(q)+5}" text-anchor="middle" font-weight="600" fill="#3b2200">${reg.label(o.r)[q]}</text>`).join('')}</g>`;
    else if (o.g === 'CX') s += `<g class="gate" data-i="${i}"><title>CX q${o.c} to q${o.t}. Click to remove.</title><path d="M${x} ${y(o.c)}V${y(o.t)}" stroke="var(--link)" stroke-width="3"/><circle cx="${x}" cy="${y(o.c)}" r="6" fill="var(--link)"/><circle cx="${x}" cy="${y(o.t)}" r="14" fill="var(--panel2)" stroke="var(--link)" stroke-width="3"/><path d="M${x-14} ${y(o.t)}h28M${x} ${y(o.t)-14}v28" stroke="var(--link)" stroke-width="2.500"/></g>`;
    else s += `<g class="gate" data-i="${i}"><title>${o.g} on q${o.q}. Click to remove.</title><rect x="${x-17}" y="${y(o.q)-17}" width="34" height="34" fill="var(--act)" stroke="var(--act)" stroke-width="2"/><text x="${x}" y="${y(o.q)+6}" text-anchor="middle" font-size="16" font-weight="600" fill="var(--act-ink)">${o.g}</text></g>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`;
}
/* Probability bars. solid bar = measured counts (or live odds before a run), pink marker = theory */
function barsHTML(reg, vals, want, hit) {
  const all = vals.map((v, i) => i), show = OS.nerd || reg.n < 4 ? all : all.filter(i => vals[i] > .004 || (want && want[i] > .004));
  return show.map(i => `<div class="bar ${hit === i ? 'hit' : ''}"><span class="g">${face(reg.label(i))}</span><span class="track"><span class="fill" style="width:${vals[i]*100}%"></span>${want ? `<span class="want" style="left:calc(${want[i]*100}% - ${want[i]*3}px)" title="Expected ${pct(want[i])}"></span>` : ''}</span><em>${OS.nerd ? (vals[i]*100).toFixed(1)+'%' : pct(vals[i])}</em></div>`).join('');
}
