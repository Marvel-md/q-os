"""Train the Q-OS noise predictor and measure it honestly.

Target: D, the share of shots that land in the wrong place, computed by the Error Explainer engine.
The model predicts D / (chance that any error happens), then multiplies back. Tests, hardest last:
  1. circuits it has not seen          2. circuit families it has not seen     3. a chip it has not seen
Usage: python ml/train.py [data.jsonl or data.jsonl.gz ...] [--families]   (default: ml/data.jsonl.gz)
Needs numpy, scikit-learn and matplotlib. Writes model.json, report.json and accuracy.png next to this file.
"""
import gzip, json, os, sys
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

here = os.path.dirname(os.path.abspath(__file__)); files = [f for f in sys.argv[1:] if not f.startswith('--')] or [os.path.join(here, 'data.jsonl.gz')]
rows = [json.loads(l) for f in files for l in (gzip.open(f, 'rt') if f.endswith('.gz') else open(f))]
X = np.array([r['x'] for r in rows]); D = np.array([r['D'] for r in rows]); any_ = np.array([r['any'] for r in rows]); reach = np.array([r['reach'] for r in rows]); size = np.array([r['n'] for r in rows])
fam = np.array([r['f'] for r in rows]); chip = np.array([r['chip'] for r in rows])
# identical feature rows (same circuit, same chip) must not sit on both sides of a split
_, uniq = np.unique(np.round(X, 6), axis=0, return_index=True); uniq.sort()
X, D, any_, reach, size, fam, chip = X[uniq], D[uniq], any_[uniq], reach[uniq], size[uniq], fam[uniq], chip[uniq]
y = np.clip(D / np.maximum(any_, 1e-9), 0, 1); y2 = np.clip(D / np.maximum(reach, 1e-9), 0, 1.5); rng = np.random.default_rng(0); n = len(D); clif = X[:, 14] == 0  # no rotations beyond Clifford: tracking is close to exact
print(n, 'circuits,', len(set(fam)), 'families, median error', round(float(np.median(D)), 3))

make = {
    'Linear model': lambda: make_pipeline(StandardScaler(), Ridge(1.0)),
    'Neural network': lambda: make_pipeline(StandardScaler(), MLPRegressor(hidden_layer_sizes=(48, 24), alpha=1e-3, max_iter=600, early_stopping=True, random_state=0)),
    'Boosted trees': lambda: GradientBoostingRegressor(n_estimators=260, max_depth=5, learning_rate=.07, subsample=.7, min_samples_leaf=12, max_features=.6, random_state=0),
}
def score(p, t):
    e = np.abs(p - t); return dict(mae=float(e.mean() * 100), median=float(np.median(e) * 100), within5=float((e < .05).mean() * 100), r2=float(1 - ((p - t) ** 2).sum() / ((t - t.mean()) ** 2).sum()))
def evaluate(splits):
    out = {}
    for name in ['Standard formula (any error counts)', 'Formula with one fitted scale', 'Formula with error tracking', *make, 'Trees on top of tracking', 'Q-OS predictor']:
        P, T = [], []
        for tr, te in splits:
            if name.startswith('Standard'): p = any_[te]
            elif name == 'Formula with one fitted scale': p = any_[te] * (any_[tr] @ D[tr]) / (any_[tr] @ any_[tr])
            elif name == 'Formula with error tracking': p = reach[te]
            elif name == 'Trees on top of tracking': p = np.minimum(1, reach[te] * np.clip(make['Boosted trees']().fit(X[tr], y2[tr], sample_weight=reach[tr]).predict(X[te]), .01, 1.5))
            elif name.startswith('Q-OS'): p = np.where(clif[te], reach[te], any_[te] * np.clip(make['Boosted trees']().fit(X[tr], y[tr], sample_weight=any_[tr]).predict(X[te]), .01, 1))
            else: p = any_[te] * np.clip(make[name]().fit(X[tr], y[tr], **({'sample_weight': any_[tr]} if name == 'Boosted trees' else {})).predict(X[te]), .01, 1)
            P.append(p); T.append(D[te])
        out[name] = score(np.concatenate(P), np.concatenate(T))
    return out

def by_family():
    print('\nMean error on each family when it was left out of training (points)')
    for f in sorted(set(fam)):
        tr, te = np.where(fam != f)[0], np.where(fam == f)[0]; t = any_[te] * np.clip(make['Boosted trees']().fit(X[tr], y[tr], sample_weight=any_[tr]).predict(X[te]), .01, 1)
        print(f"  {f:8s} average true error {D[te].mean()*100:5.1f}   standard formula {np.abs(any_[te]-D[te]).mean()*100:5.2f}   tracking {np.abs(reach[te]-D[te]).mean()*100:5.2f}   trees {np.abs(t-D[te]).mean()*100:5.2f}")
if '--families' in sys.argv: by_family()
perm = rng.permutation(n); cut = int(n * .2); test, cal, train = perm[:cut], perm[cut:cut * 2], perm[cut * 2:]
TESTS = ['New circuits', 'New circuit families', 'Bigger circuits (trained up to 8 qubits, tested on 9 to 12)', 'New chip']
report = {
    'circuits': n, 'families': sorted(set(fam)), 'features': X.shape[1],
    'New circuits': evaluate([(np.concatenate([cal, train]), test)]),
    'New circuit families': evaluate([(np.where(fam != f)[0], np.where(fam == f)[0]) for f in sorted(set(fam))]),
    'Bigger circuits (trained up to 8 qubits, tested on 9 to 12)': evaluate([(np.where(size <= 8)[0], np.where(size > 8)[0])]),
    'New chip': evaluate([(np.where(chip != c)[0], np.where(chip == c)[0]) for c in sorted(set(chip))]),
}
for t in TESTS:
    print('\n' + t); [print(f"  {k:36s} mean error {v['mae']:5.2f} points   within 5 points {v['within5']:5.1f}%   R2 {v['r2']:.3f}") for k, v in report[t].items()]

