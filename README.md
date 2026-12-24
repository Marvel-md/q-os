<p align="center"><img src="docs/banner.png" alt="Q-OS. Run quantum circuits. Know how wrong they'll be. Find out why. Beside the title is a map of all 156 qubits of the IBM Kingston chip, coloured by measurement error."></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-4336a8" alt="MIT licence"></a>
  <img src="https://img.shields.io/badge/node-18%2B-0b7a5c" alt="Node 18 or later">
  <img src="https://img.shields.io/badge/npm_packages-none-b56a00" alt="No npm packages">
  <img src="https://img.shields.io/badge/OpenQASM-3-12304a" alt="OpenQASM 3">
</p>

<p align="center">
  <a href="#start">Start</a> &nbsp;|&nbsp;
  <a href="#three-ideas-at-its-heart">Main ideas</a> &nbsp;|&nbsp;
  <a href="#a-look-around">Gallery</a> &nbsp;|&nbsp;
  <a href="#use-a-real-quantum-computer">Real hardware</a> &nbsp;|&nbsp;
  <a href="#how-it-is-built">How it is built</a> &nbsp;|&nbsp;
  <a href="#limits">Limits</a>
</p>

Quantum computers make mistakes, and most tools leave you to guess how many and why. Q-OS is a desktop for quantum
computing that answers both questions. It runs in your browser on Windows, macOS or Linux, on top of a small kernel
written in plain Node.js.

![Animated demo: typing "make 5 qubits agree" builds a circuit, which is run, checked in the Noise Predictor and then in the Error Explainer](docs/demo.gif)

## Start

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Get the code:

   ```sh
   git clone https://github.com/Marvel-md/q-os.git
   cd q-os
   ```

3. Start it. On macOS or Linux, run `sh start-mac-linux.sh`. On Windows, double-click `start-windows.bat`.
4. Your browser opens http://localhost:7070. Create the first account.

There is nothing else to install. Keep the terminal window open while you use Q-OS.

## From an idea to an explanation

![Five steps. Describe: type what you want. Compile: Q-OS picks the best qubits. Predict: about 3.7% of shots should be wrong. Run: 4.0% of 4,000 shots came back wrong. Explain: the biggest cause was reading qubit 149.](docs/steps.png)

## Three ideas at its heart

### 1. Error Explainer: why was my result wrong?

It replays the exact program the chip ran, then switches off one source of error at a time. Whatever disappears from
the result shows how much each link, gate, reading or wait was to blame. Then it tests fixes, such as better qubits,
before suggesting them.

To check it, I broke a random part of a simulated chip 60 times. Given the broken part's error rate, it named the right
part all 60 times.

![Error Explainer showing that reading qubit 149 caused 24% of the error, with a map of the qubits involved](docs/explainer.png)

### 2. Noise Predictor: how wrong will it be?

The standard formula assumes that any error ruins a shot. Often it doesn't:

![The same bit flip in two places. Early in the circuit it changes nothing. Late in the circuit it makes every result wrong.](docs/idea.png)

Q-OS works backwards through the program to find which errors can reach the bits you measure. For circuits built only
from Clifford gates, that is close to exact at any size. For the rest, a small model of 260 decision trees corrects the
estimate. It takes milliseconds.

![Average miss in percentage points, standard formula against Q-OS. Familiar types 4.1 and 0.3. Unseen types 4.2 and 1.6. Bigger circuits 6.1 and 0.5. Unseen chip 4.2 and 0.4.](docs/results.png)

The [full report](ml/README.md) covers the data, the other models tried and where it fails. Grover search is its weakest
spot.

### 3. Circuits from plain English

| Type this | Get this |
|---|---|
| `make 5 qubits agree` | A GHZ state |
| `find 5 among 16` | Grover's search for 0101 |
| `add 3 and 5` | A quantum adder that answers 8 |
| `hidden string 10110` | Bernstein–Vazirani |
| `h on q0, then cnot q0 to q1, then measure all` | Exactly those steps |

It is a set of rules, not a language model. It works offline, says so when it doesn't understand, and checks goals like
the first four in the simulator before loading them.

![Composer with the circuit for adding 3 and 5, and its OpenQASM 3 code beside it](docs/composer.png)

## A look around

