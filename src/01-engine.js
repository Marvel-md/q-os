/* ============================================================
   QUANTUM ENGINE
   - Exact complex statevector (double precision) for the ideal state
   - Exact density matrix alongside it, so noise is computed, not faked
   Qubit 0 is the LEFTMOST symbol in every label, e.g. |q0 q1 q2>.
   ============================================================ */
const Q = (() => {
  const R = Math.SQRT1_2;
  // 2x2 matrices as [a.re,a.im, b.re,b.im, c.re,c.im, d.re,d.im]
  const GATES = {
    H: [R,0, R,0, R,0, -R,0],
    X: [0,0, 1,0, 1,0, 0,0],
    Y: [0,0, 0,-1, 0,1, 0,0],
    Z: [1,0, 0,0, 0,0, -1,0],
    S: [1,0, 0,0, 0,0, 0,1],
    T: [1,0, 0,0, 0,0, R,R]
  };
  const conj = m => m.map((v, i) => (i % 2 ? -v : v));

  function apply1(re, im, bit, m) {
    const s = 1 << bit, N = re.length;
    for (let i = 0; i < N; i++) {
      if (i & s) continue;
      const j = i | s, ar = re[i], ai = im[i], br = re[j], bi = im[j];
      re[i] = m[0]*ar - m[1]*ai + m[2]*br - m[3]*bi;
      im[i] = m[0]*ai + m[1]*ar + m[2]*bi + m[3]*br;
      re[j] = m[4]*ar - m[5]*ai + m[6]*br - m[7]*bi;
      im[j] = m[4]*ai + m[5]*ar + m[6]*bi + m[7]*br;
    }
  }
  function applyCX(re, im, cBit, tBit) {
    const c = 1 << cBit, t = 1 << tBit;
    for (let i = 0; i < re.length; i++) {
      if ((i & c) && !(i & t)) {
        const j = i | t; let x = re[i]; re[i] = re[j]; re[j] = x;
        x = im[i]; im[i] = im[j]; im[j] = x;
      }
    }
  }
  // rho -> (1-l) rho + l * (I/2 on this qubit) x Tr_qubit(rho)
  function depolarize(re, im, n, q, l) {
    if (l <= 0) return;
    const r = 1 << (2*n - 1 - q), c = 1 << (n - 1 - q);
    for (let i = 0; i < re.length; i++) {
      if ((i & r) || (i & c)) continue;
      const a = i, d = i | r | c;
      for (const v of [re, im]) {
        const mean = (v[a] + v[d]) / 2;
        v[a] = (1-l)*v[a] + l*mean; v[d] = (1-l)*v[d] + l*mean;
        v[i | r] *= 1-l; v[i | c] *= 1-l;
      }
    }
  }
  // Eigenvalues of a Hermitian matrix through its real symmetric embedding (Jacobi)
  function eigH(re, im, d) {
    const m = 2*d, A = new Float64Array(m*m);
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) {
      const a = re[i*d+j], b = im[i*d+j];
      A[i*m+j] = a; A[(i+d)*m+j+d] = a; A[i*m+j+d] = -b; A[(i+d)*m+j] = b;
    }
    for (let sweep = 0; sweep < 40; sweep++) {
      let off = 0;
      for (let p = 0; p < m; p++) for (let q = p+1; q < m; q++) {
        const apq = A[p*m+q]; off += apq*apq;
        if (Math.abs(apq) < 1e-15) continue;
        const th = (A[q*m+q] - A[p*m+p]) / (2*apq);
        const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th*th + 1));
        const c = 1 / Math.sqrt(t*t + 1), s = t*c;
        for (let k = 0; k < m; k++) { const x = A[k*m+p], y = A[k*m+q]; A[k*m+p] = c*x - s*y; A[k*m+q] = s*x + c*y; }
        for (let k = 0; k < m; k++) { const x = A[p*m+k], y = A[q*m+k]; A[p*m+k] = c*x - s*y; A[q*m+k] = s*x + c*y; }
      }
      if (off < 1e-22) break;
    }
    const e = []; for (let i = 0; i < m; i++) e.push(A[i*m+i]);
    return e.sort((a, b) => a - b).filter((_, i) => i % 2 === 0);
  }
  // Negativity across "qubit q | everything else": > 0 means entangled
  function negativity(re, im, n, q) {
    const d = 1 << n, b = 1 << (n-1-q), pr = new Float64Array(d*d), pi = new Float64Array(d*d);
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) {
      const i2 = (i & ~b) | (j & b), j2 = (j & ~b) | (i & b);
      pr[i2*d+j2] = re[i*d+j]; pi[i2*d+j2] = im[i*d+j];
    }
    return eigH(pr, pi, d).reduce((s, v) => s + (v < 0 ? -v : 0), 0);
  }
  function reduce(re, im, n, keep) {
    const k = keep.length, d = 1 << n, D = 1 << k, or = new Float64Array(D*D), oi = new Float64Array(D*D);
    let kmask = 0; keep.forEach(q => kmask |= 1 << (n-1-q));
    const sub = i => keep.reduce((s, q) => (s << 1) | ((i >> (n-1-q)) & 1), 0);
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) {
      if ((i & ~kmask) !== (j & ~kmask)) continue;
      const x = sub(i)*D + sub(j); or[x] += re[i*d+j]; oi[x] += im[i*d+j];
    }
    return [or, oi];
  }
  function sampleOne(p) {
    let r = Math.random(), last = 0;
    for (let i = 0; i < p.length; i++) { if (p[i] > 0) { last = i; if ((r -= p[i]) < 0) return i; } }
    return last;
  }

  class Reg {
    constructor(n, noise) { this.n = n; this.noise = noise || (() => 0); this.ops = []; this.update(); }

    // Replays the circuit. fresh=true treats a past peek as "measured and forgotten",
    // which is what you get when the whole experiment is repeated from scratch.
    evolve(fresh) {
      const n = this.n, d = 1 << n, e = this.noise();
      let re = new Float64Array(d), im = new Float64Array(d); re[0] = 1;
      const pr = new Float64Array(d*d), pi = new Float64Array(d*d); pr[0] = 1;
      for (const op of this.ops) {
        if (op.g === 'M') {
          if (fresh) {
            for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) if (i !== j) pr[i*d+j] = pi[i*d+j] = 0;
          } else {
            re.fill(0); im.fill(0); pr.fill(0); pi.fill(0); re[op.k] = 1; pr[op.k*d + op.k] = 1;
          }
        } else if (op.g === 'CX') {
          applyCX(re, im, n-1-op.c, n-1-op.t);
          applyCX(pr, pi, 2*n-1-op.c, 2*n-1-op.t); applyCX(pr, pi, n-1-op.c, n-1-op.t);
          depolarize(pr, pi, n, op.c, e); depolarize(pr, pi, n, op.t, e);
        } else {
          const m = GATES[op.g];
          apply1(re, im, n-1-op.q, m);
          apply1(pr, pi, 2*n-1-op.q, m); apply1(pr, pi, n-1-op.q, conj(m));
          depolarize(pr, pi, n, op.q, e/4);
        }
      }
      for (let q = 0; q < n; q++) depolarize(pr, pi, n, q, e); // heat acting on resting qubits
      return { re, im, pr, pi };
    }
    update() {
      const s = this.evolve(false), n = this.n, d = 1 << n; Object.assign(this, s);
      this.probs = this.diag(s.pr);
      this.dist = this.readout(this.probs);
      let pur = 0; for (let i = 0; i < d*d; i++) pur += s.pr[i]*s.pr[i] + s.pi[i]*s.pi[i];
      this.purity = pur;
      this.mix = Math.max(0, (1 - pur) / (1 - 1/d)); // 0 = clean, 1 = fully scrambled
      this.bloch = []; this.rest = []; this.pair = [];
      for (let q = 0; q < n; q++) {
        const [a, b] = reduce(s.pr, s.pi, n, [q]), x = 2*a[1], y = -2*b[1], z = a[0] - a[3];
        this.bloch.push({ x, y, z, purity: (1 + x*x + y*y + z*z) / 2 });
        this.rest.push(n > 1 ? 2*negativity(s.pr, s.pi, n, q) : 0);
      }
      for (let i = 0; i < n; i++) for (let j = i+1; j < n; j++) {
        const [a, b] = reduce(s.pr, s.pi, n, [i, j]);
        const zz = a[0] - a[5] - a[10] + a[15];
        this.pair.push({ i, j, s: 2*negativity(a, b, 2, 0), same: a[0] + a[15], corr: zz - this.bloch[i].z*this.bloch[j].z });
      }
      const eps = 1e-3;
      this.links = this.pair.filter(p => p.s > eps);
      const linked = new Set(this.links.flatMap(p => [p.i, p.j]));
      const ent = this.rest.map((v, i) => v > eps ? i : -1).filter(i => i >= 0);
      this.group = ent.length > 2 && ent.some(i => !linked.has(i)) ? ent : null;
      return this;
    }
    diag(pr) { const d = 1 << this.n, p = []; for (let i = 0; i < d; i++) p.push(Math.max(0, pr[i*d+i])); return p; }
    readout(p) {
      const f = this.noise()/2, n = this.n; if (!f) return p.slice();
      let a = p.slice();
      for (let q = 0; q < n; q++) { const b = 1 << q; a = a.map((v, i) => (1-f)*v + f*a[i ^ b]); }
      return a;
    }
    get full() { return this.ops.length >= 48; }
    add(op) { this.ops.push(op); return this.update(); }
    gate(g, q) { return this.add({ g, q }); }
    cx(c, t) { return this.add({ g: 'CX', c, t }); }
    undo() { this.ops.pop(); return this.update(); }
    reset() { this.ops = []; return this.update(); }
    get peeked() { const o = this.ops[this.ops.length-1]; return o && o.g === 'M' ? o : null; }
    peek() { // Born's rule, then each reading may flip with the readout error rate
      const k = sampleOne(this.probs), f = this.noise()/2; let r = k;
      for (let q = 0; q < this.n; q++) if (Math.random() < f) r ^= 1 << q;
      const op = { g: 'M', k, r };
      if (this.peeked) this.ops.pop();
      this.add(op); return op;
    }
    rebuild() { if (this.peeked) this.undo(); }
    runDist() { return this.readout(this.diag(this.evolve(true).pr)); }
    label(i) { return i.toString(2).padStart(this.n, '0'); }
    qasm() {
      const L = ['OPENQASM 3.0;', 'include "stdgates.inc";', `qubit[${this.n}] q;`, `bit[${this.n}] c;`];
      this.ops.forEach(o => L.push(o.g === 'M' ? 'c = measure q;' : o.g === 'CX' ? `cx q[${o.c}], q[${o.t}];` : `${o.g.toLowerCase()} q[${o.q}];`));
      if (!this.peeked) L.push('c = measure q;');
      return L.join('\n');
    }
  }
  function parseQasm(src) {
    let n = 0; const ops = [], fail = (l, m) => { throw new Error(`Line ${l}: ${m}`); };
    src.split('\n').forEach((raw, ix) => {
      raw.replace(/\/\/.*/, '').split(';').map(s => s.trim()).filter(Boolean).forEach(s => {
        const l = ix + 1; let m;
        if (/^(OPENQASM|include|bit|barrier)\b/i.test(s)) return;
        if ((m = s.match(/^qubit\[(\d+)\]\s*q$/))) { n = +m[1]; if (n < 3 || n > 4) fail(l, 'this chip has 3 or 4 qubits.'); return; }
        if (/measure/.test(s)) return;
        const chk = q => { if (!n) fail(l, 'declare "qubit[3] q;" first.'); if (q >= n) fail(l, `q[${q}] does not exist.`); return q; };
        if ((m = s.match(/^c(?:x|not)\s+q\[(\d+)\]\s*,\s*q\[(\d+)\]$/i))) { const c = chk(+m[1]), t = chk(+m[2]); if (c === t) fail(l, 'cx needs two different qubits.'); ops.push({ g:'CX', c, t }); return; }
        if ((m = s.match(/^([hxyzst])\s+q\[(\d+)\]$/i))) { ops.push({ g: m[1].toUpperCase(), q: chk(+m[2]) }); return; }
        fail(l, `can't read "${s}". Use h, x, y, z, s, t or cx.`);
      });
    });
    if (!n) throw new Error('Add a line like "qubit[3] q;".');
    if (ops.length > 48) throw new Error('This chip holds up to 48 gates.');
    return { n, ops };
  }
  function sampleMany(p, shots) { const c = p.map(() => 0); for (let i = 0; i < shots; i++) c[sampleOne(p)]++; return c; }

  // One Grover "look": flip the sign of the marked door, then reflect about the mean
  const grover = {
    start: N => new Array(N).fill(1 / Math.sqrt(N)),
    mark: (a, k) => a.map((v, i) => i === k ? -v : v),
    spread: a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return a.map(v => 2*m - v); }
  };
  // One BB84 particle: prepare a bit in a basis / measure it in a basis
  const photon = {
    make(bit, basis) { const re = new Float64Array([1,0]), im = new Float64Array(2); if (bit) apply1(re, im, 0, GATES.X); if (basis) apply1(re, im, 0, GATES.H); return { re, im }; },
    read(ph, basis) { const { re, im } = ph; if (basis) apply1(re, im, 0, GATES.H); return Math.random() < re[1]*re[1] + im[1]*im[1] ? 1 : 0; }
  };
  return { Reg, GATES, sampleOne, sampleMany, parseQasm, grover, photon, negativity };
})();
