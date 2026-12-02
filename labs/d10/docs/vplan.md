# Verification plan: sync_fifo (D10 lab)

| | |
|---|---|
| DUT | `rtl/sync_fifo.sv`, parameters DW = 8, AW = 3 (8 entries) |
| Level | IP (block) level: the FIFO on its own, all ports driven by the testbench |
| Specification | header of `rtl/sync_fifo.sv` (behaviour), D06 section 2 (design) |
| Reference model | `tests/fifo_model.py` (Python), `model_q` in `tb/tb_layered.sv` (SystemVerilog) |
| Simulators | Icarus Verilog 12, Verilator 5; cocotb 2.1 on Icarus |
| Sign-off criteria | every test passes on 10 seeds, every coverage item below is hit, 0 open bugs |

## 1. Features and checks

| ID | Feature (from the specification) | How it is checked | Where |
|---|---|---|---|
| F1 | `full` is 1 exactly when 8 entries are stored | compare with model every cycle | scoreboard |
| F2 | `empty` is 1 exactly when 0 entries are stored | compare with model every cycle | scoreboard |
| F3 | push while full is ignored (no entry lost or overwritten) | model refuses it; later data and count must match | scoreboard |
| F4 | pop while empty is ignored | model refuses it; count must stay 0 | scoreboard |
| F5 | push and pop together while full: pop accepted, push ignored | count goes 8 -> 7 | scoreboard |
| F6 | push and pop together while empty: push accepted, pop ignored | count goes 0 -> 1 | scoreboard |
| F7 | push and pop together in between: both accepted, count unchanged | count and data | scoreboard |
| F8 | data comes out in order, unchanged, across pointer wrap-around | every popped value against the model | scoreboard |
| F9 | `count` = number of entries, 0 to 8 | compare with model every cycle | scoreboard |
| F10 | reset empties the FIFO | first cycle after reset: empty = 1, count = 0 | scoreboard |

## 2. Tests

| Test | Kind | Targets | Command |
|---|---|---|---|
| basic, directed vectors | directed, from a file | F1-F4, F7-F10 | `make basic` |
| basic, random vectors | random (500 cycles, seed 1), from a file | all | `make basic VEC=vectors/random.vec` |
| layered, directed | directed | F1-F4, F7-F10 | `make layered TEST=directed` |
| layered, random | random, 50 % push, 50 % pop | all | `make layered TEST=random SEED=n` |
| layered, biased | random in fill / drain / balanced phases | all, F1-F6 often | `make layered TEST=biased SEED=n` |
| cocotb | the three layered tests in Python | all | `make cocotb` |

## 3. Coverage items

Each item must be hit at least once in the regression (the layered testbenches print the count).
F1 full, F2 empty, F3 push while full, F4 pop while empty, F5 push + pop while full,
F6 push + pop while empty, F7 push + pop in between, F8 at least one wrap-around.

## 4. Status

| Item | Status |
|---|---|
| Regression (`make regress`, 20 runs) | pass |
| Coverage F1-F8 | all hit by random and biased; directed misses F5 and F6 |
| Bug-injection check (`make bugs`) | all four injected bugs are caught by at least one test |