<table>
  <tr>
    <td width="50%"><img src="docs/error-correction.png" alt="Error correction lab with logical error curves for three code sizes"><br><b>Error Correction.</b> Find the point where bigger codes start to help.</td>
    <td width="50%"><img src="docs/variational.png" alt="Variational lab converging on the ground state energy of hydrogen"><br><b>Variational.</b> Find the ground-state energy of a hydrogen molecule.</td>
  </tr>
  <tr>
    <td><img src="docs/dynamics.png" alt="Dynamics lab with magnetisation over time and a heat map of six spins"><br><b>Dynamics.</b> Watch a chain of tiny magnets evolve.</td>
    <td><img src="docs/algorithms.png" alt="Algorithm library showing a Grover search circuit"><br><b>Algorithms.</b> 17 ready-made circuits, from Bell pairs to Shor's algorithm for 15.</td>
  </tr>
  <tr>
    <td><img src="docs/playground.png" alt="Quantum Playground with three gold coins"><br><b>Learn mode.</b> Qubits as coins, for people new to the subject.</td>
    <td><img src="docs/terminal.png" alt="Terminal predicting the noise of a 40-qubit circuit"><br><b>Terminal.</b> Predict a 40-qubit circuit from the command line.</td>
  </tr>
</table>

Also inside: a Notebook, Device and Operators labs, Files, Jobs, a system Monitor, user accounts and Qiskit export.

## Use a real quantum computer

1. Create a free account at https://quantum.cloud.ibm.com, and an instance on the Open Plan.
2. Create an API key on the dashboard.
3. In Q-OS, open Quantum Cloud, paste the key and press Connect.

Q-OS compiles your circuit for the chip, shows the predicted noise, and asks before it sends each job. After your jobs
finish, it uses them to adjust its predictions for that chip.

Your key is encrypted with your Q-OS password and stays on your computer. Never put it in this repository. Paid IBM
plans charge for processor time.

## From the Terminal and Notebook

```sh
predict Circuits/ghz-40.qasm                        # how noisy will it be?
run Circuits/bell.qasm --device heron-sim --shots 2000
result 1                                            # show the counts
explain 1                                           # what caused the errors?
```

```js
const c = await describe('make 5 qubits agree');
const r = await predict(c, 'heron-sim');
print('Wrong shots:', r.D);
```

## How it is built

```mermaid
flowchart TD
  A["Apps: Composer, Labs, Notebook, Terminal"] --> B["Error Explainer and Noise Predictor"]
  A -->|system calls| K["Kernel: users, files, processes"]
  K --> S["Job scheduler"]
  S --> L["Simulator"]
  S --> C["Simulated IBM chips"]
  S --> I["IBM Quantum driver"]
  I --> Q["Real quantum computer"]
```

| Folder | What is in it |
|---|---|
| `app/` | The ready-to-run build |
| `src/` | Desktop, apps, simulator and analysis engines |
| `kernel/` | Users, files, scheduler and the IBM driver |
| `ml/` | Training data, training script, model and report |
| `tests/` | Engine, kernel and browser tests |

After changing `src/`, `kernel/` or the model, run `python3 build.py`.

### Tests

```sh
npm test            # engines and kernel
npm run test:all    # adds the browser tests
```

The engine tests need only Node. The kernel tests also need Python with `qiskit` and `qiskit-ibm-runtime`, and the
browser tests need Playwright and Node 20.

The kernel tests use a stand-in IBM server built on Qiskit, not IBM itself.

### Settings

| Variable | Purpose | Default |
|---|---|---|
| `QOS_PORT` | Port to use | `7070` |
| `QOS_HOME` | Where your data is kept | `.q-os` in your user folder |
| `QOS_NO_OPEN=1` | Don't open the browser | Off |

## Limits

- **It hasn't run on a real IBM processor yet.** Every accuracy number here comes from simulation. Real runs are usually
  noisier, because calibration data misses things such as drift and crosstalk.
- It runs on top of your operating system. It doesn't replace Windows, macOS or Linux.
- The local simulator holds up to 16 qubits, and the Error Explainer up to 12.
- For non-Clifford circuits above 12 qubits, the Noise Predictor is only a rough guide. It says so when that happens.
- The kernel accepts connections only from your own computer. Don't expose its port to a network.

## What's next

- [ ] Run GHZ circuits on a real IBM chip and publish predicted against measured error
- [ ] Improve predictions for Grover-style circuits
- [ ] Train on more chips

## Licence

[MIT](LICENSE). The chip data and fonts have their own licences, listed in [THIRD-PARTY.txt](THIRD-PARTY.txt). Q-OS is
independent, and is not affiliated with or endorsed by IBM.
