/* ============================================================ NORMAL VS QUANTUM RACE ============================================================ */
APPS.race = { name: ['Normal vs. Quantum Race', 'Algorithm Benchmark'], desc: ['See where quantum gets ahead', 'Grover search and annealed TSP'], w: 980, h: 680, stop() { this.token++; }, token: 0, build(b) {
  const self = this; let tab = 'key', key = 10, amp = Q.grover.start(16), show = amp.slice(), lookC = 0, lookQ = 0, seen = new Set(), wonC = false, wonQ = false, missQ = null, running = false, msg = '', logN = 4, flash = null;
  let n = 6, picks = new Set([0,1,2,3,4,5]), br = null, an = null, rmsg = '';
  const live = me => me === self.token && b.isConnected;
  const cold = k => Math.pow(1 - OS.err(), k); // global depolarizing weight after k rounds
  const probs = k => amp.map(a => cold(k)*a*a + (1-cold(k))/16);
  const draw = (c, w, h) => { // amplitude wave
    show = show.map((v, i) => v + (amp[i]-v)*(OS.still ? 1 : .16)); const g = w/16, mid = h*.66, sc = h*.58, mean = show.reduce((s, v) => s+v, 0)/16;
    c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, mid); c.lineTo(w, mid); c.stroke();
    show.forEach((v, i) => { c.fillStyle = i === key ? C.sun : C.act; c.globalAlpha = i === key ? 1 : .55; c.fillRect(i*g+g*.2, Math.min(mid, mid-v*sc), g*.6, Math.abs(v*sc)); }); c.globalAlpha = 1;
    c.strokeStyle = C.link; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); show.forEach((v, i) => { const x = i*g+g/2, y = mid-v*sc; if (!i) c.moveTo(x, y); else { const px = x-g/2; c.bezierCurveTo(px, mid-show[i-1]*sc, px, y, x, y); } }); c.stroke();
    if (OS.nerd) { c.setLineDash([5, 5]); c.strokeStyle = C.ink2; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, mid-mean*sc); c.lineTo(w, mid-mean*sc); c.stroke(); c.setLineDash([]); c.fillStyle = C.ink2; c.font = `600 12px ${cssFont}`; c.textAlign = 'right'; c.fillText('mean', w-4, mid-mean*sc-5); }
  };
  const doors = q => `<div class="doors">${Array.from({ length: 16 }, (_, i) => `<button class="door ${i === key ? 'key' : ''} ${!q && seen.has(i) ? 'seen' : ''} ${!q && flash === i && !wonC ? 'now' : ''} ${(q ? wonQ : wonC) && i === key ? 'won' : ''} ${q && missQ === i ? 'seen' : ''}" data-d="${i}" ${running ? 'disabled' : ''} aria-label="Door ${i+1}${i === key ? ', key is here' : ''}">${i+1}</button>`).join('')}</div>`;
  const keyUI = () => `<p>${L('A key is hidden behind one of 16 doors. Click a door to move it, then start the race.', 'Unstructured search over N = 16. Click a door to set the marked item. The quantum side runs Grover on a real 16-amplitude state.')}</p>
    <div class="row"><button class="btn pri" id="go" ${running ? 'disabled' : ''}>Start race</button><button class="btn" id="hide" ${running ? 'disabled' : ''}>Hide key at random</button>${msg ? `<p class="msg good" role="status" style="flex:1 1 260px;padding:9px 14px">${msg}</p>` : ''}</div>
    <div class="two"><div class="box col"><div class="row"><h3>${L('Normal computer', 'Classical, O(N)')}</h3><span class="sp"></span><span class="big">${lookC}</span><span class="note">${L('looks', 'queries')}</span></div>${doors(0)}<p class="note">${wonC ? L(`Found it after ${lookC} look${lookC > 1 ? 's' : ''}.`, `Hit at query ${lookC}. Average case is 8.5.`) : L('Opens the doors one at a time.', 'Sequential scan.')}</p></div>
    <div class="box col"><div class="row"><h3>${L('Quantum computer', 'Grover, O(√N)')}</h3><span class="sp"></span><span class="big">${lookQ}</span><span class="note">${L('looks', 'queries')}</span></div>${doors(1)}<canvas id="wave" style="height:120px" aria-label="Quantum wave across the doors"></canvas><p class="note">${wonQ ? L(`The wave piled up on door ${key+1}. The last look checks it.`, `3 oracle calls + 1 verification. P(success) per run ≈ ${pct(Math.pow(1-OS.err(),3)*.9613 + (1-Math.pow(1-OS.err(),3))/16)}.`) : L('Spreads a wave across every door, then lets it build up on the right one.', 'Each iteration: phase-flip the marked amplitude, then invert about the mean.')}</p></div></div>
    <div class="box col"><h4>${L('What if there were more doors?', 'Query scaling')}</h4><input type="range" min="4" max="40" step="1" value="${logN}" id="logn" aria-label="Number of doors"><p id="scale"></p></div>
    <p class="note">${L('Quantum isn’t faster at everything. It wins on certain kinds of puzzle, and this is one of them.', 'Counts are oracle queries, not wall-clock time. Grover’s speed-up is quadratic and provably optimal.')}</p>`;
  const scale = () => { const N = 2**logN, c = Math.round((N+1)/2), q = Math.max(1, Math.floor(Math.PI/4*Math.sqrt(N))); return L(`<b>${N.toLocaleString()} doors:</b> about ${c.toLocaleString()} normal looks, or about ${q.toLocaleString()} quantum looks.`, `<b>N = 2^${logN} = ${N.toLocaleString()}:</b> (N+1)/2 = ${c.toLocaleString()} vs ⌊(π/4)√N⌋ = ${q.toLocaleString()} oracle calls.`); };
  const raceKey = async () => {
    const me = ++self.token; running = true; msg = ''; amp = Q.grover.start(16); lookC = lookQ = 0; seen = new Set(); wonC = wonQ = false; missQ = null; render();
    const T1 = OS.still ? 250 : 760;
    const classic = async () => { for (let i = 0; i < 16; i++) { flash = i; lookC++; if (i === key) wonC = true; else seen.add(i); render(); if (wonC) return; await sleep(T1); if (!live(me)) return; } };
    const quant = async () => { while (!wonQ) { amp = Q.grover.start(16); for (let k = 0; k < 3; k++) { amp = Q.grover.mark(amp, key); lookQ++; render(); await sleep(T1*.45); if (!live(me)) return; amp = Q.grover.spread(amp); await sleep(T1*.55); if (!live(me)) return; } const got = Q.sampleOne(probs(3)); lookQ++; if (got === key) wonQ = true; else missQ = got; render(); await sleep(T1); if (!live(me)) return; } };
    await Promise.all([classic(), quant()]); if (!live(me)) return; running = false;
    msg = lookQ < lookC ? L(`Quantum took ${lookQ} looks. Normal took ${lookC}.`, `Grover: ${lookQ} queries. Linear scan: ${lookC}.`) : lookQ === lookC ? L(`A tie at ${lookC} looks. Move the key further along and race again.`, `Tie at ${lookC} queries.`) : L(`Normal won this time, ${lookC} to ${lookQ}. ${lookQ > 4 ? 'The quantum side guessed wrong and had to try again.' : 'The key was near the front, so checking in order got lucky.'}`, `Linear scan: ${lookC}. Grover: ${lookQ}${lookQ > 4 ? ' (failed run repeated)' : ''}. Average case favours Grover, 8.5 to about 4.2.`);
    render();
  };
  /* routes */
  const cities = () => [...picks].sort((x, y) => x-y).map(i => Route.CITIES[i]);
  const map = side => (c, w, h) => {
    const p = Route.CITIES, X = v => 88 + (v-71.8)/(89.2-71.8)*(w-150), Y = v => h-26 - (v-9)/(29.6-9)*(h-48), cs = cities(), s = side ? an : br;
    c.strokeStyle = C.line; c.lineWidth = 1; for (let g = 10; g <= 30; g += 5) { c.beginPath(); c.moveTo(0, Y(g)); c.lineTo(w, Y(g)); c.stroke(); } for (let g = 70; g <= 90; g += 5) { c.beginPath(); c.moveTo(X(g), 0); c.lineTo(X(g), h); c.stroke(); }
    const path = (t, col, lw, a) => { c.strokeStyle = col; c.lineWidth = lw; c.globalAlpha = a; c.lineJoin = 'round'; c.beginPath(); t.forEach((k, i) => c[i ? 'lineTo' : 'moveTo'](X(cs[k].lon), Y(cs[k].lat))); c.closePath(); c.stroke(); c.globalAlpha = 1; };
    if (s) { if (!s.done && s.cur) path(s.cur, C.ink2, 1.5, .6); if (s.best) path(s.best, side ? C.link : C.act, 4, 1); }
    c.font = `600 12px ${cssFont}`; p.forEach((q, i) => { const on = picks.has(i), x = X(q.lon), y = Y(q.lat); c.fillStyle = on ? C.sun : C.panel; c.strokeStyle = on ? C.ink : C.line; c.lineWidth = 2; c.beginPath(); c.arc(x, y, on ? 6 : 4, 0, TAU); c.fill(); c.stroke(); if (on) { const l = ['Bengaluru','Mumbai','Ahmedabad','Jaipur'].includes(q.name); c.textAlign = l ? 'right' : 'left'; c.lineWidth = 3.5; c.strokeStyle = C.panel; const tx = x+(l ? -10 : 10); c.strokeText(q.name, tx, y+(q.name === 'Pune' ? -6 : 4)); c.fillStyle = C.ink; c.fillText(q.name, tx, y+(q.name === 'Pune' ? -6 : 4)); } });
  };
  const lane = (s, id, h, d) => `<div class="box col"><div class="row"><h3>${h}</h3><span class="sp"></span><span class="big" id="${id}n">${(s ? s.n : 0).toLocaleString()}</span><span class="note">${L('routes tried', 'tours scored')}</span></div><canvas id="${id}" style="height:290px" aria-label="Map of the route"></canvas><p class="note" id="${id}k">${s && s.best ? stat(s) : d}</p></div>`;
  const stat = s => `${s.done ? 'Best route' : 'Best so far'}: ${Math.round(s.bl).toLocaleString()} km`;
  const routeUI = () => `<p>${L('A delivery van must visit every city once and come home. Which order is shortest? Pick at least 4 cities.', 'Symmetric TSP on great-circle distances. Brute force scores all (n−1)!/2 tours; the other side is path-integral (simulated quantum) annealing.')}</p>
    <div class="row">${Route.CITIES.map((c, i) => `<button class="btn sm" data-c="${i}" aria-pressed="${picks.has(i)}" ${running ? 'disabled' : ''}>${c.name}</button>`).join('')}</div>
    <div class="row"><button class="btn pri" id="rgo" ${running ? 'disabled' : ''}>Plan the route</button><button class="btn" id="all" ${running ? 'disabled' : ''}>${picks.size === 10 ? 'Back to 6 cities' : 'Use all 10 cities'}</button>${rmsg ? `<p class="msg good" role="status" style="flex:1 1 320px;padding:9px 14px">${rmsg}</p>` : ''}</div>
    <div class="two">${lane(br, 'mb', L('Check every route', 'Brute force, O(n!)'), L(`${Route.total(picks.size).toLocaleString()} possible round trips.`, `(${picks.size}−1)!/2 = ${Route.total(picks.size).toLocaleString()} distinct tours.`))}${lane(an, 'ma', L('Quantum-inspired shortcut', 'Path-integral annealing'), L('Starts rough, then slips past bad detours.', `${picks.size < 7 ? 2 : 4} coupled Trotter replicas, budget ${Route.budget(picks.size)}.`))}</div>
    <p class="note">${L('This shortcut borrows an idea from quantum physics but runs on your ordinary computer. It finds a good route fast, with no promise that it’s the very best. Distances are straight lines, not roads.', 'Heuristic, no optimality guarantee, and no proven quantum speed-up for TSP. It does not use the statevector engine or chip noise.')}</p>`;
  const plan = async () => {
    const me = ++self.token; running = true; rmsg = ''; const D = Route.matrix(cities()), N = D.length, tot = Route.total(N), frames = OS.still ? 20 : 170;
    br = { n: 0, bl: 1e9 }; an = { n: 0, bl: 1e9 }; render(); const gb = Route.brute(N), ga = Route.anneal(D), sb = Math.max(1, Math.ceil(tot/frames)), sa = Math.max(1, Math.ceil(Route.budget(N)/(frames*.4)));
    const upd = (s, id) => { const x = $('#'+id+'n', b); if (!x) return; x.textContent = s.n.toLocaleString(); if (s.best) $('#'+id+'k', b).textContent = stat(s); };
    while (!br.done || !an.done) {
      for (let i = 0; i < sb && !br.done; i++) { const v = gb.next(); if (v.done) br.done = true; else { br.n++; br.cur = v.value; const l = Route.len(v.value, D); if (l < br.bl) { br.bl = l; br.best = v.value; } } }
      for (let i = 0; i < sa && !an.done; i++) { const v = ga.next(); if (v.done) an.done = true; else { an.n++; an.cur = v.value.t; an.best = v.value.best; an.bl = v.value.bl; } }
      upd(br, 'mb'); upd(an, 'ma'); await sleep(tot < 100 ? 45 : 16); if (!live(me)) return;
    }
    running = false; const gap = an.bl/br.bl - 1, same = gap < 1e-9;
    rmsg = `${same ? 'Both found the same best route' : `The shortcut’s route is ${(gap*100).toFixed(1)}% longer than the best one`}. The shortcut tried ${an.n.toLocaleString()} routes instead of ${br.n.toLocaleString()}. ${N < 8 ? 'With this few cities, checking everything is easy. Add more to see the gap open up.' : ''}`; render();
  };
  const render = () => {
    const sc = b.scrollTop, f = document.activeElement && b.contains(document.activeElement) ? document.activeElement.id : ''; Loop.drop(b);
    b.innerHTML = `<div class="col"><div class="row" role="tablist"><button class="btn" role="tab" data-t="key" aria-selected="${tab === 'key'}">Find the Hidden Key</button><button class="btn" role="tab" data-t="route" aria-selected="${tab === 'route'}">Delivery Route Planner</button></div>${tab === 'key' ? keyUI() : routeUI()}</div>`;
    if (tab === 'key') { Loop.add($('#wave', b), draw); $('#scale', b).innerHTML = scale(); $('#logn', b).oninput = e => { logN = +e.target.value; $('#scale', b).innerHTML = scale(); }; } else { Loop.add($('#mb', b), map(0)); Loop.add($('#ma', b), map(1)); }
    b.scrollTop = sc; if (f && $('#'+f, b)) $('#'+f, b).focus({ preventScroll: true });
  };
  const clear = () => { amp = Q.grover.start(16); lookC = lookQ = 0; seen = new Set(); wonC = wonQ = false; missQ = flash = null; msg = ''; };
  b.onclick = e => { const x = e.target.closest('button'); if (!x) return; const d = x.dataset;
    if (d.t) { self.token++; if (running) { running = false; if (tab === 'key') clear(); else br = an = null; } tab = d.t; render(); } else if (d.d) { clear(); key = +d.d; render(); }
    else if (d.c) { const i = +d.c; if (picks.has(i)) { if (picks.size <= 4) return toast('Keep at least 4 cities.'); picks.delete(i); } else picks.add(i); br = an = null; rmsg = ''; render(); }
    else ({ go: raceKey, hide: () => { clear(); key = Math.random()*16|0; render(); }, rgo: plan, all: () => { picks = new Set(Array.from({ length: picks.size === 10 ? 6 : 10 }, (_, i) => i)); br = an = null; rmsg = ''; render(); } }[x.id] || (() => {}))(); };
  this.refresh = () => { msg = rmsg = ''; render(); }; render();
} };
OS.on('lang', () => WM.open.race && APPS.race.refresh());

