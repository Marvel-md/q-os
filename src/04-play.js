/* ============================================================ START HERE ============================================================ */
APPS.tour = { name: ['Start Here', 'Start Here'], desc: ['A 1-minute tour', 'A 1-minute tour with the real terms'], w: 720, h: 540, build(b) {
  let step = 0, on = false, one, two, tally, seen;
  const fresh = () => { one = new Q.Reg(1, () => OS.err()); two = new Q.Reg(2, () => OS.err()); tally = [0, 0]; seen = []; on = false; };
  fresh(); OS.on('noise', () => { if (b.isConnected) { one.update(); two.update(); } });
  const lamp = () => `<svg viewBox="0 0 120 150" aria-hidden="true"><circle cx="60" cy="54" r="${on ? 52 : 0}" fill="var(--sun)" opacity=".25"/><path d="M60 18a36 36 0 0 0-20 66c4 3 5 8 5 13h30c0-5 1-10 5-13a36 36 0 0 0-20-66z" fill="${on ? 'var(--sun)' : 'var(--panel2)'}" stroke="var(--ink)" stroke-width="3"/><path d="M46 105h28M49 114h22M54 123h12" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></svg>`;
  const cards = [
    () => `<h2>${L('A normal switch picks a side. A Quantum Coin doesn’t have to.', 'A bit is 0 or 1. A qubit can be in superposition.')}</h2>
      <div class="two"><div class="box col"><button class="lamp" id="lamp" aria-label="Light switch, ${on ? 'on' : 'off'}">${lamp()}</button><button class="btn" id="sw">${L(on ? 'Switch off' : 'Switch on', on ? 'Set bit to 0' : 'Set bit to 1')}</button><p class="note">${L(`The light is <b>${on ? 'on' : 'off'}</b>. It is always one or the other.`, `Classical bit = <b>${on ? 1 : 0}</b>. No in-between.`)}</p></div>
      <div class="box col"><canvas style="height:170px" id="c1"></canvas><button class="btn pri" id="spin">${one.ops.length ? L('Spin it again', 'Apply H again') : L('Spin the coin', 'Apply H gate')}</button><p class="note">${one.ops.length % 2 ? L('Now it’s spinning: a true blend of Sun and Moon.', 'State |+⟩ = (|0⟩ + |1⟩)/√2.') : one.ops.length ? L('Spinning a spinning coin puts it neatly back on Sun. No ordinary coin does that!', 'H·H = I. The |1⟩ amplitudes interfered destructively.') : L('Resting on its Sun side, just like a normal coin.', 'State |0⟩.')}</p></div></div>`,
    () => `<h2>${L('Peek, and the coin has to choose', 'Measure, and the state collapses')}</h2>
      <div class="two"><div class="box"><canvas style="height:210px" id="c1"></canvas></div><div class="col"><p>${L('While it spins, there’s no hidden answer inside. Your peek is what makes it land. Try it several times.', 'Born’s rule: each outcome k occurs with probability |αₖ|². Each peek here re-prepares |+⟩ first.')}</p>
      <div class="row"><button class="btn pri" id="peek">${L('Peek once', 'Measure one shot')}</button><button class="btn" id="respin" ${one.peeked ? '' : 'disabled'}>${L('Spin again', 'Re-prepare |+⟩')}</button></div>
      <div class="bars">${[0, 1].map(i => `<div class="bar"><span class="g">${face(''+i)}</span><span class="track"><span class="fill" style="width:${tally[0]+tally[1] ? tally[i]/(tally[0]+tally[1])*100 : 0}%"></span></span><em>${tally[i]}</em></div>`).join('')}</div>
      <p class="note">${tally[0]+tally[1] < 5 ? L('Each peek is a fair toss. Keep going to see a pattern build.', 'Single shots are random; only the distribution is predictable.') : L('Close to half and half, and it gets closer the more you try.', 'Counts converge to 50/50 with error ~1/√shots.')}</p></div></div>`,
    () => `<h2>${L('Now link two coins: Magic Twins', 'Now entangle two qubits')}</h2>
      <div class="box"><canvas style="height:190px" id="c2"></canvas></div>
      <div class="row"><button class="btn pri" id="twin">${L('Make Magic Twins', 'Apply H, then CX')}</button><button class="btn" id="tpeek" ${two.ops.length ? '' : 'disabled'}>${L('Peek at both', 'Measure both')}</button><span class="sp"></span><span class="row" aria-label="Results so far" style="gap:12px">${seen.slice(-6).map(s => `<span class="g" style="display:flex;width:${OS.nerd ? 'auto' : '44px'}">${face(s)}</span>`).join('')}</span></div>
      <p>${seen.length ? (() => { const m = seen.filter(s => s[0] === s[1]).length; return L(`They matched ${m} out of ${seen.length} times. ${m === seen.length ? 'Neither coin knew its answer beforehand, yet they always agree.' : 'The warm chip is spoiling some of the matches.'}`, `Correlated outcomes: ${m}/${seen.length}. Ideal Bell state |Φ⁺⟩ gives P(same) = 1.`); })() : two.ops.length ? L('The pink bridge means they share one fate. Peek at both, a few times.', '|Φ⁺⟩ = (|00⟩ + |11⟩)/√2. Each qubit alone is maximally mixed.') : L('Two separate coins for now. Press the button to join them.', 'Product state |00⟩.')}</p>`
  ];
  const render = () => {
    Loop.drop(b);
    b.innerHTML = `<div class="col" style="min-height:100%;gap:16px">${cards[step]()}<span class="sp"></span><div class="row"><div class="dots" aria-label="Step ${step+1} of 3">${[0,1,2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><span class="sp"></span>${step ? '<button class="btn" id="back">Back</button>' : ''}<button class="btn ${step === 2 && !seen.length ? '' : step === 2 ? 'pri' : ''}" id="next">${step < 2 ? 'Next' : L('Open the Playground', 'Open Circuit Studio')}</button></div></div>`;
    if (step < 2) { v1.cv = $('#c1', b); Loop.add(v1.cv, (...a) => v1.draw(...a)); } else { v2.cv = $('#c2', b); Loop.add(v2.cv, (...a) => v2.draw(...a)); }
  };
  const dummy = document.createElement('canvas'), v1 = new CoinView(dummy, one, { big: true, cy: .44, names: ['Quantum Coin'] }), v2 = new CoinView(dummy, two, { cy: .52 });
  const act = { lamp: () => on = !on, sw: () => on = !on, spin: () => one.ops.length > 5 ? one.reset().gate('H', 0) : one.gate('H', 0),
    peek: () => { if (one.peeked) one.reset().gate('H', 0); tally[one.peek().r]++; }, respin: () => one.reset().gate('H', 0),
    twin: () => two.reset().gate('H', 0).cx(0, 1), tpeek: () => { two.reset().gate('H', 0).cx(0, 1); seen.push(two.label(two.peek().r)); },
    back: () => { step--; if (step === 1) one.reset().gate('H', 0); },
    next: () => { if (step === 2) { store.set('seen', true); WM.close('tour'); WM.launch('play'); return 1; } step++; if (step === 1) one.reset().gate('H', 0); } };
  b.onclick = e => { const x = e.target.closest('button'); if (x && act[x.id] && act[x.id]() !== 1) { const id = x.id; render(); const f = $('#' + id, b); if (f && !f.disabled) f.focus({ preventScroll: true }); } };
  OS.on('lang', () => b.isConnected && render()); render();
} };

