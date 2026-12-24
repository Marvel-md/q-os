# Q-OS

A desktop system for quantum computing. It runs on top of Windows, macOS or Linux and connects your
computer to IBM's quantum processors.

## Start

1. Install Node.js 18 or later from https://nodejs.org
2. Windows: double-click `start-windows.bat`. macOS or Linux: run `sh start-mac-linux.sh`
3. Your browser opens http://localhost:7070. Create the first account.

Keep the black window open while you use Q-OS. There is nothing else to install.

## Connect to a real quantum computer

1. Create a free account at https://quantum.cloud.ibm.com
2. Create an instance on the Open Plan
3. Create an API key on the dashboard
4. In Q-OS, open Quantum Cloud, paste the key and press Connect

Q-OS shows the size of each job and your plan, and asks before it sends anything to IBM.
Paid IBM plans charge for processor time.

## Try it in the Terminal

    devices
    run Circuits/bell.qasm --device heron-sim --shots 2000
    jobs
    result 1
    compile Circuits/ghz-40.qasm --device heron-sim

## How it is built

    q-os.html      Desktop, apps and labs (also opens by itself, without the kernel features)
    qos.js         Kernel: users, files, processes, scheduler, IBM driver
    devices.json   Calibration snapshots of two IBM processors, for the chip simulators

    Apps  ->  system calls  ->  kernel  ->  scheduler  ->  device drivers
                                                           |- simulator (this computer)
                                                           |- heron-sim, nighthawk-sim
                                                           '- IBM Quantum REST API

Each local job runs in its own worker process with a memory limit and a 10-minute time limit.
Programs for a chip are compiled to its native gates (cz, rz, sx, x), placed on its best qubits,
and written as OpenQASM 3 with physical qubit names.

## Security

- The kernel only accepts connections from this computer.
- Passwords are stored as salted scrypt hashes. A forgotten password can't be recovered.
- Your IBM key is encrypted (AES-256-GCM) with a key made from your Q-OS password.
- Other Q-OS accounts can't open your files through Q-OS. Files are ordinary files in the
  `.q-os` folder of your computer account, so anyone who can use that account can read them.

## Settings (environment variables)

    QOS_PORT      Port, default 7070
    QOS_HOME      Data folder, default .q-os in your user folder
    QOS_NO_OPEN   Set to 1 to stop the browser opening by itself

## Limits

- This is not a replacement for Windows or Linux. It has no hardware drivers or boot loader.
- Local simulation holds 16 qubits. Larger programs need a real processor.
- The chip simulators leave out errors on idle qubits, so real results are usually worse.
- Circuits with if-statements depend on the IBM processor supporting them.
