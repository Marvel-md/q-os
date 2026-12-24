const fs=require('fs');const {QX,ALG,HAM,QEC}=eval(fs.readFileSync('src/07-sim.js','utf8')+fs.readFileSync('src/08-algos.js','utf8')+';({QX,ALG,HAM,QEC})');
let bad=0;const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};const near=(a,b,t=1e-8)=>Math.abs(a-b)<t;
const go=(id,a={},o={})=>QX.run(ALG.build(id,a),{shots:4000,...o}).then(r=>r.counts);const keys=c=>Object.keys(c).sort().join();
(async()=>{
ok('bv',keys(await go('bv'))=='10110');ok('super',keys(await go('super',{m:'01'}))=='01'&&keys(await go('super',{m:'11'}))=='11');
let c=await go('tele');let p=Object.entries(c).reduce((s,[k,v])=>s+(k[2]=='1'?v:0),0)/4000;ok('teleport',near(p,Math.sin(.6)**2,.03),p);
ok('dj',!(await go('dj'))['0000']&&keys(await go('dj',{f:'constant 1'}))=='0000');
ok('simon',Object.keys(await go('simon')).every(k=>(+k[0]*1+ +k[1]*1)%2==0));
c=await go('grover');ok('grover',near(c['1011']/4000,.961,.02),c['1011']/4000);
ok('qft rt',keys(await go('qft',{v:'forward then inverse'}))=='0101');
{const s=QX.statevector(ALG.build('qft',{x:'0101'}));let e=0;for(let k=0;k<16;k++){const a=2*Math.PI*5*k/16;e=Math.max(e,Math.abs(s.re[k]-Math.cos(a)/4),Math.abs(s.im[k]-Math.sin(a)/4))}ok('qft=DFT',e<1e-10,e)}
ok('qpe',keys(await go('qpe'))=='01010');ok('shor',keys(await go('shor'))=='000,010,100,110');
for(const[a,b]of[['011','010'],['111','011'],['0110','1011']]){const n=a.length;ok('adder',keys(await go('adder',{a,b}))==QX.bin((parseInt(a,2)+parseInt(b,2))%2**n,n))}
for(const e of['none','q0','q1','q2']){c=await go('code3',{e});p=Object.entries(c).reduce((s,[k,v])=>s+(k[2]=='1'?v:0),0)/4000;ok('code3 '+e,near(p,Math.sin(.5)**2,.03)&&new Set(Object.keys(c).map(k=>k.slice(0,2))).size==1,keys(c))}
{const s=QX.statevector(ALG.build('w'));const P=QX.probs(s);ok('W',[1,2,4,8].every(i=>near(P[i],.25)))}
// compiler on every gate + random circuits + all topologies
const R=QX.rng(5);const names=Object.keys(QX.G);let worst=1;const oneOf=a=>a[R()*a.length|0];
for(let t=0;t<120;t++){const n=5,c=new QX.Circuit(n);const seq=t<names.length?[names[t]]:Array.from({length:12},()=>oneOf(names));for(const g of seq){const k=R()<.2&&QX.G[g].c+QX.G[g].t<4?1:0;const q=[0,1,2,3,4].sort(()=>R()-.5).slice(0,QX.G[g].c+QX.G[g].t+k);c.add(g,q,Array.from({length:QX.G[g].p},()=>(R()-.5)*9),k?{k}:{})}
const T=oneOf(['line','ring','grid','full']);const r=QX.compile(c,T);const f=QX.verify(c,r.circuit,r.layout);if(!(f>1-1e-9))console.log('bad',seq.join(),T,f);worst=Math.min(worst,f);
const E=new Set(r.edges.flatMap(([a,b])=>[a+'-'+b,b+'-'+a]));if(r.circuit.ops.some(o=>o.q.length>1&&!E.has(o.q.join('-'))||!['rz','sx','x','cx'].includes(o.g)))ok('basis/topology',false)
const rt=QX.parse(c.qasm());const f2=QX.fidelityPure(QX.statevector(c),QX.statevector(rt));if(f2<1-1e-8)ok('qasm rt '+seq,false,f2);
if(!seq.includes('iswap')){const iv=c.clone();iv.append(c.inverse());const s=QX.statevector(iv);if(!near(s.re[0]**2+s.im[0]**2,1,1e-9))ok('inverse '+seq,false)}}
ok('compile/verify 120 circuits',worst>1-1e-9,worst);
{const c=ALG.build('grover',{s:'10110'});const r=QX.compile(c,'line');ok('multi-ctrl compile',near(QX.verify(c,r.circuit,r.layout),1,1e-8),JSON.stringify(r.circuit.stats().multi))}
// parser
let q=QX.parse(`OPENQASM 3.0; include "stdgates.inc";
input float theta; // = 0.7
gate bell(a) x0, y0 { h x0; rz(a/2) x0; cx x0, y0; }
qubit[4] q; bit[2] c; const n = 3;
for int i in [0:n-1] { cp(pi/2**(i+1)) q[i], q[3]; }
bell(pi) q[0], q[1]; inv @ bell(pi) q[0], q[1]; ctrl @ bell(0.3) q[2], q[0], q[1]; ctrl(2) @ x q[0],q[1],q[2];
ry(2*theta) q; c[0] = measure q[0]; if (c[0]) { x q[1]; z q[2]; } else x q[3]; c[1] = measure q[1];`);
ok('parser',q.inputs.theta==.7&&q.ops.length==3+3+3+3+1+4+1+3+1&&q.ops.find(o=>o.g=='ccx')&&q.bind({theta:1}).ops.find(o=>o.g=='ry').p[0]==2,q.ops.length);
for(const[s,re]of[['qubit[2] q;\nfoo q[0];',/Line 2.*foo/],['qubit[2] q;\nh q[5];',/Line 2/],['qubit[2] q;\ncx q[0],q[0];',/twice/],['qubit[99] q;',/16/],['qubit[2] q;\nrx(bad) q[0];',/bad/],['h q;',/not declared/],['qubit[2] q; h q[0]',/end of file|expected/],['gate a x{a x;} qubit q; a q;',/itself/]]){let m='';try{QX.parse(s)}catch(e){m=e.message}ok('err '+m,re.test(m))}
// noise: density vs trajectories
const D=QX.DEVICES.noisy,G4=ALG.build('ghz',{n:4});let dm=QX.density(G4,D);ok('dm trace',near(QX.mat.trace(dm)[0],1));
{const G7=ALG.build('ghz',{n:7});const d7=QX.density(G7,D);const r=await QX.run(G7,{shots:20000,device:{...D,ro:0},seed:3});let mx=0;for(let i=0;i<128;i++)mx=Math.max(mx,Math.abs((r.counts[QX.bin(i,7)]||0)/20000-d7.r[i*128+i]));ok('trajectories ~ density matrix',mx<.012,mx+' '+r.method+' '+r.ms.toFixed(0)+'ms')}
{const c=new QX.Circuit(1).add('x',0);const d=QX.density(c,{p1:0,p2:0,ro:0,T1:50,T2:0,t1:50,t2:0});ok('T1 e^-1',near(d.r[3],Math.exp(-1)));const e=QX.density(new QX.Circuit(1).add('h',0),{p1:0,p2:0,ro:0,T1:50,T2:40,t1:40,t2:0});ok('T2 e^-1',near(2*e.r[1],Math.exp(-1)))}
// solvers
{const H=QX.pauli(HAM.h2.text(),2);const g=QX.ground(H,2);ok('H2',near(g.E[0]+HAM.h2.shift,-1.137306,1e-5),g.E[0]+HAM.h2.shift)}
{const H=QX.pauli(HAM.tfim.text(7,1,1),7),g=QX.ground(H,7);let k=0;const N=7;for(let j=0;j<N;j++)k-=2*Math.sin((2*j+1)*Math.PI/(4*N+2));ok('TFIM critical open chain vs exact formula',near(g.E[0],k,1e-6),g.E[0]+' '+k);ok('state energy',near(QX.expect(H,g.state),k,1e-6))}
{const H=QX.pauli(HAM.heis.text(4),4);ok('Heis4',near(QX.ground(H,4).E[0],-6.464101615,1e-7))}
{const H=QX.pauli(HAM.tfim.text(4,1,.8),4),s=QX.zero(4),e=QX.evolve(H,s,1.3);ok('evolve norm+energy',near(QX.probs(e).reduce((a,b)=>a+b),1,1e-10)&&near(QX.expect(H,e),QX.expect(H,s),1e-9));let f=[10,20].map(st=>1-QX.fidelityPure(e,QX.statevector(ALG.build('ising',{n:4,J:'1',h:'.8',t:'1.3',s:st}))));ok('trotter O(dt^2) infidelity ratio~4',f[0]/f[1]>3.5&&f[0]/f[1]<4.6,f)}
{const s=QX.statevector(ALG.build('bell')),m=QX.reduced(s,[0,1]);ok('concurrence bell',near(QX.concurrence(m),1,1e-6));ok('entropy',near(QX.entropy(QX.reduced(s,[0])),1));const w=QX.statevector(ALG.build('w',{n:3}));ok('concurrence W 2/3',near(QX.concurrence(QX.reduced(w,[0,2])),2/3,1e-6));const y=QX.statevector(new QX.Circuit(1).add('h',0).add('s',0));ok('bloch +y',near(QX.blochOf(QX.reduced(y,[0])).y,1))}
{const r=R;const H=QX.M(6,Array(36).fill(0));for(let i=0;i<6;i++)for(let j=i;j<6;j++){const a=r.normal(),b=i==j?0:r.normal();H.r[i*6+j]=H.r[j*6+i]=a;H.i[i*6+j]=b;H.i[j*6+i]=-b}const E=QX.eigh(H);ok('eigh reconstruct',QX.mat.dist(QX.fromEig(E.w,E.V),H)<1e-9)}
{const x=[0,1,2,3,4,6,8,12],y=x.map(v=>.5*.93**v+.5);const f=QX.fit((v,[a,p,b])=>a*p**v+b,x,y,[.4,.9,.4]);ok('fit',near(f.p[1],.93,1e-6),f.p)}
// QEC
for(const k of['surface','repetition'])for(const d of[3,5,7]){const L=QEC.make(k,d);if(k=='surface')ok('surf checks '+d,L.checks.length==(d*d-1)/2,L.checks.length);let f=0,resid=0;const w=(d-1)/2;for(let t=0;t<3000;t++){const e=Array(L.nq).fill(0);[...Array(L.nq).keys()].sort(()=>R()-.5).slice(0,w).forEach(q=>e[q]=1);const fx=QEC.decode(L,QEC.syndrome(L,e));if(QEC.syndrome(L,e.map((v,i)=>v^fx[i])).some(Boolean))resid++;if(QEC.fails(L,e,fx))f++}ok(k+d+' corrects all weight<=(d-1)/2',f==0&&resid==0)}
for(const p of[.05,.08,.1,.12,.15]){let o=[];for(const d of[3,5,7]){const L=QEC.make('surface',d);let f=0,N=4000;const t0=Date.now();for(let t=0;t<N;t++){const e=Array.from({length:L.nq},()=>R()<p?1:0);if(QEC.fails(L,e,QEC.decode(L,QEC.syndrome(L,e))))f++}o.push((f/N).toFixed(4)+' '+(Date.now()-t0)+'ms')}console.log('surface p',p,o.join(' | '))}
for(const n of[12,16]){const t0=Date.now();QX.statevector(ALG.build('qft',{x:'1'.repeat(12)}));console.log('qft12',Date.now()-t0,'ms');break}{const t0=Date.now();QX.statevector(ALG.build('rand',{n:14,d:20}));console.log('rand14x20',Date.now()-t0,'ms')}
console.log(bad?bad+' FAILED':'ALL PASS')})();