/* ============================================================ QUANTUM PLAYGROUND ============================================================ */
const RECIPES = {
  coin: { name: ['Coin Flipper', 'Superposition'], ops: n => [{ g:'H', q:0 }] },
  bell: { name: ['Magic Twins', 'Bell Pair'], ops: n => [{ g:'H', q:0 }, { g:'CX', c:0, t:1 }] },
  ghz: { name: ['3-Way Triple Link', 'GHZ State'], ops: n => [{ g:'H', q:0 }, { g:'CX', c:0, t:1 }, { g:'CX', c:1, t:2 }] },
  anti: { name: ['Opposite Twins', 'Bell |Ψ⁺⟩'], ops: n => [{ g:'H', q:0 }, { g:'X', q:1 }, { g:'CX', c:0, t:1 }] },
  undo: { name: ['Secret Tilt', 'H·Z·H Interference'], ops: n => [{ g:'H', q:0 }, { g:'Z', q:0 }, { g:'H', q:0 }] }
};
const fmtC = (a, b) => { const f = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); return `${f(a)} ${b < -5e-4 ? '−' : '+'} ${f(Math.abs(b))}i`; };
function stateKet(r) {
  const t = []; for (let i = 0; i < r.re.length; i++) { const a = r.re[i], b = r.im[i]; if (a*a + b*b < 1e-9) continue; const re = Math.abs(b) < 1e-6, im = Math.abs(a) < 1e-6; t.push([re ? (a < 0 ? '−' : '+') : im ? (b < 0 ? '−' : '+') : '+', re ? Math.abs(a).toFixed(3) : im ? Math.abs(b).toFixed(3) + 'i' : `(${fmtC(a, b)})`, ket(r.label(i))]); }
  return t.map(([s, v, k], i) => (i ? ` ${s} ` : s === '−' ? '−' : '') + (v === '1.000' ? '' : v) + k).join('');
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length-1];

