# The noise predictor

**Question.** Before you spend time on a quantum chip, how many of your shots will land in the wrong place?

The usual estimate multiplies the success rates of every gate. It assumes any error ruins the shot, which is often
wrong: many errors never reach the bits you measure. The precise answer needs a noisy simulation, which gets too slow
above about 12 qubits. This predictor sits between the two.

## How it works

1. **Compile** the circuit for the chip and add up the error rates of each gate, link, wait and reading.
2. **Track** each possible error. One backwards pass finds which output bits it would flip, and whether that flip
   changes the result or only swaps equally likely outcomes. For a single error in a Clifford circuit this is exact.
3. **Correct.** Clifford circuits stop there. For all others, 260 boosted decision trees use 20 numbers about the
   compiled program to estimate what share of errors will be visible.

## Data

7,777 circuits from 13 families, 2 to 12 qubits, compiled for two IBM chip snapshots whose
calibration was varied at random each time. The label is the total variation distance between the perfect and noisy
results, from the Error Explainer engine: exact up to 6 chip qubits, sampled above that.

## Results

Average miss, in percentage points. Every number is from circuits the model did not train on.

| Tested on | Standard formula (any error counts) | Formula with error tracking | Linear model | Neural network | Boosted trees | Trees on top of tracking | Q-OS predictor |
|---|---:|---:|---:|---:|---:|---:|---:|
| New circuits | 4.10 | 1.91 | 0.87 | 0.52 | 0.35 | 0.72 | **0.34** |
| New circuit families | 4.20 | 1.84 | 1.41 | 1.55 | 1.69 | 1.50 | **1.63** |
| Bigger circuits (trained up to 8 qubits, tested on 9 to 12) | 6.10 | 1.15 | 1.41 | 0.77 | 0.58 | 0.61 | **0.54** |
| New chip | 4.20 | 1.84 | 0.94 | 0.83 | 0.43 | 0.72 | **0.42** |

![Predicted against simulated error](accuracy.png)

- "New circuit families" is the hardest test and the fairest guide for a circuit of your own: each family is predicted
  by a model that never saw it.
- "New circuits" is the easiest. Those circuits come from families the model knows.
- The likely range is set on unseen families. It held the true value 90% of the time on non-Clifford circuits.
- For Clifford GHZ states of 20, 40 and 80 qubits, predictions were within 1 point of an independent fault sampler.

## Limits

- **Labels are simulated.** Nothing here has been compared with a real chip yet. Drift, crosstalk and leakage are not
  in the calibration data, so real runs are usually worse. Q-OS adjusts its predictions using your finished IBM jobs.
- **Grover-style circuits** are the weak spot, with an average miss of about 5 points when the family is left out.
- Trees stacked on the tracker did slightly better on unseen families (1.50) but worse on the other tests.
- Non-Clifford circuits above 12 qubits are outside the training range. The app says so when it happens.

## Run it again

    pip install numpy scikit-learn matplotlib
    python3 ml/train.py --families          # about 3 minutes, uses data.jsonl.gz
    node ml/generate.js 1 3900 new.jsonl    # make fresh data, about 12 minutes
    python3 build.py                        # put the new model into the app
