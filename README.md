# Q-OS

A desktop system for quantum computing. Build a circuit, run it on a simulated or real IBM quantum chip, predict how
noisy the result will be, and find out which part of the chip caused the errors.

![Error Explainer](docs/explainer.png)

It runs in your browser on top of Windows, macOS or Linux, with a small Node.js kernel behind it. There are no packages
to install.

## Start

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Windows: double-click `start-windows.bat`. macOS or Linux: run `sh start-mac-linux.sh`.
3. Your browser opens http://localhost:7070. Create the first account.

Keep the terminal window open while you use Q-OS.

## What makes it different

**Error Explainer: why was my result wrong?** It replays the exact program the chip ran, then removes one error source
at a time. What disappears tells you how much each link, gate, reading or wait was to blame. It then tests fixes, such
as better qubits, before suggesting them. In tests that broke a random part of the chip, it named the right part 60
times out of 60 when given the broken part's error rate.

**Noise Predictor: how wrong will it be?** It tracks which errors can reach the bits you measure, then corrects the
estimate with a small trained model. It takes milliseconds, also far beyond 12 qubits. Average miss in percentage points:

| Tested on | Standard formula | Q-OS |
|---|---:|---:|
| New circuits | 4.1 | **0.3** |
| New circuit families | 4.2 | **1.6** |
| Bigger circuits (trained up to 8 qubits, tested on 9 to 12) | 6.1 | **0.5** |
| New chip | 4.2 | **0.4** |

These compare with simulation, not a real chip. [Method, data and limits](ml/README.md).

![Noise Predictor](docs/predictor.png)

**Circuits from plain English.** Type "add 3 and 5", "find 5 among 16" or "h on q0, then cnot q0 to q1". This is a
rule-based reader, not a language model: it works offline, refuses what it doesn't understand, and checks each goal in
the simulator before loading it.

![Composer](docs/composer.png)

## Also inside

- **Composer** with a circuit diagram and OpenQASM 3 side by side, plus Qiskit export
- **Labs** for algorithms, variational methods, dynamics, device noise, error correction and operators
- **Notebook, Terminal, Files, Jobs, Monitor**, user accounts and a job scheduler
- **IBM Quantum** driver that compiles to native gates and asks before it sends each job
- **Learn mode** with six simple apps for people new to quantum computing

## Connect to a real quantum computer

1. Create a free account at https://quantum.cloud.ibm.com and an instance on the Open Plan.
2. Create an API key on the dashboard.
3. In Q-OS, open Quantum Cloud, paste the key and press Connect.

Your key is encrypted with your Q-OS password and stays on your computer. Never put it in this repository.
Paid IBM plans charge for processor time.

## In the Terminal

    predict Circuits/ghz-40.qasm
    run Circuits/bell.qasm --device heron-sim --shots 2000
    result 1
    explain 1

## How it is built

    app/       Ready to run: kernel (qos.js), desktop (q-os.html), chip data
    src/       Desktop, apps, simulator and analysis engines, in plain JavaScript
    kernel/    Users, files, processes, scheduler and the IBM driver
    ml/        Training data, training script, model and report
    tests/     Engine, kernel and browser tests

    Apps  ->  system calls  ->  kernel  ->  scheduler  ->  simulator, chip simulators or IBM Quantum

After changing `src/`, `kernel/` or the model, run `python3 build.py`.

## Tests

    npm test              # engines (Node only), and the kernel if Python has qiskit and qiskit-ibm-runtime
    npm run test:all      # also the browser tests, which need Playwright and Node 20

The kernel tests talk to a stand-in IBM server built on Qiskit, not to IBM.

## Limits

- It is a desktop on top of your computer, not a replacement for Windows or Linux.
- **It has not yet been run against a real IBM processor.** The driver is tested against the stand-in server.
- The local simulator holds 16 qubits. The Error Explainer handles up to 12 chip qubits.
- It knows only what a chip's calibration data shows. Drift and crosstalk appear as unexplained error.
- The kernel accepts connections only from this computer. Don't expose its port to a network.

## Settings

`QOS_PORT` (default 7070), `QOS_HOME` (data folder, default `.q-os` in your user folder), `QOS_NO_OPEN=1` (don't open
the browser).

## Licence

MIT, see [LICENSE](LICENSE). Chip data and fonts have their own licences, see [THIRD-PARTY.txt](THIRD-PARTY.txt).
Q-OS is independent and not affiliated with or endorsed by IBM.
