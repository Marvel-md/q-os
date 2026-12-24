/* ============================================================ NOISE PREDICTOR: features and model ============================================================
   Predicts the share of shots that will land in the wrong place, from the compiled program and the
   chip's calibration alone. It never simulates the circuit, so it also works far beyond 12 qubits.
   The model learns one thing: what fraction of the errors that happen will be visible in the result. */
const NP = (() => {
  const NAMES = ['qubits', 'measured', 'logCZ', 'logGates', 'depthPerQubit', 'czPerQubit', 'anyError', 'linkErr', 'gateErr', 'waitErr', 'readErr', 'worstShare', 'endsInSuperposition', 'gatesPerQubit', 'nonClifford', 'cone', 'mixers', 'reach', 'flips', 'spread'];
  /* Which errors can reach the result? Walks backwards once, keeping for each qubit the output bits that an X or a
     Z error there would flip. Flips that only swap equally likely outcomes are invisible. This is exact for a single
     error in a Clifford circuit. Other rotations act as X or Y at random, weighted by angle, averaged over passes. */
  function track(M, passes = 24) {
    const at = new Map(M.meas.map((m, j) => [m.q, 1n << BigInt(j)])), r = QX.rng(7), wild = M.ops.some(o => o.g === 'rz' && Math.abs(o.p[0]/(Math.PI/2) - Math.round(o.p[0]/(Math.PI/2))) > 1e-6), R = wild ? passes : 1, by = new Map(); M.loc.forEach(l => { if (!by.has(l.i)) by.set(l.i, []); by.get(l.i).push(l); }); let seen = 0, flip = 0, sum = 0, rank = 0;
    for (let k = 0; k < R; k++) {
      const fx = Array.from({ length: M.n }, (_, q) => at.get(q) || 0n), fz = new Array(M.n).fill(0n), H = []; const hit = (m, p) => { if (p > 0) H.push([m, p]); };
      for (let i = M.ops.length-1; i >= 0; i--) { for (const l of by.get(i) || []) { hit(fx[l.q], l.x); hit(fz[l.q], l.z); hit(fx[l.q] ^ fz[l.q], l.y); } const o = M.ops[i], [a, b] = o.q; if (o.g === 'cz') { const t = fz[a]; fx[a] ^= fz[b]; fx[b] ^= t; } else if (o.g === 'sx') fz[a] ^= fx[a]; else if (o.g === 'rz' && r() < Math.sin(o.p[0])**2) fx[a] ^= fz[a]; }
      const piv = []; const red = m => { for (const v of piv) if ((m ^ v) < m) m ^= v; return m; }; for (let v of fz) { v = red(v); if (v) { piv.push(v); piv.sort((x, y) => x < y ? 1 : -1); } } rank += piv.length/M.meas.length; const memo = new Map(), out = m => { let v = memo.get(m); if (v === undefined) memo.set(m, v = red(m) !== 0n); return v; };
      for (const [m, p] of H) { sum += p; if (m) flip += p; if (out(m)) seen += p; } M.ro.forEach((q, j) => { sum += q.f; flip += q.f; if (out(1n << BigInt(j))) seen += q.f; });
    } return { reach: sum ? seen/sum : 0, flips: sum ? flip/sum : 0, spread: rank/R };
  }
  function features(prog, chip) {
    const M = WHY.model(prog, chip, true, 400), n = M.n, w = { link: 0, gate: 0, wait: 0, read: 0 }, per = new Map(), lg = (s, p) => { const v = -Math.log(1 - Math.min(.999, p)); w[s.kind] += v; per.set(s, (per.get(s) || 0) + v); }; M.loc.forEach(l => lg(l.s, l.x+l.y+l.z)); M.ro.forEach(r => lg(r.s, r.f));
    const tot = w.link + w.gate + w.wait + w.read, any = 1 - Math.exp(-tot), last = new Array(n).fill(null), d = new Array(n).fill(0); let cz = 0, g1 = 0, nc = 0, rz = 0, mix = 0; M.ops.forEach(o => { if (o.g === 'rz') { rz++; const t = Math.abs(o.p[0])/(Math.PI/2); if (Math.abs(t - Math.round(t)) > 1e-6) nc++; return; } if (o.q.length > 1) cz++; else { g1++; if (o.g === 'sx') mix++; } const m = Math.max(...o.q.map(q => d[q])) + 1; o.q.forEach(q => { d[q] = m; last[q] = o.g; }); });
    let cone = 0; for (const m of M.meas) { const S = new Set([m.q]); for (let i = M.ops.length-1; i >= 0 && S.size < n; i--) if (M.ops[i].q.length > 1 && M.ops[i].q.some(q => S.has(q))) M.ops[i].q.forEach(q => S.add(q)); cone += S.size/n; }
    const K = track(M);
    const x = [n, M.meas.length, Math.log1p(cz), Math.log1p(g1), Math.max(...d)/n, cz/n, any, w.link, w.gate, w.wait, w.read, tot ? Math.max(...per.values())/tot : 0, last.filter(g => g === 'sx').length/n, g1/n, rz ? nc/rz : 0, cone/M.meas.length, mix/n, K.reach, K.flips, K.spread]; return { x, any, K, reach: 1 - Math.exp(-tot*K.reach), n, cz, depth: Math.max(...d), parts: w };
  }
  const tree = (t, x) => { let i = 0; while (t.f[i] >= 0) i = x[t.f[i]] <= t.t[i] ? t.l[i] : t.r[i]; return t.v[i]; };
  const visible = (m, x) => Math.max(.01, Math.min(1, m.base + m.lr*m.trees.reduce((s, t) => s + tree(t, x), 0)));
  /* Clifford programs: the tracker alone is near exact at any size. Everything else: the trained model. */
  function predict(prog, chip, m, tune = 1) { const F = features(prog, chip), clifford = F.x[14] === 0, r = clifford ? (F.any ? F.reach/F.any : 1) : visible(m, F.x), D = Math.min(1, F.any*r*tune), B = clifford ? m.bandsC : m.bands, b = B.find(q => F.any <= q.upTo) || B[B.length-1]; return { ...F, D, visible: r, clifford, lo: D*Math.min(1, b.lo), hi: Math.min(1, D*Math.max(1, b.hi)), far: !clifford && F.n > m.trainedTo }; }
  return { NAMES, track, features, predict };
})();
