/* ---------- Route maths: exact brute force and a quantum-inspired annealer ---------- */
const Route = (() => {
  const CITIES = [
    ['Chennai',13.08,80.27],['Bengaluru',12.97,77.59],['Mumbai',19.08,72.88],['Delhi',28.61,77.21],['Hyderabad',17.39,78.49],['Kolkata',22.57,88.36],
    ['Pune',18.52,73.86],['Ahmedabad',23.02,72.57],['Jaipur',26.91,75.79],['Kochi',9.93,76.27]
  ].map(([name, lat, lon]) => ({ name, lat, lon }));
  const km = (a, b) => { const r = Math.PI/180, x = Math.sin((b.lat-a.lat)*r/2)**2 + Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2; return 12742*Math.asin(Math.sqrt(x)); };
  const matrix = c => c.map(a => c.map(b => km(a, b)));
  const len = (t, D) => t.reduce((s, c, i) => s + D[c][t[(i+1) % t.length]], 0);
  const total = n => { let f = 1; for (let i = 2; i < n; i++) f *= i; return f/2; };
  // Every distinct round trip exactly once (start fixed, mirror images skipped)
  function* brute(n) {
    const p = Array.from({ length: n-1 }, (_, i) => i+1);
    function* rec(k) {
      if (k === p.length) { if (p[0] < p[p.length-1]) yield [0, ...p]; return; }
      for (let i = k; i < p.length; i++) { [p[k], p[i]] = [p[i], p[k]]; yield* rec(k+1); [p[k], p[i]] = [p[i], p[k]]; }
    }
    yield* rec(0);
  }
  const budget = n => ({ 4: 3, 5: 12, 6: 45, 7: 200, 8: 500, 9: 1000, 10: 1800 })[n];
  // Path-integral annealing: several linked copies of the route; the "quantum" link lets
  // copies pull each other through bad detours, and fades out as the field drops.
  function* anneal(D) {
    const n = D.length, M = budget(n), P = n < 7 ? 2 : 4, T = .06;
    let mean = 0; D.forEach(r => r.forEach(v => mean += v)); mean /= n*(n-1);
    const shuffle = () => { const a = Array.from({ length: n-1 }, (_, i) => i+1); for (let i = a.length-1; i > 0; i--) { const j = Math.random()*(i+1)|0; [a[i], a[j]] = [a[j], a[i]]; } return [0, ...a]; };
    const edges = t => new Set(t.map((c, i) => { const d = t[(i+1) % n]; return c < d ? c*n+d : d*n+c; }));
    const shared = (a, b) => { let s = 0; a.forEach(x => b.has(x) && s++); return s; };
    let best = null, bl = 1e9; const reps = [];
    for (let r = 0; r < P; r++) { const t = shuffle(), l = len(t, D); reps.push({ t, l, e: edges(t) }); if (l < bl) { bl = l; best = t; } yield { t, best, bl }; }
    for (let k = P; k < M; k++) {
      const f = k/M, G = 1.2*(1-f) + .01, J = -.5*T*Math.log(Math.tanh(G/(P*T)));
      const r = k % P, me = reps[r]; let i = 1 + (Math.random()*(n-1)|0), j = 1 + (Math.random()*(n-1)|0);
      while (j === i) j = 1 + (Math.random()*(n-1)|0);
      if (i > j) [i, j] = [j, i];
      const t = me.t.slice();
      if (Math.random() < .6) { let a = i, b = j; while (a < b) { [t[a], t[b]] = [t[b], t[a]]; a++; b--; } } else { const [c] = t.splice(i, 1); t.splice(j, 0, c); }
      const l = len(t, D), e = edges(t), up = reps[(r+1)%P].e, dn = reps[(r+P-1)%P].e;
      const dE = (l - me.l)/mean/P - J*(shared(e, up) + shared(e, dn) - shared(me.e, up) - shared(me.e, dn));
      if (dE <= 0 || Math.random() < Math.exp(-dE/(T*(1.05-f)))) { me.t = t; me.l = l; me.e = e; }
      if (l < bl) { bl = l; best = t; }
      yield { t, best, bl };
    }
  }
  return { CITIES, matrix, len, total, brute, anneal, budget };
})();
