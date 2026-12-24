/* ============================================================
   RESEARCH ENGINE (up to 16 qubits)
   Statevector, density matrix, and quantum-trajectory simulation, plus an
   OpenQASM 3 parser, compiler, eigensolvers and Pauli algebra.
   Qubit 0 is the leftmost symbol in every label.
   ============================================================ */
const QX = (() => {
  const PI = Math.PI, R = Math.SQRT1_2, MAXQ = 16;
  /* ---------- seeded random numbers, so every run can be reproduced ---------- */
  const rng = seed => { let a = (seed >>> 0) || 1; const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.normal = () => Math.sqrt(-2*Math.log(1 - f()))*Math.cos(2*PI*f()); return f; };

  /* ---------- complex matrices: { d, r, i } row-major ---------- */
  const M = (d, r, i) => ({ d, r: Float64Array.from(r), i: Float64Array.from(i || new Array(d*d).fill(0)) });
  const mat = {
    eye: d => { const m = M(d, new Array(d*d).fill(0)); for (let k = 0; k < d; k++) m.r[k*d+k] = 1; return m; },
    mul: (A, B) => { const d = A.d, m = M(d, new Array(d*d).fill(0)); for (let i = 0; i < d; i++) for (let k = 0; k < d; k++) { const a = A.r[i*d+k], b = A.i[i*d+k]; if (!a && !b) continue; for (let j = 0; j < d; j++) { const c = B.r[k*d+j], e = B.i[k*d+j]; m.r[i*d+j] += a*c - b*e; m.i[i*d+j] += a*e + b*c; } } return m; },
    dag: A => { const d = A.d, m = M(d, new Array(d*d).fill(0)); for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) { m.r[j*d+i] = A.r[i*d+j]; m.i[j*d+i] = -A.i[i*d+j]; } return m; },
    add: (A, B, s = 1) => M(A.d, A.r.map((v, k) => v + s*B.r[k]), A.i.map((v, k) => v + s*B.i[k])),
    scale: (A, a, b = 0) => M(A.d, A.r.map((v, k) => v*a - A.i[k]*b), A.i.map((v, k) => v*a + A.r[k]*b)),
    kron: (A, B) => { const d = A.d*B.d, m = M(d, new Array(d*d).fill(0)); for (let i = 0; i < A.d; i++) for (let j = 0; j < A.d; j++) for (let k = 0; k < B.d; k++) for (let l = 0; l < B.d; l++) { const a = A.r[i*A.d+j], b = A.i[i*A.d+j], c = B.r[k*B.d+l], e = B.i[k*B.d+l], x = (i*B.d+k)*d + j*B.d + l; m.r[x] = a*c - b*e; m.i[x] = a*e + b*c; } return m; },
    trace: A => { let r = 0, i = 0; for (let k = 0; k < A.d; k++) { r += A.r[k*A.d+k]; i += A.i[k*A.d+k]; } return [r, i]; },
    dist: (A, B) => Math.sqrt(A.r.reduce((s, v, k) => s + (v-B.r[k])**2 + (A.i[k]-B.i[k])**2, 0))
  };
  /* Hermitian eigen-decomposition by cyclic complex Jacobi; vectors are columns of V */
  function eigh(H) {
    const d = H.d, A = M(d, H.r, H.i), V = mat.eye(d);
    for (let sw = 0; sw < 60; sw++) {
      let off = 0, tot = 1e-300; for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) { const v = A.r[i*d+j]**2 + A.i[i*d+j]**2; tot += v; if (i !== j) off += v; } if (off < 1e-26*tot) break;
      for (let p = 0; p < d; p++) for (let q = p+1; q < d; q++) {
        const x = A.r[p*d+q], y = A.i[p*d+q], g = Math.hypot(x, y); if (g < 1e-300) continue;
        const cx = x/g, cy = y/g, th = (A.r[q*d+q] - A.r[p*d+p])/(2*g), t = (th >= 0 ? 1 : -1)/(Math.abs(th) + Math.sqrt(th*th+1)), c = 1/Math.sqrt(t*t+1), s = t*c;
        // columns: p' = c p - s e^{-iφ} q ; q' = s e^{iφ} p + c q
        for (const X of [A, V]) for (let k = 0; k < d; k++) { const a = k*d+p, b = k*d+q, pr = X.r[a], pi = X.i[a], qr = X.r[b], qi = X.i[b]; X.r[a] = c*pr - s*(cx*qr + cy*qi); X.i[a] = c*pi - s*(cx*qi - cy*qr); X.r[b] = s*(cx*pr - cy*pi) + c*qr; X.i[b] = s*(cx*pi + cy*pr) + c*qi; }
        for (let k = 0; k < d; k++) { const a = p*d+k, b = q*d+k, pr = A.r[a], pi = A.i[a], qr = A.r[b], qi = A.i[b]; A.r[a] = c*pr - s*(cx*qr - cy*qi); A.i[a] = c*pi - s*(cx*qi + cy*qr); A.r[b] = s*(cx*pr + cy*pi) + c*qr; A.i[b] = s*(cx*pi - cy*pr) + c*qi; }
      }
    }
    const ix = Array.from({ length: d }, (_, k) => k).sort((a, b) => A.r[a*d+a] - A.r[b*d+b]), W = M(d, new Array(d*d).fill(0));
    ix.forEach((o, n) => { for (let k = 0; k < d; k++) { W.r[k*d+n] = V.r[k*d+o]; W.i[k*d+n] = V.i[k*d+o]; } });
    return { w: ix.map(k => A.r[k*d+k]), V: W };
  }
  const fromEig = (w, V) => { const d = V.d, D = M(d, new Array(d*d).fill(0)); w.forEach((v, k) => D.r[k*d+k] = v); return mat.mul(mat.mul(V, D), mat.dag(V)); };

  /* ---------- gate library ---------- */
  const c1 = (a, b, c, d) => M(2, [a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]]), e = t => [Math.cos(t), Math.sin(t)], O = [0, 0], I1 = [1, 0];
  const base = {
    id: () => c1(I1, O, O, I1), x: () => c1(O, I1, I1, O), y: () => c1(O, [0,-1], [0,1], O), z: () => c1(I1, O, O, [-1,0]), h: () => c1([R,0], [R,0], [R,0], [-R,0]),
    s: () => c1(I1, O, O, [0,1]), sdg: () => c1(I1, O, O, [0,-1]), t: () => c1(I1, O, O, e(PI/4)), tdg: () => c1(I1, O, O, e(-PI/4)),
    sx: () => c1([.5,.5], [.5,-.5], [.5,-.5], [.5,.5]), sxdg: () => c1([.5,-.5], [.5,.5], [.5,.5], [.5,-.5]),
    rx: t => c1([Math.cos(t/2),0], [0,-Math.sin(t/2)], [0,-Math.sin(t/2)], [Math.cos(t/2),0]), ry: t => c1([Math.cos(t/2),0], [-Math.sin(t/2),0], [Math.sin(t/2),0], [Math.cos(t/2),0]),
    rz: t => c1(e(-t/2), O, O, e(t/2)), p: t => c1(I1, O, O, e(t)),
    u: (t, f, l) => { const c = Math.cos(t/2), s = Math.sin(t/2); return c1([c,0], [-s*Math.cos(l), -s*Math.sin(l)], [s*Math.cos(f), s*Math.sin(f)], [c*Math.cos(f+l), c*Math.sin(f+l)]); }
  };
  const two = {
    swap: () => M(4, [1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1]), iswap: () => M(4, [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1], [0,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,0]),
    rzz: t => { const c = Math.cos(t/2), s = Math.sin(t/2); return M(4, [c,0,0,0, 0,c,0,0, 0,0,c,0, 0,0,0,c], [-s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,-s]); },
    rxx: t => { const c = Math.cos(t/2), s = -Math.sin(t/2); return M(4, [c,0,0,0, 0,c,0,0, 0,0,c,0, 0,0,0,c], [0,0,0,s, 0,0,s,0, 0,s,0,0, s,0,0,0]); },
    ryy: t => { const c = Math.cos(t/2), s = Math.sin(t/2); return M(4, [c,0,0,0, 0,c,0,0, 0,0,c,0, 0,0,0,c], [0,0,0,s, 0,0,-s,0, 0,-s,0,0, s,0,0,0]); }
  };
  const G = {}; // name -> { c: controls, t: targets, p: parameters, m: matrix builder }
  Object.keys(base).forEach(k => G[k] = { c: 0, t: 1, p: base[k].length, m: base[k] });
  Object.keys(two).forEach(k => G[k] = { c: 0, t: 2, p: two[k].length, m: two[k] });
  for (const [k, b] of [['cx','x'],['cy','y'],['cz','z'],['ch','h'],['csx','sx'],['cp','p'],['crx','rx'],['cry','ry'],['crz','rz']]) G[k] = { c: 1, t: 1, p: G[b].p, m: G[b].m, base: b };
  G.ccx = { c: 2, t: 1, p: 0, m: base.x, base: 'x' }; G.ccz = { c: 2, t: 1, p: 0, m: base.z, base: 'z' }; G.cswap = { c: 1, t: 2, p: 0, m: two.swap, base: 'swap' };
  const ALIAS = { cnot: 'cx', toffoli: 'ccx', phase: 'p', cphase: 'cp', u1: 'p', u3: 'u', U: 'u', CX: 'cx', i: 'id', fredkin: 'cswap', cu1: 'cp' };
  const INV = { s: 'sdg', sdg: 's', t: 'tdg', tdg: 't', sx: 'sxdg', sxdg: 'sx' };
  const isGate = o => !['measure', 'reset', 'barrier'].includes(o.g);
  const nq = o => (o.k || 0) + G[o.g].c + G[o.g].t; // o.k = extra controls (ctrl @)

  /* ---------- parameter expressions (numbers, pi, + - * / ^, functions, named inputs) ---------- */
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, abs: Math.abs, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan };
  function evalExpr(src, env = {}) {
    if (typeof src === 'number') return src;
    const tk = String(src).match(/\d*\.?\d+(?:[eE][+-]?\d+)?|[A-Za-zπθφλβγ_][\wπθφλβγ]*|\*\*|\S/g) || []; let i = 0;
    const atom = () => { const t = tk[i++]; if (t === undefined) throw new Error('unfinished expression'); if (t === '(') { const v = sum(); if (tk[i++] !== ')') throw new Error('missing ")"'); return v; } if (t === '-') return -pow(); if (t === '+') return pow(); if (/^[\d.]/.test(t)) return parseFloat(t);
      if (t === 'pi' || t === 'π') return PI; if (t === 'tau') return 2*PI; if (t === 'euler') return Math.E; if (Object.hasOwn(FN, t)) { if (tk[i++] !== '(') throw new Error(`${t} needs brackets`); const v = sum(); if (tk[i++] !== ')') throw new Error('missing ")"'); return FN[t](v); } if (Object.hasOwn(env, t)) return +env[t]; const er = new Error(`unknown name "${t}"`); er.name1 = t; throw er; };
    const pow = () => { const a = atom(); if (tk[i] === '**' || tk[i] === '^') { i++; return Math.pow(a, pow()); } return a; };
    const prod = () => { let a = pow(); while (tk[i] === '*' || tk[i] === '/' || tk[i] === '%') { const o = tk[i++], b = pow(); a = o === '*' ? a*b : o === '/' ? a/b : a % b; } return a; };
    const sum = () => { let a = prod(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++], b = prod(); a = o === '+' ? a+b : a-b; } return a; };
    const v = sum(); if (i < tk.length) throw new Error(`unexpected "${tk[i]}"`); if (!Number.isFinite(v)) throw new Error('not a finite number'); return v;
  }
  const names = s => typeof s === 'number' ? [] : (String(s).match(/[A-Za-zπθφλβγ_][\wπθφλβγ]*/g) || []).filter(t => !Object.hasOwn(FN, t) && !['pi', 'π', 'tau', 'euler', 'e', 'E'].includes(t));
  const angle = v => { if (typeof v !== 'number') return String(v); if (Math.abs(v) < 1e-12) return '0'; for (const d of [1,2,3,4,6,8,16,32,64]) { const k = v*d/PI; if (Math.abs(k - Math.round(k)) < 1e-9 && Math.abs(k) < 65) { const n = Math.round(k); return (n === 1 ? '' : n === -1 ? '-' : n + '*') + 'pi' + (d > 1 ? '/' + d : ''); } } return String(+v.toPrecision(12)); };

  /* ---------- circuits: { n, m, ops, inputs } ; op = { g, q:[], p:[], k, c, cond:{c,v} } ---------- */
  class Circuit {
    constructor(n = 3, m = 0) { this.n = n; this.m = m; this.ops = []; this.inputs = {}; }
    static from(o) { const c = new Circuit(o.n, o.m || 0); c.ops = JSON.parse(JSON.stringify(o.ops)); c.inputs = { ...(o.inputs || {}) }; return c; }
    clone() { return Circuit.from(this); }
    add(g, q, p = [], extra) { g = ALIAS[g] || g; q = [].concat(q); p = [].concat(p); const o = { g, q, p, ...extra }; this.check(o); this.ops.push(o); return this; }
    check(o) { if (isGate(o)) { if (!Object.hasOwn(G, o.g)) throw new Error(`Unknown gate "${o.g}".`); if (o.q.length !== nq(o)) throw new Error(`${o.g} needs ${nq(o)} qubit${nq(o) > 1 ? 's' : ''}, got ${o.q.length}.`); if (o.p.length !== G[o.g].p) throw new Error(`${o.g} needs ${G[o.g].p} parameter${G[o.g].p === 1 ? '' : 's'}, got ${o.p.length}.`); } o.q.forEach(q => { if (!(Number.isInteger(q) && q >= 0 && q < this.n)) throw new Error(`Qubit ${q} is outside 0 to ${this.n-1}.`); }); if (new Set(o.q).size !== o.q.length) throw new Error(`${o.g} uses the same qubit twice.`); }
    measure(q, c = q) { this.m = Math.max(this.m, c+1); this.ops.push({ g: 'measure', q: [q], p: [], c }); return this; }
    measureAll() { for (let q = 0; q < this.n; q++) this.measure(q, q); return this; }
    reset(q) { this.ops.push({ g: 'reset', q: [q], p: [] }); return this; }
    barrier() { this.ops.push({ g: 'barrier', q: Array.from({ length: this.n }, (_, i) => i), p: [] }); return this; }
    append(c, map = i => i) { c.ops.forEach(o => this.ops.push({ ...o, q: o.q.map(map), p: [...o.p] })); this.m = Math.max(this.m, c.m); return this; }
    inverse() { const c = new Circuit(this.n); c.inputs = { ...this.inputs }; c.ops = [...this.ops].reverse().map(invOp); return c; }
    free() { return [...new Set(this.ops.flatMap(o => o.p.flatMap(names)))]; }
    bind(v = {}) { const env = { ...this.inputs, ...v }, c = new Circuit(this.n, this.m); c.ops = this.ops.map(o => ({ ...o, p: o.p.map(x => evalExpr(x, env)) })); return c; }
    layers() { const f = new Array(this.n).fill(0), col = []; let bit = {}; this.ops.forEach(o => { let a = o.q, lo = Math.min(...a), hi = Math.max(...a), L = 0; for (let q = lo; q <= hi; q++) L = Math.max(L, f[q]); if (o.cond) L = Math.max(L, bit[o.cond.c] || 0); for (let q = lo; q <= hi; q++) f[q] = L+1; if (o.g === 'measure') bit[o.c] = L+1; col.push(L); }); return col; }
    stats() { const f = new Array(this.n).fill(0); let g = 0, t2 = 0, t = 0; const by = {}; this.ops.forEach(o => { if (o.g === 'barrier') { const m = Math.max(...f); f.fill(m); return; } const m = Math.max(...o.q.map(q => f[q])) + 1; o.q.forEach(q => f[q] = m); if (!isGate(o)) return; g++; if (o.q.length > 1) t2++; if (o.g === 't' || o.g === 'tdg') t++; const k = (o.k ? 'ctrl@' : '') + o.g; by[k] = (by[k] || 0) + 1; }); return { gates: g, depth: Math.max(0, ...f), multi: t2, t, by }; }
    qasm() {
      const L = ['OPENQASM 3.0;', 'include "stdgates.inc";', ...Object.entries(this.inputs).map(([k, v]) => `input float ${k}; // = ${v}`), `qubit[${this.n}] q;`]; if (this.m) L.push(`bit[${this.m}] c;`); L.push('');
      this.ops.forEach(o => { const q = o.q.map(i => `q[${i}]`).join(', '); let s = o.g === 'measure' ? `c[${o.c}] = measure ${q};` : o.g === 'barrier' ? 'barrier q;' : o.g === 'reset' ? `reset ${q};` : `${o.k ? `ctrl(${o.k}) @ ` : ''}${o.g}${o.p.length ? `(${o.p.map(angle).join(', ')})` : ''} ${q};`; if (o.cond) s = `if (c[${o.cond.c}] == ${o.cond.v}) { ${s} }`; L.push(s); }); return L.join('\n');
    }
    qiskit() {
      const free = Object.keys(this.inputs), imp = new Set(['from math import pi', 'from qiskit import QuantumCircuit', ...(free.length ? ['from qiskit.circuit import Parameter'] : [])]), L = ['', ...free.map(k => `${k} = Parameter("${k}")`), `qc = QuantumCircuit(${this.n}${this.m ? `, ${this.m}` : ''})`];
      this.ops.forEach(o => {
        const q = o.q.join(', '), N = { cp: 'cp', id: 'id', u: 'u' }[o.g] || o.g; let s, ind = '';
        if (o.cond) { L.push(`with qc.if_test((qc.clbits[${o.cond.c}], ${o.cond.v})):`); ind = '    '; }
        if (o.g === 'measure') s = `qc.measure(${o.q[0]}, ${o.c})`; else if (o.g === 'barrier') s = 'qc.barrier()'; else if (o.g === 'reset') s = `qc.reset(${q})`;
        else if (o.k) { const b = G[o.g]; const cls = { x:'XGate', y:'YGate', z:'ZGate', h:'HGate', s:'SGate', sdg:'SdgGate', t:'TGate', tdg:'TdgGate', sx:'SXGate', sxdg:'SXdgGate', rx:'RXGate', ry:'RYGate', rz:'RZGate', p:'PhaseGate', u:'UGate', swap:'SwapGate', iswap:'iSwapGate', rxx:'RXXGate', ryy:'RYYGate', rzz:'RZZGate', id:'IGate' }[b.base || o.g]; imp.add(`from qiskit.circuit.library import ${cls}`); s = `qc.append(${cls}(${o.p.map(angle).join(', ')}).control(${o.k + b.c}), [${q}])`; }
        else s = `qc.${N}(${[...o.p.map(angle), q].join(', ')})`; L.push(ind + s);
      });
      return [...imp, ...L].join('\n') + '\n\n# Qiskit prints qubit 0 on the RIGHT. Q-OS prints it on the LEFT.\nprint(qc)\n';
    }
  }
  function invOp(o) { if (!isGate(o) && o.g !== 'barrier') throw new Error('Circuits with measurement or reset have no inverse.'); if (o.cond) throw new Error('Conditional gates cannot be inverted.'); if (o.g === 'barrier') return { ...o }; if (INV[o.g]) return { ...o, g: INV[o.g] }; const neg = x => typeof x === 'number' ? -x : `-(${x})`; if (o.g === 'u') return { ...o, p: [neg(o.p[0]), neg(o.p[2]), neg(o.p[1])] }; if (o.g === 'iswap') { throw new Error('Decompose iswap before inverting it.'); } if (o.g === 'csx') return { ...o, g: 'sxdg', k: (o.k || 0) + 1 }; return { ...o, p: o.p.map(neg) }; }

  /* ---------- state kernels ---------- */
  function ap1(re, im, tb, cm, m) {
    const s = 1 << tb, N = re.length, [a, b, c, d] = m.r, [A, B, C2, D] = m.i;
    for (let i0 = 0; i0 < N; i0 += 2*s) for (let i = i0; i < i0 + s; i++) { if ((i & cm) !== cm) continue; const j = i | s, x = re[i], y = im[i], u = re[j], v = im[j]; re[i] = a*x - A*y + b*u - B*v; im[i] = a*y + A*x + b*v + B*u; re[j] = c*x - C2*y + d*u - D*v; im[j] = c*y + C2*x + d*v + D*u; }
  }
  function ap2(re, im, ab, bb, cm, m) {
    const sa = 1 << ab, sb = 1 << bb, N = re.length, ix = [0,0,0,0], xr = [0,0,0,0], xi = [0,0,0,0];
    for (let i = 0; i < N; i++) { if ((i & sa) || (i & sb) || (i & cm) !== cm) continue; ix[0] = i; ix[1] = i|sb; ix[2] = i|sa; ix[3] = i|sa|sb; for (let k = 0; k < 4; k++) { xr[k] = re[ix[k]]; xi[k] = im[ix[k]]; }
      for (let r = 0; r < 4; r++) { let p = 0, q = 0; for (let k = 0; k < 4; k++) { const a = m.r[r*4+k], b = m.i[r*4+k]; p += a*xr[k] - b*xi[k]; q += a*xi[k] + b*xr[k]; } re[ix[r]] = p; im[ix[r]] = q; } }
  }
  const conjM = m => ({ d: m.d, r: m.r, i: m.i.map(v => -v) });
  // width = number of index bits, off = offset of this register's qubit 0 from the top
  function applyGate(re, im, w, off, o, conj) {
    const g = G[o.g], nc = (o.k || 0) + g.c, bit = q => w - 1 - off - q; let cm = 0; for (let i = 0; i < nc; i++) cm |= 1 << bit(o.q[i]);
    let m = g.m(...o.p); if (conj) m = conjM(m); if (g.t === 1) ap1(re, im, bit(o.q[nc]), cm, m); else ap2(re, im, bit(o.q[nc]), bit(o.q[nc+1]), cm, m);
  }
  const zero = n => { const d = 2**n, re = new Float64Array(d), im = new Float64Array(d); re[0] = 1; return { n, re, im }; };
  // Ideal state after all gates (terminal measurements ignored)
  function statevector(c, init) { const b = c.bind(), s = init ? { n: c.n, re: init.re.slice(), im: init.im.slice() } : zero(c.n); if (dynamic(b)) throw new Error('This circuit measures or resets partway through, so it has no single final statevector.'); b.ops.forEach(o => isGate(o) && applyGate(s.re, s.im, c.n, 0, o)); return s; }
  function dynamic(c) { const done = new Set(); for (const o of c.ops) { if (o.cond || o.g === 'reset') return true; if (o.g === 'barrier') continue; if (o.g === 'measure') { if (done.has(o.q[0])) return true; done.add(o.q[0]); } else if (o.q.some(q => done.has(q))) return true; } return false; }

  /* ---------- noise: depolarizing + T1/T2 relaxation + readout flips ---------- */
  const DEVICES = {
    ideal: { name: 'Ideal', p1: 0, p2: 0, ro: 0, T1: 0, T2: 0, t1: 0, t2: 0 },
    sc: { name: 'Superconducting-like', p1: 3e-4, p2: 7e-3, ro: .012, T1: 180, T2: 120, t1: .035, t2: .3 },
    ion: { name: 'Trapped-ion-like', p1: 1e-4, p2: 3e-3, ro: .003, T1: 1e7, T2: 1e6, t1: 10, t2: 200 },
    noisy: { name: 'Early prototype', p1: 4e-3, p2: .04, ro: .05, T1: 40, T2: 30, t1: .05, t2: .5 }
  }; // times in microseconds
  const relax = (D, t) => { const g = D.T1 > 0 ? 1 - Math.exp(-t/D.T1) : 0, rp = D.T2 > 0 ? Math.max(0, 1/D.T2 - (D.T1 > 0 ? .5/D.T1 : 0)) : 0; return { g, z: (1 - Math.exp(-t*rp))/2 }; };
  // Calibrated devices carry one error rate per qubit and per coupler; rz is a frame change and costs nothing
  const lam = (D, o, q) => !D.per ? (o.q.length > 1 ? D.p2 : D.p1) : o.g === 'rz' ? 0 : o.q.length > 1 ? D.l2[Math.min(...o.q) + '-' + Math.max(...o.q)] || 0 : D.l1[q] || 0;
  const noisy = D => D && (D.per || D.p1 || D.p2 || D.T1 || D.T2);
  function dmRelax(re, im, n, q, r) { const N = re.length, a = 1 << (2*n-1-q), b = 1 << (n-1-q), k = Math.sqrt(1-r.g)*(1-2*r.z); for (let i = 0; i < N; i++) { if ((i&a) || (i&b)) continue; const d = i|a|b; re[i] += r.g*re[d]; im[i] += r.g*im[d]; re[d] *= 1-r.g; im[d] *= 1-r.g; re[i|a] *= k; im[i|a] *= k; re[i|b] *= k; im[i|b] *= k; } }
  function dmDepol(re, im, n, q, l) { const N = re.length, a = 1 << (2*n-1-q), b = 1 << (n-1-q); for (let i = 0; i < N; i++) { if ((i&a) || (i&b)) continue; const d = i|a|b; for (const v of [re, im]) { const m = (v[i]+v[d])/2; v[i] = (1-l)*v[i] + l*m; v[d] = (1-l)*v[d] + l*m; v[i|a] *= 1-l; v[i|b] *= 1-l; } } }
  function density(c, D) { const b = c.bind(), n = c.n; if (n > 7) throw new Error('Density-matrix simulation is limited to 7 qubits.'); if (dynamic(b)) throw new Error('Use shots for circuits with mid-circuit measurement.'); const s = zero(2*n), ns = noisy(D);
    b.ops.forEach(o => { if (!isGate(o)) return; applyGate(s.re, s.im, 2*n, 0, o); applyGate(s.re, s.im, 2*n, n, o, true); if (ns) { const m = o.q.length > 1, r = relax(D, m ? D.t2 : D.t1); o.q.forEach(q => { const l = lam(D, o, q); if (l) dmDepol(s.re, s.im, n, q, l); if (r.g || r.z) dmRelax(s.re, s.im, n, q, r); }); } }); return M(2**n, s.re, s.im); }
  const PM = [null, base.x(), base.y(), base.z()];
  function kick(s, q, l, r, rand) { // one random noise event on a pure trajectory
    const tb = s.n-1-q; if (l && rand() < l) { const k = rand()*4|0; if (k) ap1(s.re, s.im, tb, 0, PM[k]); }
    if (r.z && rand() < r.z) ap1(s.re, s.im, tb, 0, PM[3]);
    if (r.g) { const p1 = prob1(s, q); if (rand() < r.g*p1) { const b = 1 << tb, k = 1/Math.sqrt(p1); for (let i = 0; i < s.re.length; i++) if (!(i&b)) { s.re[i] = s.re[i|b]*k; s.im[i] = s.im[i|b]*k; s.re[i|b] = s.im[i|b] = 0; } } else { const b = 1 << tb, k = 1/Math.sqrt(1 - r.g*p1), d = Math.sqrt(1-r.g)*k; for (let i = 0; i < s.re.length; i++) { const f = i&b ? d : k; s.re[i] *= f; s.im[i] *= f; } } }
  }
  function prob1(s, q) { const b = 1 << (s.n-1-q); let p = 0; for (let i = 0; i < s.re.length; i++) if (i&b) p += s.re[i]**2 + s.im[i]**2; return p; }
  function collapse(s, q, rand) { const p1 = prob1(s, q), v = rand() < p1 ? 1 : 0, b = 1 << (s.n-1-q), k = 1/Math.sqrt(v ? p1 : 1-p1); for (let i = 0; i < s.re.length; i++) { if (((i&b) ? 1 : 0) === v) { s.re[i] *= k; s.im[i] *= k; } else s.re[i] = s.im[i] = 0; } return v; }
  const probs = s => Float64Array.from(s.re, (v, i) => v*v + s.im[i]**2), bin = (i, n) => i.toString(2).padStart(n, '0');
  const sampler = (p, rand) => { const c = new Float64Array(p.length); let t = 0; for (let i = 0; i < p.length; i++) c[i] = t += Math.max(0, p[i]); return () => { const r = rand()*t; let lo = 0, hi = c.length-1; while (lo < hi) { const m = (lo+hi) >> 1; if (c[m] > r) hi = m; else lo = m+1; } return lo; }; };

  /* ---------- run: picks the cheapest exact method for the circuit ---------- */
  async function run(circ, { shots = 1024, device = null, seed = 1, params = {}, progress, alive = () => true } = {}) {
    const c = circ.bind(params), n = c.n, rand = rng(seed), D = device, ns = noisy(D), ro = D ? D.ro : 0, dyn = dynamic(c), hasM = c.ops.some(o => o.g === 'measure'), t0 = performance.now();
    const width = hasM ? c.m : n, counts = {}, flip = (b, q) => { const f = D && D.per ? D.roq[q] : ro; return f && rand() < f ? 1-b : b; }, tick = async i => { if (performance.now() - tick.t > 24) { progress && progress(i/shots); await new Promise(r => setTimeout(r)); tick.t = performance.now(); } return alive(); }; tick.t = t0;
    const map = c.ops.filter(o => o.g === 'measure'), put = a => { const k = a.join(''); counts[k] = (counts[k] || 0) + 1; }; let method, exact = null;
    if (!dyn && (!ns || n <= 6)) {
      let p; if (ns) { const r = density(c, D); p = Float64Array.from({ length: r.d }, (_, i) => r.r[i*r.d+i]); method = 'Density matrix (exact noise)'; } else { p = probs(statevector(c)); method = 'Statevector (exact)'; }
      exact = p; const draw = sampler(p, rand); for (let i = 0; i < shots; i++) { const k = draw(), a = new Array(width).fill(0); if (hasM) map.forEach(o => a[o.c] = flip((k >> (n-1-o.q[0])) & 1, o.q[0])); else for (let q = 0; q < n; q++) a[q] = flip((k >> (n-1-q)) & 1, q); put(a); if (!(i & 1023) && !(await tick(i))) return null; }
    } else {
      method = ns ? 'Quantum trajectories (one per shot)' : 'Shot-by-shot (mid-circuit measurement)'; const r1 = ns ? relax(D, D.t1) : null, r2 = ns ? relax(D, D.t2) : null;
      for (let i = 0; i < shots; i++) { const s = zero(n), a = new Array(width).fill(0);
        for (const o of c.ops) { if (o.cond && a[o.cond.c] !== o.cond.v) continue; if (o.g === 'measure') a[o.c] = flip(collapse(s, o.q[0], rand), o.q[0]); else if (o.g === 'reset') { if (collapse(s, o.q[0], rand)) ap1(s.re, s.im, n-1-o.q[0], 0, PM[1]); } else if (isGate(o)) { applyGate(s.re, s.im, n, 0, o); if (ns) { const m = o.q.length > 1; for (const q of o.q) kick(s, q, lam(D, o, q), m ? r2 : r1, rand); } } }
        if (!hasM) { const k = sampler(probs(s), rand)(); for (let q = 0; q < n; q++) a[q] = flip((k >> (n-1-q)) & 1, q); } put(a); if (!(await tick(i))) return null; }
    }
    return { counts, shots, method, exact, width, ms: performance.now() - t0, seed };
  }

  /* ---------- analysis ---------- */
  function reduced(s, keep) { // from a pure state
    const n = s.n, k = keep.length, D = 1 << k, m = M(D, new Array(D*D).fill(0)), kb = keep.map(q => n-1-q), rest = []; for (let b = n-1; b >= 0; b--) if (!kb.includes(b)) rest.push(b);
    const idx = new Array(D).fill(0).map((_, v) => kb.reduce((a, b, j) => a | (((v >> (k-1-j)) & 1) << b), 0));
    for (let r = 0; r < 2**rest.length; r++) { let o = 0; rest.forEach((b, j) => o |= ((r >> j) & 1) << b); for (let i = 0; i < D; i++) { const a = s.re[o|idx[i]], b = s.im[o|idx[i]]; if (!a && !b) continue; for (let j = 0; j < D; j++) { const c = s.re[o|idx[j]], d = s.im[o|idx[j]]; m.r[i*D+j] += a*c + b*d; m.i[i*D+j] += b*c - a*d; } } } return m;
  }
  function reducedDM(rho, n, keep) { const k = keep.length, D = 1 << k, m = M(D, new Array(D*D).fill(0)); let km = 0; keep.forEach(q => km |= 1 << (n-1-q)); const sub = i => keep.reduce((a, q) => a*2 + ((i >> (n-1-q)) & 1), 0); for (let i = 0; i < rho.d; i++) for (let j = 0; j < rho.d; j++) { if ((i & ~km) !== (j & ~km)) continue; m.r[sub(i)*D+sub(j)] += rho.r[i*rho.d+j]; m.i[sub(i)*D+sub(j)] += rho.i[i*rho.d+j]; } return m; }
  const entropy = m => eigh(m).w.reduce((s, v) => v > 1e-12 ? s - v*Math.log2(v) : s, 0) || 0;
  const blochOf = m => ({ x: 2*m.r[1], y: -2*m.i[1], z: m.r[0] - m.r[3] });
  function concurrence(m) { // Wootters, via eigenvalues of sqrt(rho) rho~ sqrt(rho)
    const E = eigh(m), sq = fromEig(E.w.map(v => Math.sqrt(Math.max(0, v))), E.V), yy = mat.kron(base.y(), base.y()), t = mat.mul(mat.mul(yy, conjM(m)), yy), l = eigh(mat.mul(mat.mul(sq, t), sq)).w.map(v => Math.sqrt(Math.max(0, v))).sort((a, b) => b-a); return Math.max(0, l[0]-l[1]-l[2]-l[3]); }
  const fidelityPure = (a, b) => { let r = 0, i = 0; for (let k = 0; k < a.re.length; k++) { r += a.re[k]*b.re[k] + a.im[k]*b.im[k]; i += a.re[k]*b.im[k] - a.im[k]*b.re[k]; } return r*r + i*i; };
  const fidelityDM = (rho, s) => { let f = 0; const d = rho.d; for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) f += rho.r[i*d+j]*(s.re[i]*s.re[j] + s.im[i]*s.im[j]) - rho.i[i*d+j]*(s.re[i]*s.im[j] - s.im[i]*s.re[j]); return f; };

  /* ---------- Pauli sums: "0.5 ZZ - 1.2 XI" or "0.5 Z0 Z1 + X2" ---------- */
  function pauli(src, n) {
    const out = [], s = src.replace(/−/g, '-').replace(/\n/g, ' ').trim(); if (!s) throw new Error('Enter an observable such as "ZZ" or "0.5 Z0 Z1 + X2".');
    const parts = s.match(/[+-]?[^+-]*(?:\d[eE][+-]\d+[^+-]*)?/g).map(x => x.trim()).filter(x => x && !/^[+-]$/.test(x));
    for (const t of parts) { const m = t.match(/^([+-]?)\s*(\d*\.?\d+(?:[eE][+-]?\d+)?)?\s*\*?\s*(.*)$/); const c = (m[1] === '-' ? -1 : 1)*(m[2] ? parseFloat(m[2]) : 1), b = m[3].replace(/[\s*⊗]/g, ''); let P = new Array(n).fill('I');
      if (/^([IXYZ]\d+)+$/.test(b)) for (const [, a, q] of b.matchAll(/([IXYZ])(\d+)/g)) { if (+q >= n) throw new Error(`${a}${q}: only qubits 0 to ${n-1} exist.`); P[+q] = a; } else if (b === '') { /* identity */ } else if (/^[IXYZ]+$/.test(b)) { if (b.length !== n) throw new Error(`"${b}" has ${b.length} letters but there are ${n} qubits. Use ${n} letters, or an indexed form like Z0 Z1.`); P = [...b]; } else throw new Error(`Can't read "${t}". Use I, X, Y, Z.`);
      let x = 0, z = 0, y = 0; P.forEach((l, q) => { const v = 1 << (n-1-q); if (l === 'X' || l === 'Y') x |= v; if (l === 'Z' || l === 'Y') z |= v; if (l === 'Y') y++; }); out.push({ c, s: P.join(''), x, z, y: y % 4 }); }
    return out;
  }
  const par = v => { v ^= v >> 16; v ^= v >> 8; v ^= v >> 4; v ^= v >> 2; v ^= v >> 1; return v & 1; };
  function applyH(H, s, or, oi) { or.fill(0); oi.fill(0); for (const t of H) { const [pr, pi] = [[1,0],[0,1],[-1,0],[0,-1]][t.y]; for (let i = 0; i < s.re.length; i++) { const sg = par(i & t.z) ? -t.c : t.c, a = sg*(pr*s.re[i] - pi*s.im[i]), b = sg*(pr*s.im[i] + pi*s.re[i]), j = i ^ t.x; or[j] += a; oi[j] += b; } } }
  function expect(H, s) { const r = new Float64Array(s.re.length), i = new Float64Array(s.re.length); applyH(H, s, r, i); let e = 0; for (let k = 0; k < r.length; k++) e += s.re[k]*r[k] + s.im[k]*i[k]; return e; }
  const sdev = (H, s) => { const r = new Float64Array(s.re.length), i = new Float64Array(s.re.length); applyH(H, s, r, i); let e = 0, q = 0; for (let k = 0; k < r.length; k++) { e += s.re[k]*r[k] + s.im[k]*i[k]; q += r[k]*r[k] + i[k]*i[k]; } return Math.sqrt(Math.max(0, q - e*e)); };
  const hmat = (H, n) => { const d = 1 << n, m = M(d, new Array(d*d).fill(0)); for (let j = 0; j < d; j++) { const s = { re: new Float64Array(d), im: new Float64Array(d) }, r = new Float64Array(d), i = new Float64Array(d); s.re[j] = 1; applyH(H, s, r, i); for (let k = 0; k < d; k++) { m.r[k*d+j] = r[k]; m.i[k*d+j] = i[k]; } } return m; };
  const expectDM = (H, rho, n) => { let e = 0; for (const t of H) { const [pr, pi] = [[1,0],[0,1],[-1,0],[0,-1]][t.y]; for (let i = 0; i < rho.d; i++) { const j = i ^ t.x, sg = par(i & t.z) ? -t.c : t.c; e += sg*(pr*rho.r[i*rho.d+j] - pi*rho.i[i*rho.d+j]); } } return e; };
  /* Lanczos with full re-orthogonalisation: lowest eigenvalues without building the matrix */
  function ground(H, n, k = 1) {
    const d = 1 << n; if (n <= 5) { const E = eigh(hmat(H, n)), s = { n, re: new Float64Array(d), im: new Float64Array(d) }; for (let i = 0; i < d; i++) { s.re[i] = E.V.r[i*d]; s.im[i] = E.V.i[i*d]; } return { E: E.w.slice(0, k), state: s }; }
    const rand = rng(7), Vs = [], a = [], b = [], steps = Math.min(d, 90); let v = { re: Float64Array.from({ length: d }, () => rand.normal()), im: Float64Array.from({ length: d }, () => rand.normal()) }; const nrm = s => Math.sqrt(s.re.reduce((t, x, i) => t + x*x + s.im[i]**2, 0)), sc = (s, f) => { for (let i = 0; i < d; i++) { s.re[i] *= f; s.im[i] *= f; } }; sc(v, 1/nrm(v));
    for (let j = 0; j < steps; j++) { Vs.push(v); const w = { re: new Float64Array(d), im: new Float64Array(d) }; applyH(H, v, w.re, w.im); let al = 0; for (let i = 0; i < d; i++) al += v.re[i]*w.re[i] + v.im[i]*w.im[i]; a.push(al); for (let rep = 0; rep < 2; rep++) for (const u of Vs) { let x = 0, y = 0; for (let i = 0; i < d; i++) { x += u.re[i]*w.re[i] + u.im[i]*w.im[i]; y += u.re[i]*w.im[i] - u.im[i]*w.re[i]; } for (let i = 0; i < d; i++) { w.re[i] -= x*u.re[i] - y*u.im[i]; w.im[i] -= x*u.im[i] + y*u.re[i]; } } const be = nrm(w); if (be < 1e-10) break; b.push(be); sc(w, 1/be); v = w; }
    const m = a.length, T = M(m, new Array(m*m).fill(0)); for (let i = 0; i < m; i++) { T.r[i*m+i] = a[i]; if (i+1 < m) T.r[i*m+i+1] = T.r[(i+1)*m+i] = b[i]; } const E = eigh(T), s = { n, re: new Float64Array(d), im: new Float64Array(d) }; for (let j = 0; j < m; j++) { const cr = E.V.r[j*m], ci = E.V.i[j*m]; for (let i = 0; i < d; i++) { s.re[i] += cr*Vs[j].re[i] - ci*Vs[j].im[i]; s.im[i] += cr*Vs[j].im[i] + ci*Vs[j].re[i]; } } return { E: E.w.slice(0, k), state: s };
  }
  /* exp(-iHt)|psi> by a converged Taylor series on short steps */
  function evolve(H, s, t) { const nH = H.reduce((a, h) => a + Math.abs(h.c), 0), st = Math.max(1, Math.ceil(Math.abs(t)*nH/1.5)), dt = t/st, d = s.re.length; let o = { n: s.n, re: s.re.slice(), im: s.im.slice() }; const r = new Float64Array(d), i = new Float64Array(d); for (let k = 0; k < st; k++) { let v = { re: o.re.slice(), im: o.im.slice() }; for (let m = 1; m < 40; m++) { applyH(H, v, r, i); let mx = 0; for (let j = 0; j < d; j++) { v.re[j] = i[j]*dt/m; v.im[j] = -r[j]*dt/m; o.re[j] += v.re[j]; o.im[j] += v.im[j]; mx = Math.max(mx, Math.abs(v.re[j]), Math.abs(v.im[j])); } if (mx < 1e-16) break; } } return o; }

  /* ---------- OpenQASM 3 parser: gate definitions, for loops, if, ctrl/inv modifiers, inputs ---------- */
  function parse(src, lim = MAXQ) {
    const T = []; let line = 1; const re = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+|"[^"]*"|\d*\.?\d+(?:[eE][+-]?\d+)?|[A-Za-zπθφλβγ_][\wπθφλβγ]*|->|==|\*\*|\S/g; let hint = {};
    for (const m of src.matchAll(re)) { const t = m[0]; const h = t.match(/^\/\/\s*=\s*(.+)$/); if (h && T.length > 1) hint[T[T.length-2].t] = h[1]; if (!/^(\s|\/\/|\/\*)/.test(t)) T.push({ t, l: line }); line += (t.match(/\n/g) || []).length; }
    let i = 0; const fail = (m, l) => { throw new Error(`Line ${l || (T[Math.min(i, T.length-1)] || { l: 1 }).l}: ${m}`); }, pk = () => T[i] && T[i].t, nx = () => T[i] ? T[i++].t : fail('unexpected end of file'), want = t => pk() === t ? i++ : fail(`expected "${t}"${pk() ? ` before "${pk()}"` : ''}`);
    const qr = {}, cr = {}, defs = {}, inputs = {}; let n = 0, m = 0; const ops = [];
    const expr = stops => { const a = []; let d = 0; while (T[i]) { const t = pk(); if (!d && stops.includes(t)) break; if (t === ';' || t === '{') break; if ('(['.includes(t)) d++; if (')]'.includes(t)) d--; a.push(nx()); } if (!a.length) fail('expected a value'); return a.join(' '); };
    const val = (s, env) => { const x = s.split(' ').map(t => Object.hasOwn(env, t) ? (typeof env[t] === 'number' ? (env[t] < 0 ? `(${env[t]})` : env[t]) : `(${env[t]})`) : t).join(' '), un = names(x).filter(k => !Object.hasOwn(inputs, k)); if (un.length) fail(`unknown name "${un[0]}"`); if (names(x).length) return x.replace(/\s+/g, ''); try { return evalExpr(x); } catch (er) { fail(er.message); } };
    const int = (s, env) => { const v = val(s, env); if (!Number.isInteger(v)) fail(`"${s}" is not a whole number`); return v; };
    const ref = (reg, env, qm) => { const nme = nx(); if (qm && Object.hasOwn(qm, nme)) return [qm[nme]]; if (!Object.hasOwn(reg, nme)) fail(`"${nme}" is not declared`); const r = reg[nme]; if (pk() === '[') { i++; const a = expr([']', ':']); if (pk() === ':') { i++; const b = expr([']']); want(']'); const x = int(a, env), y = int(b, env); if (x < 0 || y >= r.n || y < x) fail(`${nme}[${x}:${y}] is out of range`); return Array.from({ length: y-x+1 }, (_, k) => r.o + x + k); } want(']'); let k = int(a, env); if (k < 0) k += r.n; if (k < 0 || k >= r.n) fail(`${nme}[${k}] does not exist, ${nme} has ${r.n}`); return [r.o + k]; } return Array.from({ length: r.n }, (_, k) => r.o + k); };
    const skip = () => { want('{'); let d = 1; while (d) { const t = nx(); if (t === '{') d++; if (t === '}') d--; } };
    const block = (env, qm, out, cond) => { if (pk() === '{') { i++; while (pk() !== '}') { if (!T[i]) fail('missing "}"'); stmt(env, qm, out, cond); } i++; } else stmt(env, qm, out, cond); };
    const push = (out, o, cond) => { if (cond) o.cond = cond; out.push(o); if (out.length > 4000) fail('more than 4000 operations'); };
    const call = (env, qm, out, cond) => {
      let k = 0, inv = false, l = T[i].l; while (['ctrl', 'negctrl', 'inv', 'pow'].includes(pk())) { const w = nx(); if (w === 'ctrl') { let c = 1; if (pk() === '(') { i++; c = int(expr([')']), env); want(')'); } k += c; } else if (w === 'inv') inv = !inv; else fail(`"${w} @" is not supported. Use ctrl @ or inv @`, l); want('@'); }
      let g = nx(); const p = []; if (pk() === '(') { i++; while (pk() !== ')') { p.push(val(expr([',', ')']), env)); if (pk() === ',') i++; } i++; } const qs = [ref(qr, env, qm)]; while (pk() === ',') { i++; qs.push(ref(qr, env, qm)); } want(';');
      const user = Object.hasOwn(defs, g); if (!user) g = Object.hasOwn(ALIAS, g) ? ALIAS[g] : g; if (!user && !Object.hasOwn(G, g)) fail(`unknown gate "${g}"`, l); const w = Math.max(...qs.map(a => a.length)); qs.forEach(a => { if (a.length !== 1 && a.length !== w) fail('registers have different sizes', l); });
      for (let r = 0; r < w; r++) { const q = qs.map(a => a.length === 1 ? a[0] : a[r]); let sub = []; if (user) { const d = defs[g], tq = q.slice(k); if (tq.length !== d.q.length || p.length !== d.p.length) fail(`${g} takes ${d.p.length} parameters and ${d.q.length} qubits`, l); const sv = i, e2 = {}, m2 = {}; d.p.forEach((x, j) => e2[x] = p[j]); d.q.forEach((x, j) => m2[x] = tq[j]); if ((call.d = (call.d || 0) + 1) > 40) fail(`${g} is defined in terms of itself`, l); i = d.at; block(e2, m2, sub); i = sv; call.d--; if (k) sub.forEach(o => { if (!isGate(o)) fail('only gates can be controlled', l); o.k = (o.k || 0) + k; o.q = [...q.slice(0, k), ...o.q]; }); } else sub = [{ g, q, p: [...p], ...(k ? { k } : {}) }];
        if (inv) { try { sub = sub.reverse().map(invOp); } catch (er) { fail(er.message, l); } } const c = new Circuit(n); sub.forEach(o => { if (isGate(o)) { if (o.k === 1 && ['x','y','z','h','p','rx','ry','rz','swap'].includes(o.g)) { o.g = 'c' + o.g; delete o.k; } else if (o.k === 2 && 'xz'.includes(o.g)) { o.g = 'cc' + o.g; delete o.k; } } try { c.check(o); } catch (er) { fail(er.message, l); } push(out, o, cond); }); }
    };
    const stmt = (env, qm, out, cond) => {
      const t = pk(), l = T[i].l; if (t === ';') { i++; return; }
      if (t === 'OPENQASM' || t === 'include') { while (nx() !== ';'); return; }
      if (['qubit', 'bit', 'qreg', 'creg'].includes(t)) { i++; const isQ = t[0] === 'q'; let sz = 1, nme; if (pk() === '[') { i++; sz = int(expr([']']), env); want(']'); } nme = nx(); if (pk() === '[') { i++; sz = int(expr([']']), env); want(']'); } if (Object.hasOwn(qr, nme) || Object.hasOwn(cr, nme)) fail(`"${nme}" is declared twice`, l); if (isQ) { if (sz < 1 || n + sz > lim) fail(`the simulator holds 1 to ${lim} qubits`, l); qr[nme] = { o: n, n: sz }; n += sz; } else { if (sz < 1 || m + sz > Math.max(64, lim)) fail(`use 1 to ${Math.max(64, lim)} classical bits`, l); cr[nme] = { o: m, n: sz }; m += sz; if (pk() === '=') { i++; want('measure'); const q = ref(qr, env, qm); if (q.length !== sz) fail('sizes do not match', l); q.forEach((a, j) => push(out, { g: 'measure', q: [a], p: [], c: cr[nme].o + j }, cond)); } } want(';'); return; }
      if (t === 'input') { i++; nx(); if (pk() === '[') { while (nx() !== ']'); } const nme = nx(); want(';'); let v = .5; if (hint[nme]) try { v = evalExpr(hint[nme]); } catch {} inputs[nme] = v; return; }
      if (t === 'const' || t === 'let') { i++; if (/^(int|uint|float|angle)$/.test(pk())) { nx(); if (pk() === '[') while (nx() !== ']'); } const nme = nx(); want('='); env[nme] = val(expr([';']), env); want(';'); return; }
      if (t === 'gate') { i++; const nme = nx(), p = [], q = []; if (pk() === '(') { i++; while (pk() !== ')') { p.push(nx()); if (pk() === ',') i++; } i++; } while (pk() !== '{') { q.push(nx()); if (pk() === ',') i++; } defs[nme] = { p, q, at: i }; skip(); return; }
      if (t === 'for') { i++; if (/^(int|uint)$/.test(pk())) { nx(); if (pk() === '[') while (nx() !== ']'); } const v = nx(); want('in'); const vals = []; if (pk() === '{') { i++; while (pk() !== '}') { vals.push(int(expr([',', '}']), env)); if (pk() === ',') i++; } i++; } else { want('['); const a = [expr([':', ']'])]; while (pk() === ':') { i++; a.push(expr([':', ']'])); } want(']'); const z = a.map(x => int(x, env)), st = z.length === 3 ? z[1] : 1, end = z[z.length-1]; if (!st) fail('step cannot be 0', l); for (let k = z[0]; st > 0 ? k <= end : k >= end; k += st) { vals.push(k); if (vals.length > 2000) fail('loop is too long', l); } } const at = i; for (const x of vals) { i = at; block({ ...env, [v]: x }, qm, out, cond); } if (!vals.length) skip(); return; }
      if (t === 'if') { if (cond) fail('nested if is not supported', l); i++; want('('); let v = 1; if (pk() === '!') { i++; v = 0; } const c = ref(cr, env); if (c.length !== 1) fail('test one bit, such as if (c[0])', l); if (pk() === '==') { i++; const w = nx(); v = w === 'true' ? 1 : w === 'false' ? 0 : +w; if (v !== 0 && v !== 1) fail('compare a bit with 0 or 1', l); } want(')'); block({ ...env }, qm, out, { c: c[0], v }); if (pk() === 'else') { i++; block({ ...env }, qm, out, { c: c[0], v: 1-v }); } return; }
      if (t === 'barrier') { i++; while (nx() !== ';'); push(out, { g: 'barrier', q: Array.from({ length: n }, (_, k) => k), p: [] }); return; }
      if (t === 'reset') { i++; ref(qr, env, qm).forEach(q => push(out, { g: 'reset', q: [q], p: [] }, cond)); want(';'); return; }
      const ms = (c, q) => { if (c.length !== q.length) fail('measure sizes do not match', l); q.forEach((a, j) => push(out, { g: 'measure', q: [a], p: [], c: c[j] }, cond)); };
      if (t === 'measure') { i++; const q = ref(qr, env, qm); if (pk() === '->') { i++; ms(ref(cr, env), q); } else fail('store the result, for example c[0] = measure q[0];', l); want(';'); return; }
      if (Object.hasOwn(cr, t)) { const c = ref(cr, env); want('='); want('measure'); ms(c, ref(qr, env, qm)); want(';'); return; }
      if (!/^[A-Za-z_]/.test(t)) fail(`unexpected "${t}"`, l); call(env, qm, out, cond);
    };
    const env = {}; while (i < T.length) stmt(env, null, ops); if (!n) throw new Error('Line 1: declare qubits first, for example "qubit[3] q;"'); const c = new Circuit(n, m); c.ops = ops; c.inputs = inputs; return c;
  }

  /* ---------- compiler: basis {rz, sx, x, cx}, routing, peephole optimisation ---------- */
  const TOP = { full: n => { const e = []; for (let i = 0; i < n; i++) for (let j = i+1; j < n; j++) e.push([i, j]); return e; }, line: n => Array.from({ length: n-1 }, (_, i) => [i, i+1]), ring: n => n > 2 ? Array.from({ length: n }, (_, i) => [i, (i+1) % n]) : [[0, 1]], grid: n => { const w = Math.ceil(Math.sqrt(n)), e = []; for (let i = 0; i < n; i++) { if ((i+1) % w && i+1 < n) e.push([i, i+1]); if (i+w < n) e.push([i, i+w]); } return e; } };
  function zyz(m) { // U = e^{ia} Rz(b) Ry(g) Rz(d)
    const dr = m.r[0]*m.r[3] - m.i[0]*m.i[3] - m.r[1]*m.r[2] + m.i[1]*m.i[2], di = m.r[0]*m.i[3] + m.i[0]*m.r[3] - m.r[1]*m.i[2] - m.i[1]*m.r[2], a = Math.atan2(di, dr)/2, g = 2*Math.atan2(Math.hypot(m.r[2], m.i[2]), Math.hypot(m.r[0], m.i[0]));
    const A = Math.hypot(m.r[3], m.i[3]) > 1e-9 ? 2*(Math.atan2(m.i[3], m.r[3]) - a) : 0, B = Math.hypot(m.r[2], m.i[2]) > 1e-9 ? 2*(Math.atan2(m.i[2], m.r[2]) - a) : 0; return Math.abs(Math.cos(g/2)) < 1e-9 ? { a, b: B, g, d: 0 } : Math.abs(Math.sin(g/2)) < 1e-9 ? { a, b: A, g, d: 0 } : { a, b: (A+B)/2, g, d: (A-B)/2 }; }
  function sqrtU(m) { const z = zyz(m), T0 = [m.r[0]+m.r[3], m.i[0]+m.i[3]], dr = Math.cos(2*z.a), di = Math.sin(2*z.a); let s = [Math.cos(z.a), Math.sin(z.a)]; // principal root through Cayley-Hamilton: sqrt(U) = (U + s I)/sqrt(tr U + 2s), s^2 = det U
    let t = [T0[0]+2*s[0], T0[1]+2*s[1]]; if (Math.hypot(...t) < 1e-6) { s = [-s[0], -s[1]]; t = [T0[0]+2*s[0], T0[1]+2*s[1]]; } const r = Math.sqrt(Math.hypot(...t)), f = Math.atan2(t[1], t[0])/2, x = M(2, m.r, m.i); x.r[0] += s[0]; x.i[0] += s[1]; x.r[3] += s[0]; x.i[3] += s[1]; return mat.scale(x, Math.cos(f)/r, -Math.sin(f)/r); }
  const near0 = v => Math.abs(Math.atan2(Math.sin(v), Math.cos(v))) < 1e-10;
  function emit1(out, m, q) { const z = zyz(m), rz = t => { if (!near0(t)) out.push({ g: 'rz', q: [q], p: [Math.atan2(Math.sin(t), Math.cos(t))] }); }, sx = () => out.push({ g: 'sx', q: [q], p: [] }); if (Math.abs(Math.sin(z.g/2)) < 1e-10) return rz(z.b + z.d); if (Math.abs(z.g - PI/2) < 1e-10) { rz(z.d - PI/2); sx(); rz(z.b + PI/2); return; } if (Math.abs(z.g - PI) < 1e-10) { rz(z.d - z.b + PI); out.push({ g: 'x', q: [q], p: [] }); return; } rz(z.d); sx(); rz(z.g + PI); sx(); rz(z.b + PI); }
  function lower(o, out) { // to 1-qubit matrices and cx
    const g = G[o.g], nc = (o.k || 0) + g.c, cs = o.q.slice(0, nc), ts = o.q.slice(nc), cx = (a, b) => out.push({ g: 'cx', q: [a, b], p: [] }), u = (m, q) => out.push({ m, q: [q] }), R1 = (k, t, q) => u(base[k](t), q);
    const ctl = (C, m, t) => { if (!C.length) return u(m, t); if (C.length === 1) { const z = zyz(m); R1('rz', (z.d - z.b)/2, t); cx(C[0], t); R1('rz', -(z.d + z.b)/2, t); R1('ry', -z.g/2, t); cx(C[0], t); R1('ry', z.g/2, t); R1('rz', z.b, t); if (!near0(z.a)) R1('p', z.a, C[0]); return; } const V = sqrtU(m), l = C[C.length-1], r = C.slice(0, -1); ctl([l], V, t); mcx(r, l); ctl([l], mat.dag(V), t); mcx(r, l); ctl(r, V, t); };
    const mcx = (C, t) => { if (C.length === 1) return cx(C[0], t); if (C.length === 2) { const [a, b] = C, T1 = q => u(base.t(), q), Td = q => u(base.tdg(), q), h = () => u(base.h(), t); h(); cx(b, t); Td(t); cx(a, t); T1(t); cx(b, t); Td(t); cx(a, t); T1(b); T1(t); h(); cx(a, b); T1(a); Td(b); cx(a, b); return; } ctl(C, base.x(), t); };
    const rec = (C, name, t, p) => { if (name === 'swap') { const [a, b] = t; cx(b, a); mcx([...C, a], b); cx(b, a); return; } const [a, b] = t, H = q => u(base.h(), q); if (name === 'iswap') { rec(C, 'rxx', t, [-PI/2]); rec(C, 'ryy', t, [-PI/2]); return; } if (name === 'rxx') { H(a); H(b); } if (name === 'ryy') { R1('rx', PI/2, a); R1('rx', PI/2, b); } cx(a, b); ctl(C, base.rz(p[0]), b); cx(a, b); if (name === 'rxx') { H(a); H(b); } if (name === 'ryy') { R1('rx', -PI/2, a); R1('rx', -PI/2, b); } };
    if (g.t === 2) rec(cs, g.base || o.g, ts, o.p); else if ((g.base || o.g) === 'x' && nc) mcx(cs, ts[0]); else ctl(cs, g.m(...o.p), ts[0]);
  }
  function optimise(ops, n) { // merge 1-qubit runs, cancel neighbouring cx pairs
    for (let pass = 0; pass < 8; pass++) { const pend = new Array(n).fill(null), out = [], flush = q => { if (pend[q]) { emit1(out, pend[q], q); pend[q] = null; } }; let hit = false;
      for (const o of ops) { if (o.cond || !(o.m || isGate(o)) || o.q.length > 1) { if ((o.g === 'cx' || o.g === 'cz') && !o.cond) { const [a, b] = o.q; if (!pend[a] && !pend[b]) { let k = out.length-1; while (k >= 0 && !out[k].q.some(q => q === a || q === b)) k--; if (k >= 0 && out[k].g === o.g && !out[k].cond && out[k].q.length === 2 && (out[k].q[0] === a && out[k].q[1] === b || o.g === 'cz' && out[k].q[0] === b && out[k].q[1] === a)) { out.splice(k, 1); hit = true; continue; } } } o.q.forEach(flush); out.push(o); } else { const m = o.m || G[o.g].m(...o.p), q = o.q[0]; pend[q] = pend[q] ? mat.mul(m, pend[q]) : m; } }
      for (let q = 0; q < n; q++) flush(q); const L = ops.length; ops = out; if (!hit && pass && ops.length >= L) break; } return ops; }
  function compile(circ, topo = 'line') {
    const c = circ.bind(), n = c.n, low = []; c.ops.forEach(o => { if (!isGate(o)) return low.push(o); if (o.cond) { const t = []; const { cond, ...r } = o; lower(r, t); t.forEach(x => { if (x.m) { const y = []; emit1(y, x.m, x.q[0]); y.forEach(z => low.push({ ...z, cond })); } else low.push({ ...x, cond }); }); return; } lower(o, low); });
    const edges = TOP[topo](n), adj = Array.from({ length: n }, () => []); edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); }); const at = Array.from({ length: n }, (_, i) => i), out = []; let swaps = 0; // at[logical] = physical
    const path = (a, b) => { const pr = { [a]: a }, qu = [a]; while (qu.length) { const x = qu.shift(); if (x === b) break; for (const y of adj[x]) if (!(y in pr)) { pr[y] = x; qu.push(y); } } const p = [b]; while (p[0] !== a) p.unshift(pr[p[0]]); return p; };
    for (const o of low) { if (o.q.length === 2 && o.g === 'cx') { const p = path(at[o.q[0]], at[o.q[1]]); for (let k = 0; k < p.length-2; k++) { const [a, b] = [p[k], p[k+1]]; out.push({ g: 'cx', q: [a, b], p: [] }, { g: 'cx', q: [b, a], p: [] }, { g: 'cx', q: [a, b], p: [] }); swaps++; for (let l = 0; l < n; l++) at[l] = at[l] === a ? b : at[l] === b ? a : at[l]; } } out.push({ ...o, q: o.q.map(q => at[q]) }); }
    const r = new Circuit(n, c.m); r.ops = optimise(out, n); return { circuit: r, swaps, layout: at, edges };
  }
  function verify(a, b, layout) { if (dynamic(a.bind()) || a.n > 12) return null; const r = rng(3), d = 2**a.n, s = { re: Float64Array.from({ length: d }, () => r.normal()), im: Float64Array.from({ length: d }, () => r.normal()) }; const k = 1/Math.sqrt(s.re.reduce((t, x, i) => t + x*x + s.im[i]**2, 0)); for (let i = 0; i < d; i++) { s.re[i] *= k; s.im[i] *= k; } const x = statevector(a, s), y = statevector(b, s), z = { re: new Float64Array(d), im: new Float64Array(d) }, n = a.n; for (let i = 0; i < d; i++) { let j = 0; for (let q = 0; q < n; q++) if ((i >> (n-1-q)) & 1) j |= 1 << (n-1-layout[q]); z.re[i] = y.re[j]; z.im[i] = y.im[j]; } return fidelityPure(x, z); }

  /* ---------- compile for a real chip: native cz/rz/sx/x, error-aware placement and routing ----------
     chip = { n, edges: [[a, b, error]], ro: [], e1: [] } ; result uses physical qubit numbers */
  function compileFor(circ, chip) {
    const c = circ.bind(), n = c.n, P = chip.n, low = []; if (n > P) throw new Error(`This circuit needs ${n} qubits and the chip has ${P}.`);
    if (!c.ops.some(o => o.g === 'measure')) c.measureAll();
    c.ops.forEach(o => { if (!isGate(o)) return low.push(o); const { cond, ...r } = o, t = []; lower(r, t); t.forEach(x => low.push(cond ? { ...x, cond } : x)); });
    const live = p => (chip.ro ? chip.ro[p] : 0) + (chip.e1 ? chip.e1[p]*3 : 0) < .6, adj = Array.from({ length: P }, () => []), E = {}; chip.edges.forEach(([a, b, e]) => { if (!(e < .5) || !live(a) || !live(b)) return; const w = Math.max(1e-5, e); adj[a].push([b, w]); adj[b].push([a, w]); E[a+'-'+b] = E[b+'-'+a] = w; });
    const med = Object.values(E).sort((a, b) => a-b)[Object.keys(E).length >> 1] || .003, HOP = med*3; // a hop costs about three gates
    const memo = {}, far = s => { if (memo[s]) return memo[s]; const D = new Float64Array(P).fill(Infinity), pr = new Int32Array(P).fill(-1), done = new Uint8Array(P); D[s] = 0; for (let k = 0; k < P; k++) { let u = -1; for (let i = 0; i < P; i++) if (!done[i] && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || D[u] === Infinity) break; done[u] = 1; for (const [v, w] of adj[u]) if (D[u] + w*3 < D[v]) { D[v] = D[u] + w*3; pr[v] = u; } } return memo[s] = { D, pr }; };
    const W = Array.from({ length: n }, () => ({})); low.forEach(o => { if (o.g === 'cx') { const [a, b] = o.q; W[a][b] = W[b][a] = (W[a][b] || 0) + 1; } }); const deg = q => Object.values(W[q]).reduce((s, v) => s+v, 0), used = q => low.some(o => o.g !== 'barrier' && o.q.includes(q));
    const order = [], seen = new Set(), all = Array.from({ length: n }, (_, i) => i).sort((a, b) => (Object.keys(W[a]).length === 1 ? 0 : 1) - (Object.keys(W[b]).length === 1 ? 0 : 1) || deg(b)-deg(a)); for (const s of all) { if (seen.has(s)) continue; const qu = [s]; seen.add(s); while (qu.length) { const u = qu.shift(); order.push(u); Object.keys(W[u]).map(Number).sort((a, b) => W[u][b]-W[u][a]).forEach(v => { if (!seen.has(v)) { seen.add(v); qu.push(v); } }); } }
    const node = p => (chip.ro ? chip.ro[p] : 0) + (chip.e1 ? chip.e1[p]*3 : 0), good = p => adj[p].length > 0;
    const place = start => { const at = new Int32Array(n).fill(-1), taken = new Uint8Array(P); let ok = true; order.forEach((q, k) => { const mates = Object.keys(W[q]).map(Number).filter(m => at[m] >= 0); let b = -1, bc = Infinity; if (!k) b = start; else for (let p = 0; p < P; p++) { if (taken[p] || !good(p)) continue; let cst = node(p); if (mates.length) for (const m of mates) { const d = far(at[m]).D[p]; cst += W[q][m]*(E[at[m]+'-'+p] ? E[at[m]+'-'+p] : d + HOP); } else cst += far(at[order[0]]).D[p]*.02; const free = adj[p].reduce((s, [v]) => s + (taken[v] ? 0 : 1), 0), want = Object.keys(W[q]).length - mates.length; if (free < want) cst += (want-free)*HOP; if (cst < bc) { bc = cst; b = p; } } if (b < 0) { ok = false; return; } at[q] = b; taken[b] = 1; }); return ok ? at : null; };
    const two = (out, a, b) => { const h = q => out.push({ m: base.h(), q: [q], p: [] }); h(b); out.push({ g: 'cz', q: [a, b], p: [] }); h(b); };
    const route = at0 => { const at = [...at0], out = []; let swaps = 0; for (const o of low) { if (o.g === 'cx') { let [x, y] = o.q; if (!E[at[x]+'-'+at[y]]) { const { D, pr } = far(at[x]); if (D[at[y]] === Infinity) return null; const p = [at[y]]; while (p[0] !== at[x]) p.unshift(pr[p[0]]); let i = 0, j = p.length-1; const sw = (a, b) => { two(out, a, b); two(out, b, a); two(out, a, b); swaps++; for (let l = 0; l < n; l++) at[l] = at[l] === a ? b : at[l] === b ? a : at[l]; }; while (j-i > 1) { sw(p[i], p[i+1]); i++; if (j-i > 1) { sw(p[j], p[j-1]); j--; } } } if (o.cond) { const t = []; two(t, at[x], at[y]); t.forEach(z => out.push({ ...z, cond: o.cond })); } else two(out, at[x], at[y]); } else out.push({ ...o, q: o.q.map(q => at[q]) }); } return { out, swaps, at }; };
    const flat = ops => ops.flatMap(o => { if (o.m && o.cond) { const y = []; emit1(y, o.m, o.q[0]); return y.map(z => ({ ...z, cond: o.cond })); } return [o]; });
    const score = ops => { let s = 0; for (const o of ops) { if (o.g === 'cz') s += Math.log(1 - Math.min(.99, E[o.q[0]+'-'+o.q[1]])); else if (o.g === 'measure') s += Math.log(1 - Math.min(.99, chip.ro ? chip.ro[o.q[0]] : 0)); else if (isGate(o) && o.g !== 'rz') s += Math.log(1 - Math.min(.99, chip.e1 ? chip.e1[o.q[0]] : 0)); } return s; };
    // A chain of neighbours (GHZ, spin chain) fits without swaps if the chip has a long enough simple path
    const chain = n > 2 && order.length === n && W.every(w => Object.keys(w).length <= 2 && Object.keys(w).length > 0) && W.filter(w => Object.keys(w).length === 1).length === 2 && W.reduce((t, w) => t + Object.keys(w).length, 0) === 2*(n-1);
    const snake = start => { const path = [start], on = new Uint8Array(P); on[start] = 1; let steps = 0; const opts = u => adj[u].filter(([v]) => !on[v]).map(([v, w]) => [v, adj[v].filter(([x]) => !on[x]).length, w + node(v)]).sort((a, b) => a[1]-b[1] || a[2]-b[2]).map(x => x[0]); const st = [opts(start)]; while (path.length < n) { if (++steps > 20000) return null; const top = st[st.length-1]; if (!top.length) { st.pop(); on[path.pop()] = 0; if (!st.length) return null; continue; } const v = top.shift(); path.push(v); on[v] = 1; st.push(opts(v)); } const at = new Int32Array(n); order.forEach((q, i) => at[q] = path[i]); return at; };
    const starts = Array.from({ length: P }, (_, p) => p).filter(good).sort((a, b) => node(a)-node(b)), cand = []; for (const s of (n > 40 ? starts.slice(0, 24) : starts)) { for (const at of [place(s), ...(chain ? [snake(s)] : [])]) { if (!at) continue; const r = route(at); if (!r) continue; let est = 0; r.out.forEach(o => { if (o.g === 'cz') est += E[o.q[0]+'-'+o.q[1]]; else if (o.g === 'measure') est += chip.ro ? chip.ro[o.q[0]] : 0; }); cand.push({ est, r, at }); } } if (!cand.length) throw new Error('No working group of connected qubits is large enough on this chip.');
    let best = null; cand.sort((a, b) => a.est-b.est).slice(0, 5).forEach(({ r, at }) => { const ops = optimise(flat(r.out), P), sc = score(ops); if (!best || sc > best.sc) best = { sc, ops, r, at }; });
    const out = new Circuit(P, c.m); out.ops = best.ops; const f = new Int32Array(P); let depth = 0, cz = 0, g1 = 0; best.ops.forEach(o => { const m = Math.max(...o.q.map(q => f[q])) + (o.g === 'rz' || o.g === 'barrier' ? 0 : 1); o.q.forEach(q => f[q] = m); depth = Math.max(depth, m); if (o.g === 'cz') cz++; else if (isGate(o) && o.g !== 'rz') g1++; });
    return { circuit: out, initial: [...best.at], final: best.r.at, swaps: best.r.swaps, cz, g1, depth, success: Math.exp(best.sc), qubits: [...new Set(best.ops.filter(o => o.g !== 'barrier').flatMap(o => o.q))].sort((a, b) => a-b) };
  }
  // OpenQASM 3 with hardware qubits ($12), the form IBM's processors accept
  function hardwareQasm(c) { const used = new Set(c.ops.filter(o => o.g !== 'barrier').flatMap(o => o.q)), L = ['OPENQASM 3.0;', 'include "stdgates.inc";', `bit[${c.m}] c;`]; c.ops.forEach(o => { const q = o.q.map(i => '$'+i); let s = o.g === 'measure' ? `c[${o.c}] = measure ${q[0]};` : o.g === 'barrier' ? `barrier ${o.q.filter(i => used.has(i)).map(i => '$'+i).join(', ')};` : o.g === 'reset' ? `reset ${q[0]};` : `${o.g}${o.p.length ? `(${o.p.map(angle).join(', ')})` : ''} ${q.join(', ')};`; if (s === 'barrier ;') return; if (o.cond) s = `if (${o.cond.v ? '' : '!'}c[${o.cond.c}]) { ${s} }`; L.push(s); }); return L.join('\n') + '\n'; }
  // Rename the few physical qubits in use to 0..k-1 so a 156-qubit chip program can be simulated
  function shrink(c, chip) { const u = [...new Set(c.ops.filter(o => o.g !== 'barrier').flatMap(o => o.q))].sort((a, b) => a-b), m = new Map(u.map((q, i) => [q, i])), r = new Circuit(u.length, c.m); if (u.length > MAXQ) throw new Error(`Simulating this chip program needs ${u.length} qubits. The simulator holds ${MAXQ}; a real processor has no such limit.`); r.ops = c.ops.map(o => ({ ...o, q: o.q.filter(q => m.has(q)).map(q => m.get(q)) })).filter(o => o.q.length); let D = null; if (chip) { D = { per: true, p1: 0, p2: 0, ro: 0, T1: 0, T2: 0, t1: 0, t2: 0, l1: u.map(q => Math.min(1, 2*chip.e1[q])), roq: u.map(q => chip.ro[q]), l2: {} }; chip.edges.forEach(([a, b, e]) => { if (m.has(a) && m.has(b)) D.l2[Math.min(m.get(a), m.get(b)) + '-' + Math.max(m.get(a), m.get(b))] = Math.min(1, e/1.2); }); } return { circuit: r, device: D, map: u }; }

  /* ---------- least-squares fits: y = A f^x + B with optional oscillation ---------- */
  function fit(f, x, y, p0, it = 200) { let p = [...p0], lam = 1e-2; const res = q => x.map((v, i) => y[i] - f(v, q)), ss = r => r.reduce((s, v) => s+v*v, 0); let r = res(p), S = ss(r); const k = p.length; let JJ;
    for (let n = 0; n < it; n++) { const J = p.map((v, j) => { const h = Math.max(1e-7, Math.abs(v)*1e-5), q = [...p]; q[j] += h; return x.map(u => (f(u, q) - f(u, p))/h); }); JJ = J.map(a => J.map(b => a.reduce((s, v, i) => s + v*b[i], 0))); const g = J.map(a => a.reduce((s, v, i) => s + v*r[i], 0)), d = solve(JJ.map((w, i) => w.map((v, j) => i === j ? v*(1+lam) + 1e-14 : v)), g), q = p.map((v, i) => v + d[i]), r2 = res(q), S2 = ss(r2); if (S2 < S) { const done = (S - S2) < 1e-13*S; p = q; r = r2; S = S2; lam /= 5; if (done) break; } else { lam *= 4; if (lam > 1e10) break; } }
    const s2 = S/Math.max(1, x.length-k), err = p.map((_, j) => Math.sqrt(Math.abs(solve(JJ, p.map((_, i) => i === j ? 1 : 0))[j])*s2)); return { p, err }; }
  function solve(A, b) { const n = b.length, m = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let k = i; for (let j = i+1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[k][i])) k = j; [m[i], m[k]] = [m[k], m[i]]; const d = m[i][i] || 1e-30; for (let j = 0; j < n; j++) if (j !== i) { const f = m[j][i]/d; for (let l = i; l <= n; l++) m[j][l] -= f*m[i][l]; } } return m.map((r, i) => r[n]/(r[i] || 1e-30)); }

  return { MAXQ, rng, M, mat, eigh, fromEig, base, two, G, Circuit, evalExpr, names, angle, isGate, applyGate, zero, statevector, density, dynamic, DEVICES, relax, noisy, run, probs, bin, sampler, reduced, reducedDM, entropy, blochOf, concurrence, fidelityPure, fidelityDM, pauli, sdev, expect, expectDM, hmat, ground, evolve, parse, TOP, compile, compileFor, hardwareQasm, shrink, verify, fit, conjM, dmRelax, dmDepol };
})();