function narrate(r, ev) {
  const out = [], e = OS.err(), pk = r.peeked;
  if (OS.nerd) {
    out.push(`<b>Ideal state</b> <span class="mono">${stateKet(r)}</span>`);
    if (pk) out.push(`Projective measurement returned ${ket(r.label(pk.r))}; the register is now ${ket(r.label(pk.k))}.${pk.r !== pk.k ? ' The two differ because of readout error.' : ''}`);
    if (r.group) out.push(`Multipartite entanglement across ${r.group.map(q => 'q'+q).join(', ')}. ${r.links.length ? '' : 'No pair is entangled on its own: tracing out any one qubit leaves a separable state.'}`);
    r.links.forEach(l => out.push(`q${l.i} and q${l.j} entangled: normalised negativity ${l.s.toFixed(3)}, P(same) ${l.same.toFixed(3)}.`));
    if (!r.group && !r.links.length && !pk) out.push('No entanglement: the state is separable' + (e ? ', or noise has removed any that was there.' : '.'));
    out.push(`Purity Tr ρ² = ${r.purity.toFixed(4)}. Fidelity to ideal = ${fidelity(r).toFixed(4)}.`);
    return out.map(x => `<p>${x}</p>`).join('');
  }
  if (pk) {
    const s = r.label(pk.r);
    out.push(`You peeked, and the coins landed: ${[...s].map((c, i) => `coin ${i+1} on <b>${faceName(c)}</b>`).join(', ')}.`);
    if (pk.r !== pk.k) out.push('The warm chip misread at least one coin, so what you saw isn’t quite where they landed.');
    out.push('Peeking again gives the same answer, because the spin is used up. Run 100 Tries starts the recipe over each time.');
  } else {
    if (ev && ev.t === 'rec' && ev.k === 'undo') out.push('Spin twice and a coin goes back to Sun. This recipe adds a secret lean between the two spins, and the coin ends on Moon instead. The lean was invisible, but it was real.');
    const inLink = new Set([...(r.group || []), ...r.links.flatMap(l => [l.i, l.j])]);
    if (ev && ev.t === 'link' && !inLink.has(ev.b) ) out.push(`You linked coin ${ev.a+1} to coin ${ev.b+1}, but there’s no shared mystery yet. ${r.bloch[ev.a].z > .9 || r.bloch[ev.a].z < -.9 ? `Coin ${ev.a+1} isn’t spinning. Spin it first, then link.` : e > .08 ? 'The chip is too warm to hold the link.' : 'Try resetting, spinning one coin, then linking.'}`);
    if (r.group && !r.links.length) { const d = r.dist, same = d[0] + d[d.length-1]; out.push(`Coins ${list(r.group.map(q => q+1))} share one fate. ${r.group.length === r.n && same > .6 ? `Peek and ${r.group.length === 3 ? 'all three' : 'all four'} should land the same way${same > .995 ? '' : ` about ${pct(same)} of the time`}.` : 'Their answers are tied together in a more tangled pattern.'} Lose track of one, and the others stop being twins.`); }
    else {
      r.links.forEach(l => { const a = l.i+1, b = l.j+1; out.push(`Coins ${a} and ${b} are <b>Magic Twins</b>. Neither has an answer yet, ${l.same > .6 ? `but they’ll land on the same side${l.same > .995 ? ' every time' : ` about ${pct(l.same)} of the time`}.` : l.same < .4 ? `but they’ll land on opposite sides${l.same < .005 ? ' every time' : ` about ${pct(1-l.same)} of the time`}.` : 'but this link is hidden: Sun and Moon counts alone won’t show it.'}`); });
      if (r.group) out.push(`Coins ${list(r.group.map(q => q+1))} are all tangled up together.`);
    }
    const solo = r.bloch.map((b, q) => ({ q, b })).filter(o => !inLink.has(o.q)), spin = solo.filter(o => Math.hypot(o.b.x, o.b.y) > .05);
    spin.forEach(({ q, b }) => { const ph = Math.atan2(b.y, b.x); out.push(`Coin ${q+1} is <b>spinning</b>: a blend of Sun and Moon, ${pct((1+b.z)/2)} likely to land on Sun.${Math.abs(ph) > .05 ? ' It’s leaning, too. The lean doesn’t change the odds now, but it changes what the next spin does.' : ''}`); });
    const rest = solo.filter(o => !spin.includes(o));
    if (rest.length && e < .001) { const byF = [0, 1].map(f => rest.filter(o => (o.b.z < 0) == f && Math.abs(o.b.z) > .9).map(o => o.q+1)); byF.forEach((l, f) => l.length && out.push(`Coin${l.length > 1 ? 's' : ''} ${list(l)} ${l.length > 1 ? 'rest' : 'rests'} on ${f ? 'Moon' : 'Sun'}.`)); const mid = rest.filter(o => Math.abs(o.b.z) <= .9).map(o => o.q+1); if (mid.length) out.push(`Coin${mid.length > 1 ? 's' : ''} ${list(mid)} could land either way.`); }
    if (!r.ops.length) out.push('Pick a coin and press <b>Spin</b>, or try a Fun Recipe above.');
  }
  if (e > .015) out.push(`The chip is ${OS.health() === 2 ? 'hot' : 'warm'}, so the coins wobble and results get unreliable. Cool it in My Quantum PC.`);
  return out.map(x => `<p>${x}</p>`).join('');
}
function fidelity(r) { const d = r.re.length; let f = 0; for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) f += r.pr[i*d+j]*(r.re[i]*r.re[j] + r.im[i]*r.im[j]) + r.pi[i*d+j]*(r.im[i]*r.re[j] - r.re[i]*r.im[j]); return Math.min(1, f); }