# Shipped model. Its likely range comes from circuit families that were left out of training, because the circuits
# people bring will not look like ours. Half of those left-out predictions set the range, the other half check it.
fit = lambda tr: make['Boosted trees']().fit(X[tr], y[tr], sample_weight=any_[tr]); use = lambda m, i: np.where(clif[i], reach[i], any_[i] * np.clip(m.predict(X[i]), .01, 1))
learn = np.concatenate([cal, train]); m = fit(learn); lofo = np.zeros(n)
for f in sorted(set(fam)): lofo[fam == f] = use(fit(np.where(fam != f)[0]), np.where(fam == f)[0])
half = rng.random(n) < .5
def make_bands(pick, edges):
    out = []
    for lo, hi in zip(edges[:-1], edges[1:]):
        k = half & pick & (any_ > lo) & (any_ <= hi)
        if k.sum() < 20: out[-1]['upTo'] = hi; continue
        ratio = D[k] / np.maximum(lofo[k], 1e-6); out.append(dict(upTo=hi, lo=round(float(np.quantile(ratio, .05)), 3), hi=round(float(np.quantile(ratio, .95)), 3)))
    return out
bands = make_bands(~clif, [0, .02, .05, .1, .2, .4, 1.01]); bandsC = make_bands(clif, [0, .05, .15, 1.01])
def covered(p, i):
    B = [next(b for b in (bandsC if c else bands) if a <= b['upTo']) for a, c in zip(any_[i], clif[i])]; lo = p * [min(1, b['lo']) for b in B]; hi = np.minimum(1, p * [max(1, b['hi']) for b in B])
    return float(((D[i] >= lo - 5e-4) & (D[i] <= hi + 5e-4)).mean() * 100)
rest = np.where(~half)[0]; cover = covered(lofo[rest], rest); hard = rest[~clif[rest]]; report['coverage_nonclifford'] = covered(lofo[hard], hard); pt = use(m, test); report['shipped'] = score(pt, D[test]); report['coverage_new_families'] = cover; report['coverage_familiar'] = covered(pt, test)
print('\nShipped model on test circuits', report['shipped']); print('Likely range contains the truth: unseen families', round(cover, 1), '%, familiar families', round(report['coverage_familiar'], 1), '%'); print('  of which non-Clifford only', round(report['coverage_nonclifford'], 1), '%'); print('Bands', bands, bandsC)
names = ['qubits', 'measured', 'logCZ', 'logGates', 'depthPerQubit', 'czPerQubit', 'anyError', 'linkErr', 'gateErr', 'waitErr', 'readErr', 'worstShare', 'endsInSuperposition', 'gatesPerQubit', 'nonClifford', 'cone', 'mixers', 'reach', 'flips', 'spread']
report['importance'] = dict(sorted(zip(names, map(lambda v: round(float(v), 3), m.feature_importances_)), key=lambda t: -t[1])); print('Most useful inputs', list(report['importance'].items())[:6])

trees = []
for est in m.estimators_[:, 0]:
    t = est.tree_; trees.append(dict(f=[int(v) if v >= 0 else -1 for v in t.feature], t=[float(f'{v:.8g}') for v in t.threshold], l=t.children_left.tolist(), r=t.children_right.tolist(), v=[float(f'{v:.6g}') for v in t.value[:, 0, 0]]))
model = dict(kind='gradient boosted trees', base=float(m.init_.constant_[0][0]), lr=m.learning_rate, trees=trees, bands=bands, bandsC=bandsC, trainedTo=12, circuits=int(len(learn)), name='Q-OS predictor',
             card={t: {k: {a: round(b, 3) for a, b in v.items()} for k, v in report[t].items()} for t in TESTS}, coverage=round(report['coverage_nonclifford'], 1), coverageFamiliar=round(report['coverage_familiar'], 1), importance=report['importance'])
json.dump(model, open(os.path.join(here, 'model.json'), 'w'), separators=(',', ':')); json.dump(report, open(os.path.join(here, 'report.json'), 'w'), indent=1)
json.dump(dict(x=X[test][:100].tolist(), any=any_[test][:100].tolist(), p=(any_[test] * np.clip(m.predict(X[test]), .01, 1))[:100].tolist()), open(os.path.join(here, 'check.json'), 'w')); print('model.json', os.path.getsize(os.path.join(here, 'model.json')) // 1024, 'KB')

# picture for the report: predictions for families left out of training
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(1, 2, figsize=(9.6, 4.6), sharex=True, sharey=True, constrained_layout=True)
for a, p, t in [(ax[0], any_, 'Standard formula'), (ax[1], lofo, 'Q-OS, on families it never saw')]:
    a.plot([0, 100], [0, 100], color='#8a94a3', lw=1); a.scatter(D * 100, p * 100, s=7, color='#1a5fb4', alpha=.25, linewidths=0)
    a.set_title(f'{t}\naverage miss {np.abs(p - D).mean() * 100:.1f} points', fontsize=11, loc='left'); a.set_xlabel('Wrong shots, full simulation (%)'); a.spines[['top', 'right']].set_visible(False); a.set_xlim(0, 70); a.set_ylim(0, 100)
ax[0].set_ylabel('Wrong shots, predicted (%)'); fig.savefig(os.path.join(here, 'accuracy.png'), dpi=130)