/* ============================================================ UNBREAKABLE SAFE ============================================================ */
APPS.safe = { name: ['Unbreakable Safe', 'BB84 Key Exchange'], desc: ['Send a message no one can secretly read', 'Quantum key distribution with an eavesdropper'], w: 900, h: 660, token: 0, stop() { this.token++; }, build(b) {
  const self = this; let eve = false, phase = 'idle', res = null, fly = [], alarm = 0, text = 'Meet at the lighthouse at 6';
  b.innerHTML = `<div class="col"><p ${T('Sender and Receiver build a secret key out of Quantum Coins, then use it to lock your message. A spy can’t copy the coins, and touching them leaves marks.', 'BB84: random bits in random Z/X bases, basis sifting, QBER estimate on a public sample, then a one-time pad. Each photon is a simulated qubit.')}></p>
    <div class="row" style="flex-wrap:nowrap"><input class="field" id="msg" maxlength="40" aria-label="Your secret message"><button class="btn pri" id="send" style="flex:none">Lock and send</button></div>
    <button class="sw" role="switch" id="eve" aria-checked="false"><i></i><span ${T('Sneaky Hacker listening in', 'Eavesdropper: intercept-resend attack')}></span></button>
    <div class="stage"><canvas id="lane" style="height:210px" aria-label="Particles travelling from Sender to Receiver"></canvas></div><div id="out" class="col" aria-live="polite"></div></div>`;
  const g = s => $('#'+s, b); g('msg').value = text; g('msg').oninput = e => text = e.target.value;
  Loop.add(g('lane'), (c, w, h, t, dt, real) => {
    const y = h*.45, x0 = w*.1, x1 = w*.9, xm = w/2; alarm = Math.max(0, alarm - real*.4);
    if (alarm) { c.fillStyle = C.bad; c.globalAlpha = .22*alarm*(OS.still ? 1 : .6+.4*Math.sin(t*14)); c.fillRect(0, 0, w, h); c.globalAlpha = 1; }
    c.strokeStyle = C.line; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
    fly = fly.filter(p => p.x < 1.02); fly.forEach(p => { p.x += real*.62; const past = eve && p.x > .5, x = x0 + (x1-x0)*p.x, B = past ? p.eb : p.b, bit = past ? p.ebit : p.bit; c.save(); c.translate(x, y); if (B) c.rotate(Math.PI/4); if (past && p.eb !== p.b) { c.strokeStyle = C.bad; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.stroke(); } c.scale(14, 14); drawFace(c, 1, !!bit); c.restore(); });
    const who = (x, n, col, hack) => { c.fillStyle = col; c.strokeStyle = C.panel2; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 27, 0, TAU); c.fill(); c.stroke(); c.fillStyle = C.panel2; c.beginPath(); c.arc(x, y-6, 7, 0, TAU); c.fill(); c.beginPath(); c.arc(x, y+16, 13, Math.PI, 0); c.fill(); if (hack) { c.fillStyle = C.ink; c.fillRect(x-10, y-10, 20, 5); } c.fillStyle = C.ink; c.font = `600 14px ${cssFont}`; c.textAlign = 'center'; c.fillText(n, x, y+50); };
    who(x0, L('Sender', 'Alice'), C.act); who(x1, L('Receiver', 'Bob'), C.act); if (eve) who(xm, L('Hacker', 'Eve'), C.bad, true);
  });
  const send = async () => {
    const m = text.trim(); if (!m) { g('msg').focus(); return toast('Type a message first.'); }
    const me = ++self.token; phase = 'send'; res = null; fly = []; render();
    const bytes = new TextEncoder().encode(m), need = bytes.length*8, SAMPLE = 128, e = OS.err(), rb = () => Math.random() < .5 ? 1 : 0, rows = [];
    let kept = 0, i = 0; while (kept < need + SAMPLE) {
      const bit = rb(), bs = rb(), eb = rb(), br = rb(); let ph = Q.photon.make(bit, bs), ebit = null; if (eve) { ebit = Q.photon.read(ph, eb); ph = Q.photon.make(ebit, eb); }
      let got = Q.photon.read(ph, br); if (Math.random() < e) got = rb(); // depolarized in transit
      rows.push({ bit, b: bs, eb: eve ? eb : null, ebit, br, got, keep: bs === br }); if (bs === br) kept++;
    }
    const show = OS.still ? 4 : 16; for (i = 0; i < show; i++) { fly.push({ ...rows[i], x: 0 }); await sleep(OS.still ? 40 : 150); if (me !== self.token || !b.isConnected) return; }
    await sleep(OS.still ? 100 : 1500); if (me !== self.token || !b.isConnected) return;
    const sift = rows.filter(r => r.keep), bad = sift.slice(0, SAMPLE).filter(r => r.got !== r.bit).length, qber = bad/SAMPLE, trip = qber > .11, key = sift.slice(SAMPLE, SAMPLE+need).map(r => r.bit);
    const kb = bytes.map((_, k) => key.slice(k*8, k*8+8).reduce((s, v) => s*2+v, 0)), ct = bytes.map((v, k) => v ^ kb[k]), pt = new TextDecoder().decode(ct.map((v, k) => v ^ kb[k]));
    res = { n: rows.length, sift: sift.length, bad, qber, trip, ct: [...ct].map(v => v.toString(16).padStart(2, '0')).join(' '), pt, rows: rows.slice(0, 14), eve, SAMPLE }; phase = 'done'; if (trip) alarm = 1; render();
  };
  const render = () => {
    g('eve').setAttribute('aria-checked', eve); g('send').disabled = phase === 'send'; g('eve').disabled = phase === 'send'; const o = g('out'); if (phase === 'idle') { o.innerHTML = ''; return; }
    if (phase === 'send') { o.innerHTML = `<p class="note">${L('Sending Quantum Coins to build the key…', 'Transmitting photons in random bases…')}</p>`; return; } const r = res;
    o.innerHTML = r.trip ? `<div class="msg badb"><h3>${L('Tamper alarm! Nothing was sent.', `Abort: QBER ${pct(r.qber)} exceeds 11%`)}</h3><p>${L(`Sender and Receiver compared ${r.SAMPLE} test coins, and ${r.bad} were wrong. They threw the key away, so your message never left the safe.`, `${r.bad} of ${r.SAMPLE} sampled sifted bits disagree. Key discarded before any ciphertext was transmitted.`)}</p></div>
      <p>${r.eve ? L('The hacker had to peek at each coin to learn anything. But they don’t know how it was spun, so about half their peeks knock it into a new state. They can’t copy a coin to study later either: quantum rules forbid it.', 'Eve guesses the basis wrong half the time, and each wrong guess randomises Bob’s matching-basis result: ½ × ½ = 25% expected QBER. No-cloning rules out keeping a perfect copy.') : L('There was no hacker this time. Your chip is so warm that its own mistakes look like spying. Sender and Receiver can’t tell the difference, so they play it safe. Cool the chip and try again.', 'No Eve: this is channel noise. BB84 must attribute all errors to an adversary, so it aborts. Lower the temperature or enable error correction.')}</p>`
      : `<div class="msg good"><h3>${L('Delivered safely', `Key accepted, QBER ${(r.qber*100).toFixed(1)}%`)}</h3><p>Receiver unlocked: “<span id="pt"></span>”</p></div>
      ${r.eve ? `<p class="msg warn">The hacker got lucky and slipped under the limit. The odds of that are about 1 in 18,000. Comparing more test coins makes it rarer still.</p>` : ''}
      <p>${L(`Out of ${r.SAMPLE} test coins, ${r.bad ? `only ${r.bad} ${r.bad === 1 ? 'was' : 'were'} wrong, well within normal chip mistakes` : 'none were wrong'}. So nobody tampered, and the key was used once to lock your message.`, `Sent ${r.n} photons, sifted ${r.sift}, sampled ${r.SAMPLE}. ${r.bad ? 'Residual key errors are assumed fixed by classical reconciliation.' : 'Keys match.'}`)}</p>`;
    if (!r.trip) { $('#pt', o).textContent = r.pt; o.insertAdjacentHTML('beforeend', `<div class="box"><h4>${L('What anyone else sees on the wire', 'Ciphertext (one-time pad)')}</h4><p class="mono" style="word-break:break-all">${r.ct}</p></div>`); }
    if (OS.nerd) { const B = v => v ? '×' : '+'; o.insertAdjacentHTML('beforeend', `<div class="box" style="overflow:auto"><h4>First ${r.rows.length} photons (+ is Z basis, × is X basis)</h4><table>${[['Alice bit', x => x.bit], ['Alice basis', x => B(x.b)], ...(r.eve ? [['Eve basis', x => B(x.eb)], ['Eve reads', x => x.ebit]] : []), ['Bob basis', x => B(x.br)], ['Bob reads', x => x.got], ['Kept', x => x.keep ? (x.got === x.bit ? 'yes' : 'ERROR') : '']].map(([n, f]) => `<tr><th>${n}</th>${r.rows.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('')}</table></div>`); }
  };
  g('send').onclick = send; g('msg').onkeydown = e => { if (e.key === 'Enter' && phase !== 'send') send(); }; g('eve').onclick = () => { eve = !eve; phase = 'idle'; fly = []; render(); }; this.refresh = render;
} };
OS.on('lang', () => WM.open.safe && APPS.safe.refresh());

/* ============================================================ QUANTUM CAT BOX ============================================================ */
const CAT = aw => `<svg viewBox="0 0 80 80" role="img" aria-label="${aw ? 'Awake cat' : 'Sleeping cat'}"><path d="M16 38V12l16 11h16l16-11v26c0 18-10 30-24 30S16 56 16 38z" fill="${aw ? '#f5ae1b' : '#7a70d6'}" stroke="#12304a" stroke-width="3" stroke-linejoin="round"/>${aw ? '<ellipse cx="30" cy="40" rx="6" ry="7.500" fill="#fff"/><ellipse cx="50" cy="40" rx="6" ry="7.500" fill="#fff"/><ellipse cx="30" cy="40" rx="2.500" ry="6" fill="#12304a"/><ellipse cx="50" cy="40" rx="2.500" ry="6" fill="#12304a"/><path d="M33 55q7 7 14 0" fill="none" stroke="#12304a" stroke-width="3" stroke-linecap="round"/>' : '<path d="M23 41q7 6 13 0M44 41q7 6 13 0" fill="none" stroke="#12304a" stroke-width="3" stroke-linecap="round"/><path d="M36 56h8" stroke="#12304a" stroke-width="3" stroke-linecap="round"/><path d="M62 6h11l-11 12h11" fill="none" stroke="#12304a" stroke-width="3"/>'}<path d="M37 48h6l-3 4z" fill="#12304a"/><path d="M8 46l10 2M8 55l10-1M72 46l-10 2M72 55l-10-1" stroke="#12304a" stroke-width="2"/></svg>`;
APPS.cat = { name: ['Quantum Cat Box', 'Schrödinger’s Minesweeper'], desc: ['Find the awake cats', 'A 9-qubit measurement puzzle'], w: 800, h: 640, build(b) {
  let G, scan = false, wins = store.get('catwins', 0);
  const near = (i, diag) => { const x = i%3, y = i/3|0, o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy || (!diag && dx && dy)) continue; const X = x+dx, Y = y+dy; if (X >= 0 && X < 3 && Y >= 0 && Y < 3) o.push(Y*3+X); } return o; };
  // Each box is cos|awake> + sin|asleep>. One pair is entangled: cos|awake,awake> + sin|asleep,asleep>.
  const deal = () => {
    const mood = [0,0,0,0,0,1,1,1,1]; for (let i = 8; i > 0; i--) { const j = Math.random()*(i+1)|0; [mood[i], mood[j]] = [mood[j], mood[i]]; }
    const s2 = mood.map(m => m ? .72 + Math.random()*.2 : .06 + Math.random()*.2), pairs = []; for (let i = 0; i < 9; i++) near(i).forEach(j => { if (j > i && mood[i] === mood[j]) pairs.push([i, j]); });
    const tw = pairs.length ? pairs[Math.random()*pairs.length|0] : null; if (tw) s2[tw[1]] = s2[tw[0]];
    G = { th: s2.map(v => Math.asin(Math.sqrt(v))), tw, open: {}, hint: {}, hearts: 3, awake: 0, scans: 3, over: null, say: '', fixed: {} }; scan = false; render();
  };
  // Chance of asleep = |sin|^2, pulled toward 50% by chip noise
  const p = i => { const q = i in G.fixed ? G.fixed[i] : Math.sin(G.th[i])**2; return q*(1-OS.err()) + OS.err()/2; };
  const open = i => {
    const asleep = Math.random() < p(i); G.open[i] = asleep ? 1 : 0; let extra = '';
    if (G.tw && G.tw.includes(i)) { const o = G.tw[0] === i ? G.tw[1] : G.tw[0]; if (!(o in G.open)) { G.fixed[o] = asleep ? 1 : 0; G.hint[o] = 1; extra = L(` Box ${o+1} is its Magic Twin, so that cat is now ${asleep ? 'asleep' : 'awake'} too.`, ` Box ${o+1} is entangled with it and has collapsed to |${asleep ? 1 : 0}⟩.`); } }
    if (asleep) { G.hearts--; G.say = L('Oops, that cat was napping.', 'Collapsed to |1⟩ (asleep).') + extra; } else { G.awake++; G.say = L('Wide awake!', 'Collapsed to |0⟩ (awake).') + extra; }
    if (G.awake >= 4) { G.over = 'win'; store.set('catwins', ++wins); } else if (!G.hearts) G.over = 'lose'; render();
  };
  const render = () => {
    const cells = Array.from({ length: 9 }, (_, i) => { const o = G.open[i], nb = near(i, true).filter(j => !(j in G.open) && p(j) > .5).length, h = G.hint[i] && o === undefined, tw = G.tw && G.tw.includes(i) && G.hint[i];
      const lab = o === undefined ? `Box ${i+1}, closed${h ? `, ${pct(1-p(i))} awake` : ''}` : `Box ${i+1}, ${o ? 'sleeping' : 'awake'} cat, ${nb} sleepy neighbours`;
      return `<button class="cbox ${o === undefined ? '' : 'open ' + (o ? 'asleep' : 'awake')} ${G.ping && G.ping.includes(i) ? 'ping' : ''}" data-i="${i}" aria-label="${lab}" ${o !== undefined || G.over ? 'aria-disabled="true"' : ''}>${o === undefined ? `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M8 22l22-9 22 9v24l-22 9-22-9z" fill="var(--sun)" stroke="var(--sun-dk)" stroke-width="2.500" stroke-linejoin="round"/><path d="M8 22l22 9 22-9M30 31v24" fill="none" stroke="var(--sun-dk)" stroke-width="2.500"/></svg>` : CAT(!o) + `<span class="num" title="Sleepy-looking neighbours still closed">${nb}</span>`}${h ? `<span class="hint">${L(pct(1-p(i)) + ' awake', `P(0)=${(1-p(i)).toFixed(2)}`)}</span>` : ''}${tw && o === undefined ? '<span class="tw">Twin</span>' : ''}</button>`; }).join('');
    b.innerHTML = `<div class="pg" style="grid-template-columns:minmax(0,1.3fr) minmax(220px,1fr)"><div class="cats ${scan ? 'scan' : ''}">${cells}</div><div class="col">
      <p>${L('Every box holds a cat that is both awake and asleep until you open it. Find <b>4 awake cats</b> before you disturb 3 sleeping ones.', 'Nine qubits in cos θ|0⟩ + sin θ|1⟩, one pair entangled. Collect <b>four |0⟩ outcomes</b> before three |1⟩.')}</p>
      <div class="two" style="grid-template-columns:1fr 1fr!important"><div class="box"><span class="big">${G.awake}/4</span><p class="note">awake cats</p></div><div class="box"><span class="big">${G.hearts}</span><p class="note">${G.hearts === 1 ? 'chance' : 'chances'} left</p></div></div>
      <button class="btn ${scan ? '' : 'pri'}" id="scan" aria-pressed="${scan}" ${G.scans && !G.over ? '' : 'disabled'}>${scan ? 'Now pick a box to scan' : `Scan Wave (${G.scans} left)`}</button>
      <p class="note">${L('A scan shows the odds for one box and the boxes touching its sides.', 'Reads |α|² from simulator memory, so it does not collapse anything. Real hardware can’t do this with one copy.')} The number on an open box counts closed neighbours, corners included, that are probably asleep.</p>
      ${G.over ? `<div class="msg ${G.over === 'win' ? 'good' : 'badb'}"><h3>${G.over === 'win' ? 'You found them!' : 'Too many grumpy cats'}</h3><p>${G.say} ${G.over === 'win' ? `Wins so far: ${wins}.` : 'Try scanning before you open.'}</p></div>` : G.say ? `<p class="msg box" aria-live="polite">${G.say}</p>` : ''}
      ${OS.err() > .015 ? `<p class="msg warn">${L('Your chip is warm, so the odds are fuzzier than usual.', `Depolarizing ${pct(OS.err())}: every P is pulled toward 0.5.`)}</p>` : ''}
      <button class="btn ${G.over ? 'pri' : ''}" id="new">New game</button></div></div>`; G.ping = null;
  };
  b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.id === 'new') deal(); else if (x.id === 'scan') { scan = !scan; render(); $('#scan', b).focus({ preventScroll: true }); }
    else if (x.dataset.i) { const i = +x.dataset.i; if (G.over || i in G.open) return; if (scan) { G.ping = [i, ...near(i)]; G.ping.forEach(j => G.hint[j] = 1); G.scans--; scan = false; G.say = G.tw && G.tw.every(t => G.hint[t]) ? 'Two of these boxes are Magic Twins. Open one and you’ll know the other.' : ''; render(); } else open(i); const f = $(`[data-i="${i}"]`, b); if (f) f.focus({ preventScroll: true }); } };
  this.refresh = render; deal();
} };
['lang', 'noise'].forEach(k => OS.on(k, () => WM.open.cat && APPS.cat.refresh()));

/* ============================================================ MY QUANTUM PC ============================================================ */
const TOPO = {
  hex: { name: 'Heavy-hex', info: 'Superconducting transmons. Fixed wiring with at most 3 neighbours per qubit, fast gates.', pts: (() => { const p = [], e = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { p.push([30+i*30, 30+r*60]); if (i) e.push([r*9+i-1, r*9+i]); } [[0,0],[4,0],[8,0],[2,1],[6,1]].forEach(([i, r]) => { p.push([30+i*30, 60+r*60]); const k = p.length-1; e.push([r*9+i, k], [k, (r+1)*9+i]); }); return { p, e }; })() },
  ion: { name: 'Trapped-ion', info: 'A chain of charged atoms. Every ion can talk to every other, but gates are slower.', pts: (() => { const p = [], e = []; for (let i = 0; i < 9; i++) p.push([30+i*30, 105]); for (let i = 0; i < 9; i++) for (let j = i+1; j < 9; j++) e.push([i, j, 1]); return { p, e }; })() },
  atom: { name: 'Neutral atom', info: 'Atoms held by laser tweezers in a grid. The layout can be rearranged mid-run.', pts: (() => { const p = [], e = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { p.push([45+i*35, 33+r*42]); if (i) e.push([r*7+i-1, r*7+i]); if (r) e.push([(r-1)*7+i, r*7+i]); } return { p, e }; })() }
};
let topo = 'hex';
const THEMES = [['pro','Professional Light','t-p'],['dark','Professional Dark','t-k'],['daylight','Daylight Glass','t-d'],['classic','Classic 95','t-c'],['night','Calm Night','t-n']];
APPS.pc = { name: ['My Quantum PC', 'System & QPU'], desc: ['Chip health, freezer and themes', 'Noise model, topology and telemetry'], w: 880, h: 660, build(b) {
  const T2 = v => Math.round(Math.log(v/15)/Math.log(1000/15)*100), V2 = s => Math.round(15*Math.pow(1000/15, s/100)); // log slider
  b.innerHTML = `<div class="col"><div class="box col"><div class="row"><h3 ${T('Chip Freezer', 'Dilution refrigerator and depolarizing noise')}></h3><span class="sp"></span><span class="big" id="deg"></span></div>
      <input type="range" min="0" max="100" id="tmp" aria-label="Chip freezer temperature"><div class="gauge" aria-hidden="true"><i id="gi"></i></div><p id="st" class="msg" aria-live="polite"></p>
      <div class="row"><button class="btn sm" id="cool" ${T('Freeze it (best)', '15 mK')}></button><button class="btn sm" id="warm" ${T('Leave the door ajar', '150 mK')}></button><button class="btn sm" id="hot" ${T('Heatwave', '1000 mK')}></button><span class="sp"></span><button class="btn sm" id="see" ${T('Watch the coins', 'Open Circuit Studio')}></button></div>
      <button class="sw" role="switch" id="qec"><i></i><span ${T('Backup coins: keep three copies of each answer and trust the majority', 'Error correction: 3-copy majority vote, e → 3e² − 2e³')}></span></button></div>
    <div class="box col"><h3>Look and feel</h3><div class="three" id="th"></div><button class="sw" role="switch" id="still"><i></i><span>Reduce motion</span></button></div>
    <div class="two plain-only"><div class="box"><h4>About your chip</h4><p class="note">3 Quantum Coins, simulated exactly on this device. Nothing you do here is sent anywhere.</p></div><div class="box"><h4>Curious what’s underneath?</h4><p class="note">Turn on Nerd Mode in the taskbar for the chip map, fridge readings and a command line.</p></div></div>
    <div class="nerd-only col"><div class="box col"><div class="row"><h3>QPU topology</h3><span class="sp"></span><span class="row" id="tt" role="tablist"></span></div><div class="two"><div id="map"></div><div class="col"><p id="ti"></p><div id="qi"></div></div></div></div>
      <div class="two"><div class="box"><h3>Fridge stages</h3><table id="fr"></table><p class="note">Illustrative values, driven by the slider.</p></div><div class="box col"><h3>Q-Shell</h3><p>Drive the same chip from a command line. Try <span class="mono">clone</span>.</p><button class="btn pri" id="sh">Open Q-Shell</button></div></div></div></div>`;
  const g = s => $('#'+s, b); let sel = 0;
  const render = () => {
    const e = OS.err(), h = OS.health(), s = T2(OS.temp); if (document.activeElement !== g('tmp')) g('tmp').value = s; g('deg').textContent = L(['Frosty', 'Lukewarm', 'Too hot'][h], OS.temp + ' mK'); g('gi').style.left = s + '%';
    g('st').className = 'msg ' + ['good', 'warn', 'badb'][h];
    g('st').textContent = L(e < .0005 ? 'Your chip is perfectly calm. No mistakes.' : `About ${Math.max(1, Math.round(e*100))} in 100 steps go wrong. ${['Barely noticeable.', 'Coins wobble, and twins drift apart.', 'Coins shake and most links break. Cool the chip down.'][h]}${OS.qec ? ' Backup coins are helping.' : ''}`, `Raw error ${(OS.rawErr()*100).toFixed(2)}%${OS.qec ? `, after majority vote ${(e*100).toFixed(2)}%` : ''}. Depolarizing λ: ${(e*100).toFixed(2)}% per CX qubit and at rest, ${(e*25).toFixed(2)}% per 1-qubit gate. Readout flip ${(e*50).toFixed(2)}%.`);
    g('qec').setAttribute('aria-checked', OS.qec); g('still').setAttribute('aria-checked', OS.still);
    g('th').innerHTML = THEMES.map(([k, n, c]) => `<button class="theme" data-th="${k}" aria-pressed="${OS.theme === k}"><i class="${c}"></i>${n}</button>`).join('');
    if (!OS.nerd) return; const t = TOPO[topo], { p, e: E } = t.pts; if (sel >= p.length) sel = 0;
    const qv = k => { const j = Math.abs(Math.sin(k*12.9898)*43758.5453) % 1, base = { hex: 180, ion: 1e7, atom: 4e6 }[topo], T1 = base*(.75 + .5*j)*Math.pow(1 - OS.rawErr()*3.6, 2); return { T1, j, f: OS.err() + .0008 + .003*j }; };
    g('tt').innerHTML = Object.entries(TOPO).map(([k, v]) => `<button class="btn sm" role="tab" data-topo="${k}" aria-selected="${k === topo}">${v.name}</button>`).join('');
    g('map').innerHTML = `<svg viewBox="0 0 300 200" style="width:100%;display:block">${E.map(([a, c, arc]) => arc ? `<path d="M${p[a]} Q${(p[a][0]+p[c][0])/2} ${105 - (c-a)*11*(a%2 ? -1 : 1)} ${p[c]}" fill="none" stroke="var(--line)"/>` : `<path d="M${p[a]}L${p[c]}" stroke="var(--ink2)" stroke-width="2"/>`).join('')}${p.map((q, k) => { const f = qv(k).f; return `<circle data-k="${k}" cx="${q[0]}" cy="${q[1]}" r="${topo === 'ion' ? 11 : 9.5}" style="cursor:pointer" fill="var(--${f < .02 ? 'act' : f < .1 ? 'sun' : 'bad'})" stroke="${k === sel ? 'var(--link)' : 'var(--panel2)'}" stroke-width="${k === sel ? 4 : 2}"><title>Qubit ${k}</title></circle>`; }).join('')}</svg>`;
    const q = qv(sel), us = v => v > 1e6 ? (v/1e6).toFixed(1) + ' s' : v.toFixed(0) + ' µs'; g('ti').textContent = t.info; g('qi').innerHTML = `<table><tr><th>Selected</th><td>Qubit ${sel}</td></tr><tr><th>T1</th><td>${us(q.T1)}</td></tr><tr><th>2-qubit error</th><td>${(q.f*100).toFixed(2)}%</td></tr><tr><th>Layout</th><td>${p.length} qubits, ${E.length} couplings</td></tr></table><p class="note">Click a qubit. Per-qubit figures are illustrative; circuits run on the simulated chip.</p>`;
    const m = OS.temp; g('fr').innerHTML = [['50 K shield', (47 + m/250).toFixed(1) + ' K'], ['4 K plate', (3.9 + m/800).toFixed(2) + ' K'], ['Still', (820 + m*.35).toFixed(0) + ' mK'], ['Cold plate', (90 + m*.93).toFixed(0) + ' mK'], ['Mixing chamber', m + ' mK']].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  };
  g('tmp').oninput = e => setNoise(V2(+e.target.value));
  b.onclick = e => { const c = e.target.closest('[data-k]'); if (c) { sel = +c.dataset.k; return render(); } const x = e.target.closest('button'); if (!x) return; const d = x.dataset; if (d.th) { setTheme(d.th); render(); $(`[data-th=${d.th}]`, b).focus({ preventScroll: true }); } else if (d.topo) { topo = d.topo; sel = 0; render(); }
    else { const set = v => { setNoise(v); g('tmp').value = T2(v); }; ({ cool: () => set(15), warm: () => set(150), hot: () => set(1000), qec: () => setNoise(OS.temp, !OS.qec), still: () => { OS.still = !OS.still; store.set('still', OS.still); render(); }, see: () => WM.launch('play'), sh: () => WM.launch('shell') }[x.id] || (() => {}))(); } };
  this.refresh = render; render();
} };
['lang', 'noise', 'theme'].forEach(k => OS.on(k, () => WM.open.pc && APPS.pc.refresh()));

/* ============================================================ Q-SHELL ============================================================ */
APPS.shell = { nerd: true, name: ['Q-Shell', 'Q-Shell'], desc: ['Command line for the chip', 'Command line for the chip'], w: 720, h: 480, build(b) {
  b.innerHTML = `<div class="term"><div id="o" role="log"></div><form><label for="ql" class="c">q-os $</label><input id="ql" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command"></form></div>`;
  const o = $('#o', b), inp = $('#ql', b), hist = []; let hi = 0; const put = (t, c = '') => { const p = document.createElement('pre'); p.className = c; p.textContent = t; o.appendChild(p); };
  const qn = s => { const m = /^q?\[?(\d)\]?,?$/.exec(s || ''); if (!m || +m[1] >= chip.n) throw new Error(`ERR_BAD_QUBIT: use a number from 0 to ${chip.n-1}.`); return +m[1]; };
  const ch = f => { if (chip.full) throw new Error('ERR_CIRCUIT_FULL: undo a step or type reset.'); f(); OS.emit('chip'); put(stateKet(chip)); };
  const cmd = {
    help: () => put('h|x|y|z|s|t <q>     apply a gate, e.g. h 0\ncx <control> <target> entangle, e.g. cx 0 1\nstate | bloch | qasm  inspect the register\nmeasure              one shot, collapses the state\nrun <shots>          sample the whole circuit\nqubits <3|4>         resize the register\nclone <q>            try to copy an unknown state\ntemp <15-1000>       freezer temperature in mK\nqec <on|off>         majority-vote error correction\nundo | reset | status | theme <daylight|classic|night> | open <app> | clear'),
    cx: a => { const c = qn(a[0]), t = qn(a[1]); if (c === t) throw new Error('ERR_SAME_QUBIT: control and target must differ.'); ch(() => chip.cx(c, t)); },
    state: () => put(`ideal  ${stateKet(chip)}\npurity ${chip.purity.toFixed(4)}  fidelity ${fidelity(chip).toFixed(4)}`),
    bloch: () => put(chip.bloch.map((v, q) => `q${q}  x ${v.x.toFixed(3)}  y ${v.y.toFixed(3)}  z ${v.z.toFixed(3)}  purity ${v.purity.toFixed(3)}`).join('\n')), qasm: () => put(chip.qasm()),
    measure: () => { const m = chip.peek(); OS.emit('chip'); put(`${ket(chip.label(m.r))}  register collapsed${m.r !== m.k ? ' (readout error: actual state ' + ket(chip.label(m.k)) + ')' : ''}`); },
    run: a => { const N = a[0] === undefined ? 1024 : +a[0]; if (!(Number.isInteger(N) && N > 0 && N <= 100000)) throw new Error('ERR_SHOTS: use 1 to 100000.'); put(Q.sampleMany(chip.runDist(), N).map((c, i) => c ? `${ket(chip.label(i))} ${String(c).padStart(6)}  ${'█'.repeat(Math.max(1, Math.round(c/N*36)))}` : '').filter(Boolean).join('\n')); },
    qubits: a => { if (!/^[34]$/.test(a[0])) throw new Error('ERR_REGISTER: 3 or 4 qubits.'); chip.n = +a[0]; chip.reset(); OS.emit('chip'); put(`Register is now ${a[0]} qubits, reset to ${ket(chip.label(0))}.`); },
    clone: a => { const q = a[0] === undefined ? 0 : qn(a[0]); throw new Error(`ERR_NO_CLONING: q${q} cannot be copied.\nA cloner U would need U|ψ⟩|0⟩ = |ψ⟩|ψ⟩ for every ψ. Inner products give ⟨φ|ψ⟩ = ⟨φ|ψ⟩²,\nwhich holds only when the states are identical or orthogonal. Note that cx entangles; it does not copy.`); },
    temp: a => { const v = +a[0]; if (!(v >= 15 && v <= 1000)) throw new Error('ERR_TEMP: use 15 to 1000 (mK).'); setNoise(Math.round(v)); cmd.status(); }, qec: a => { if (!/^(on|off)$/.test(a[0])) throw new Error('ERR_ARG: qec on, or qec off.'); setNoise(OS.temp, a[0] === 'on'); cmd.status(); },
    status: () => put(`${chip.n} qubits, ${chip.ops.length} operations, ${OS.temp} mK, effective error ${(OS.err()*100).toFixed(2)}%, error correction ${OS.qec ? 'on' : 'off'}`),
    undo: () => { chip.undo(); OS.emit('chip'); put(stateKet(chip)); }, reset: () => { chip.reset(); OS.emit('chip'); put(stateKet(chip)); }, clear: () => o.replaceChildren(),
    theme: a => { if (!['daylight', 'classic', 'night'].includes(a[0])) throw new Error('ERR_THEME: daylight, classic or night.'); setTheme(a[0]); put('Theme set.'); }, open: a => { if (!Object.hasOwn(APPS, a[0] || '')) throw new Error('ERR_APP: ' + Object.keys(APPS).join(', ')); WM.launch(a[0]); }
  }; cmd.peek = cmd.m = cmd.measure; cmd.cnot = cmd.cx; cmd.ls = () => put(Object.keys(APPS).join('  '));
  'hxyzst'.split('').forEach(g => cmd[g] = a => { const q = qn(a[0]); ch(() => chip.gate(g.toUpperCase(), q)); });
  put('Q-Shell. Connected to the same chip as Circuit Studio. Type help.'); $('form', b).onsubmit = e => { e.preventDefault(); const s = inp.value.trim(); inp.value = ''; if (!s) return; hist.push(s); hi = hist.length; put('q-os $ ' + s, 'c'); const [k, ...a] = s.toLowerCase().split(/[\s,]+/); try { if (!Object.hasOwn(cmd, k)) throw new Error(`ERR_UNKNOWN: "${k}". Type help.`); cmd[k](a); } catch (er) { put(er.message, 'e'); } b.scrollTop = 1e6; };
  inp.onkeydown = e => { if (e.key === 'ArrowUp' && hi) { inp.value = hist[--hi]; e.preventDefault(); } if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi+1); inp.value = hist[hi] || ''; } };
  b.onclick = () => { if (!String(getSelection())) inp.focus(); }; setTimeout(() => inp.focus(), 60);
} };