let playSel = 0, playMode = 'coins';
APPS.play = { name: ['Quantum Playground', 'Circuit Studio'], desc: ['Spin, flip and link Quantum Coins', 'Build circuits on a 3 or 4 qubit chip'], w: 1000, h: 690, build(b) {
  let run = null, busy = 0, ev = null, partner = null;
  b.innerHTML = `<div class="col">
    <div class="row"><h4 ${T('Fun Recipes', 'Presets')}></h4><span class="row" id="rec"></span><span class="sp"></span><span class="row nerd-only" role="tablist" id="modes"></span></div>
    <div class="pg"><div class="col">
      <div class="stage"><canvas id="stage" style="height:270px;cursor:pointer" aria-label="Quantum coins"></canvas><div class="wire" id="wire" hidden style="padding:10px;min-height:270px"></div></div>
      <div class="row" id="pick" role="group" aria-label="Choose a coin"></div>
      <div class="row"><button class="btn" id="spin" ${TT('Set the chosen coin spinning', 'Hadamard gate on the selected qubit')}><span ${T('Spin', 'H (Hadamard)')}></span></button><button class="btn" id="flip" ${TT('Turn the chosen coin over', 'Pauli-X (NOT) on the selected qubit')}><span ${T('Flip', 'X (NOT)')}></span></button>
        <button class="btn" id="link" ${TT('Tie the chosen coin to another one', 'CNOT: selected qubit is the control')}><span id="linkt"></span></button><select class="field" id="to" style="width:auto" aria-label="Link to"></select><span class="sp"></span><button class="btn" id="undo">Undo</button><button class="btn" id="reset">Reset</button></div>
      <div class="row nerd-only" id="more">${['Y','Z','S','T'].map(g => `<button class="btn sm" data-g="${g}" title="${{ Y:'Pauli-Y', Z:'Pauli-Z: phase flip', S:'S: quarter-turn phase', T:'T: eighth-turn phase' }[g]}">${g}</button>`).join('')}<span class="sp"></span><button class="btn sm" id="nq"></button></div>
      <div class="row" style="border-top:1px solid var(--line);padding-top:12px"><button class="btn pri" id="peek" ${TT('Look at the coins. They have to land.', 'Single-shot projective measurement')}><span ${T('Peek Once', 'Measure (1 shot)')}></span></button><button class="btn pri" id="r100" ${TT('Repeat the whole recipe 100 times and count', 'Sample 100 shots')}><span ${T('Run 100 Tries', 'Run 100 shots')}></span></button><button class="btn" id="r1024" ${TT('More tries, steadier answer', 'Sample 1024 shots')}><span ${T('Run 1,024', 'Run 1024 shots')}></span></button></div>
    </div><div class="col">
      <div class="box nar" id="nar" aria-live="polite"></div>
      <div class="box col"><h4 id="bh"></h4><div class="bars" id="bars"></div><p class="note" id="bn"></p></div>
    </div></div>
    <div class="two nerd-only"><div class="box col"><h4>Statevector and Bloch data</h4><div style="overflow:auto;max-height:290px" id="sv"></div><div id="bl"></div></div>
      <div class="box col"><h4>OpenQASM 3.0</h4><textarea class="field mono" id="qasm" rows="11" spellcheck="false" aria-label="OpenQASM source"></textarea><p class="msg badb" id="qe" hidden></p><div class="row"><button class="btn sm" id="qload">Load into circuit</button><button class="btn sm" id="qcopy">Copy</button><button class="btn sm" id="qsave">Download .qasm</button></div></div></div></div>`;
  const g = s => $('#' + s, b), view = new CoinView(g('stage'), chip, { sel: () => playSel, mode: () => OS.nerd ? playMode : 'coins', cy: .5 });
  const render = () => {
    if (playSel >= chip.n) playSel = 0; const nerd = OS.nerd, wire = nerd && playMode === 'circuit';
    g('rec').innerHTML = Object.entries(RECIPES).map(([k, r]) => `<button class="btn sm" data-r="${k}">${L(...r.name)}</button>`).join('');
    g('modes').innerHTML = [['coins','Coins'],['bloch','Bloch spheres'],['circuit','Circuit']].map(([k, n]) => `<button class="btn sm" role="tab" data-m="${k}" aria-selected="${playMode === k}">${n}</button>`).join('');
    g('stage').hidden = wire; g('wire').hidden = !wire; if (wire) { g('wire').innerHTML = circuitSVG(chip) + (chip.ops.length ? '<p class="note">Click a gate to remove it.</p>' : '<p class="note">No gates yet. Add one below or pick a preset.</p>'); g('wire').scrollLeft = 1e5; }
    g('pick').innerHTML = Array.from({ length: chip.n }, (_, q) => `<button class="btn sm" data-q="${q}" aria-pressed="${q === playSel}">${L('Coin ' + (q+1), 'q' + q)}</button>`).join('');
    if (partner === null || partner === playSel || partner >= chip.n) partner = (playSel+1) % chip.n;
    g('linkt').textContent = L('Link Twins with', 'CX to');
    g('to').innerHTML = Array.from({ length: chip.n }, (_, q) => q === playSel ? '' : `<option value="${q}" ${q === partner ? 'selected' : ''}>${L('Coin ' + (q+1), 'q' + q)}</option>`).join('');
    g('nq').textContent = chip.n === 3 ? 'Use 4 qubits' : 'Use 3 qubits'; g('undo').disabled = !chip.ops.length;
    $$('[data-g],#spin,#flip,#link', b).forEach(x => x.disabled = chip.full);
    g('nar').innerHTML = narrate(chip, ev); bars();
    if (nerd) {
      g('sv').innerHTML = `<table><tr><th>Basis</th><th>Amplitude (ideal)</th><th>|α|²</th><th>Noisy P</th></tr>${chip.probs.map((p, i) => `<tr><td class="mono">${ket(chip.label(i))}</td><td class="mono">${fmtC(chip.re[i], chip.im[i])}</td><td>${(chip.re[i]**2 + chip.im[i]**2).toFixed(3)}</td><td>${p.toFixed(3)}</td></tr>`).join('')}</table>`;
      g('bl').innerHTML = `<table><tr><th>Qubit</th><th>x</th><th>y</th><th>z</th><th>Purity</th></tr>${chip.bloch.map((v, q) => `<tr><td>q${q}</td>${['x','y','z','purity'].map(k => `<td>${(Math.abs(v[k]) < 5e-4 ? 0 : v[k]).toFixed(3)}</td>`).join('')}</tr>`).join('')}</table>`;
      if (document.activeElement !== g('qasm')) g('qasm').value = chip.qasm();
    }
  };
  const bars = () => {
    const pk = chip.peeked; g('bars').className = 'bars' + (chip.n > 3 && OS.nerd ? ' dense' : '');
    if (run) { g('bh').textContent = L(`What happened in ${run.done.toLocaleString()} tries`, `Counts, ${run.done} shots`); g('bars').innerHTML = barsHTML(chip, run.c.map(v => v/Math.max(1, run.done)), run.want); g('bn').textContent = L('The pink line is what the theory expects.', 'Pink marker: exact distribution including noise.'); }
    else { g('bh').textContent = pk ? L('Where the coins are now', 'Post-measurement distribution') : L('Chance of each result', 'Predicted distribution'); g('bars').innerHTML = barsHTML(chip, pk ? chip.probs : chip.dist, null, pk ? pk.r : undefined); g('bn').textContent = pk ? L('The peeked result is outlined.', 'Outlined: reported outcome.') : L(`Read left to right: coin 1 first.`, 'q0 is leftmost (Qiskit prints the reverse).'); }
  };
  const changed = () => { run = null; busy++; OS.emit('chip'); };
  const shots = async N => {
    const me = ++busy; if (chip.peeked) chip.rebuild(); ev = null; const want = chip.runDist(), all = Q.sampleMany(want, N), pool = []; all.forEach((c, i) => { for (let k = 0; k < c; k++) pool.push(i); });
    for (let i = pool.length-1; i > 0; i--) { const j = Math.random()*(i+1)|0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
    run = { c: all.map(() => 0), done: 0, want }; render(); const st = OS.still ? 1 : 25;
    for (let s = 1; s <= st; s++) { const to = Math.round(N*s/st); while (run.done < to) run.c[pool[run.done++]]++; bars(); await sleep(35); if (me !== busy || !b.isConnected) return; }
  };
  const add = f => { if (chip.full) return toast('The circuit is full. Undo a step or reset.'); f(); changed(); };
  b.onclick = e => {
    const x = e.target.closest('button,.gate'); if (!x) return; const d = x.dataset;
    if (d.r) { chip.ops = RECIPES[d.r].ops(chip.n); chip.update(); playSel = 0; ev = { t: 'rec', k: d.r }; changed(); }
    else if (d.m) { playMode = d.m; render(); } else if (d.q) { playSel = +d.q; render(); } else if (d.g) add(() => { ev = null; chip.gate(d.g, playSel); });
    else if (d.i !== undefined) { chip.ops.splice(+d.i, 1); chip.update(); changed(); }
    else ({ spin: () => add(() => { ev = null; chip.gate('H', playSel); }), flip: () => add(() => { ev = null; chip.gate('X', playSel); }), link: () => add(() => { ev = { t: 'link', a: playSel, b: +g('to').value }; chip.cx(playSel, +g('to').value); }),
      undo: () => { ev = null; chip.undo(); changed(); }, reset: () => { ev = null; chip.reset(); changed(); }, peek: () => { chip.peek(); changed(); }, r100: () => shots(100), r1024: () => shots(1024),
      nq: () => { chip.n = 7 - chip.n; chip.ops = chip.ops.filter(o => o.g !== 'M' && Math.max(o.q ?? 0, o.c ?? 0, o.t ?? 0) < chip.n); chip.update(); changed(); },
      qload: () => { try { const p = Q.parseQasm(g('qasm').value); chip.n = p.n; chip.ops = p.ops; chip.update(); g('qe').hidden = true; document.activeElement.blur(); ev = null; changed(); toast(`Loaded ${p.ops.length} gate${p.ops.length === 1 ? '' : 's'}.`); } catch (er) { g('qe').textContent = er.message; g('qe').hidden = false; } },
      qcopy: () => { const t = g('qasm'), done = () => toast('OpenQASM copied.'), old = () => { t.select(); document.execCommand('copy') ? done() : toast('Press Ctrl+C to copy the selected text.'); }; navigator.clipboard ? navigator.clipboard.writeText(t.value).then(done, old) : old(); },
      qsave: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([g('qasm').value], { type: 'text/plain' })); a.download = 'circuit.qasm'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } }[x.id] || (() => {}))();
  };
  g('to').onchange = e => partner = +e.target.value;
  const st = g('stage'); let moved = 0; st.onpointerdown = e => { moved = 0; view.grab = [e.clientX, view.yaw]; st.setPointerCapture(e.pointerId); }; st.onpointermove = e => { if (view.grab) { const dx = e.clientX - view.grab[0]; moved = Math.max(moved, Math.abs(dx)); view.yaw = view.grab[1] + dx*.01; } }; st.onpointerup = e => { view.grab = null; if (moved < 6) { playSel = view.hit(e.offsetX); render(); } }; st.onpointercancel = () => view.grab = null;
  this.stale = () => { run = null; busy++; }; this.refresh = render; render();
} };
['lang', 'chip'].forEach(k => OS.on(k, () => WM.open.play && APPS.play.refresh()));
OS.on('noise', () => { if (WM.open.play) { APPS.play.stale(); APPS.play.refresh(); } });
