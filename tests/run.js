// npm test            engine, chips, explainer, words, tracker, predictor (Node only), and the kernel (also needs Python with Qiskit)
// npm run test:all    the same, plus browser tests (needs Playwright: npm i -g playwright && npx playwright install chromium)
const { spawn, spawnSync, execSync } = require('child_process'), path = require('path'), fs = require('fs'); process.chdir(path.join(__dirname, '..')); fs.mkdirSync('tests/shots', { recursive: true });
let NP = process.env.NODE_PATH || ''; try { NP = execSync('npm root -g').toString().trim() + path.delimiter + NP; } catch {}
const sleep = ms => new Promise(r => setTimeout(r, ms)), env = { ...process.env, NODE_PATH: NP, QD: 'app', NB: process.env.NB || process.execPath }; let bad = 0;
const go = (f, pass, why) => { const t = Date.now(), r = spawnSync(process.execPath, ['tests/' + f], { env, encoding: 'utf8', timeout: 6e5 }), out = r.stdout + r.stderr, ok = r.status === 0 && pass.test(out) && !/^FAIL|^CRASH|^BAD/m.test(out); if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${f.padEnd(24)} ${((Date.now()-t)/1000).toFixed(0).padStart(4)}s`); if (!ok) console.log(out.split('\n').slice(-25).join('\n')); };
(async () => {
  go('engine.js', /ALL PASS/); go('chips.js', /GHZ-100 phoenix/); go('explainer.js', /WHY ALL OK/); go('words.js', /WORDS ALL OK/); go('tracker.js', /TRACK ALL OK/); go('predictor.js', /PREDICT ALL OK/);
  const py = ['python3', 'python'].find(p => spawnSync(p, ['-c', 'import qiskit, qiskit_ibm_runtime']).status === 0); if (!py) { console.log('skip  kernel and browser tests. Their stand-in IBM server needs Python with: pip install qiskit qiskit-ibm-runtime\n' + (bad ? `${bad} failed` : 'All engine tests passed')); process.exit(bad ? 1 : 0); }
  const ibm = spawn(py, ['tests/fake_ibm.py'], { stdio: 'ignore' }); for (let i = 0; i < 60; i++) { await sleep(500); try { await fetch('http://127.0.0.1:7099/__log'); break; } catch {} } go('kernel.js', /KERNEL ALL OK/);
  if (process.argv.includes('--browser')) for (const [f, re] of [['system', /OS ALL OK/], ['labs', /^ALL OK/m], ['learn', /^ALL OK/m], ['explainer', /EXPLAINER ALL OK/], ['predictor', /PREDICTOR ALL OK/]]) go(`browser/${f}.js`, re);
  ibm.kill(); console.log(bad ? `${bad} failed` : 'All tests passed'); process.exit(bad ? 1 : 0);
})();
