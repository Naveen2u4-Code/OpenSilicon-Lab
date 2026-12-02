"""D10 lab, part 3: the same layered testbench in Python with cocotb (2.x).

    generator --Queue--> Driver --pins--> DUT --pins--> Monitor --Queue--> Scoreboard
                                                                              |
                                                                     FifoModel (fifo_model.py)

cocotb runs this Python next to an ordinary simulator (Icarus here). The DUT is the same
rtl/sync_fifo.sv; the testbench is Python, so the reference model is a deque, random
numbers come from Python's random module, and a test is an `async def` with @cocotb.test.

Run from the lab folder:  make cocotb              (all tests, clean DUT)
                          make cocotb BUG=3        (the same tests against bug 3)
                          make cocotb SEED=7 N=5000
"""
import os
import random
from collections import Counter

import cocotb
from cocotb.clock import Clock
from cocotb.queue import Queue
from cocotb.triggers import FallingEdge, ReadOnly, Timer

from fifo_model import FifoModel

DEPTH = 8


class Op:
    """Stimulus transaction: what to ask the FIFO for in one cycle."""
    __slots__ = ("push", "pop", "data")

    def __init__(self, push, pop, data=0):
        self.push, self.pop, self.data = push, pop, data


class Driver:
    """Turns Op transactions into pin values, one cycle each, at the falling edge."""

    def __init__(self, dut, q):
        self.dut, self.q = dut, q

    async def run(self):
        while True:
            await FallingEdge(self.dut.clk)
            if self.q.empty():
                self.dut.push.value = 0
                self.dut.pop.value = 0
            else:
                op = self.q.get_nowait()
                self.dut.push.value = op.push
                self.dut.pop.value = op.pop
                self.dut.wdata.value = op.data


class Monitor:
    """Records the pins once per cycle. It samples after the falling edge, in the
    read-only phase: by then the driver's inputs for the next rising edge are on the
    pins and the outputs show the state the DUT is in before that edge."""

    def __init__(self, dut, q):
        self.dut, self.q = dut, q

    async def run(self):
        d = self.dut
        while True:
            await FallingEdge(d.clk)
            await ReadOnly()
            empty = int(d.empty.value)
            self.q.put_nowait(dict(
                push=int(d.push.value), pop=int(d.pop.value), wdata=int(d.wdata.value),
                empty=empty, full=int(d.full.value), count=int(d.count.value),
                rdata=None if empty else int(d.rdata.value)))


class Scoreboard:
    """Compares every observation with the reference model; counts plan coverage."""

    def __init__(self, dut, q):
        self.log, self.q = dut._log, q
        self.model = FifoModel(depth=DEPTH)
        self.errors = self.checks = self.cycle = 0
        self.first_fail = None
        self.cov = Counter()

    def expect(self, what, got, exp):
        self.checks += 1
        if got != exp:
            self.errors += 1
            if self.first_fail is None:
                self.first_fail = self.cycle
            if self.errors <= 5:
                self.log.error("cycle %d %s: DUT %s, model %s", self.cycle, what, got, exp)

    def score(self, t):
        m = self.model
        self.cycle += 1
        occ = m.count
        self.expect("empty", t["empty"], int(m.empty))
        self.expect("full", t["full"], int(m.full))
        self.expect("count", t["count"], occ)
        if t["pop"] and not m.empty:
            self.expect("rdata", t["rdata"], m.head)
        m.step(t["push"], t["pop"], t["wdata"])
        c = self.cov
        c["F1 FIFO full"] += occ == DEPTH
        c["F2 FIFO empty"] += occ == 0
        c["F3 push while full (ignored)"] += t["push"] and not t["pop"] and occ == DEPTH
        c["F4 pop while empty (ignored)"] += t["pop"] and not t["push"] and occ == 0
        c["F5 push + pop while full"] += t["push"] and t["pop"] and occ == DEPTH
        c["F6 push + pop while empty"] += t["push"] and t["pop"] and occ == 0
        c["F7 push + pop in between"] += t["push"] and t["pop"] and 0 < occ < DEPTH

    async def run(self):
        while True:
            self.score(await self.q.get())

    def report(self, name):
        self.log.info("%s: %d cycles, %d checks, %d errors", name, self.cycle, self.checks, self.errors)
        for k in sorted(self.cov):
            self.log.info("  %-32s %6d  %s", k, self.cov[k], "hit" if self.cov[k] else "MISSED")
        if self.first_fail is not None:
            self.log.info("first mismatch at cycle %d", self.first_fail)


# ---------------------------------------------------------------- generators
def directed_ops():
    """The same list as the Verilog testbenches: fill, overflow, drain, underflow, then
    push and pop together at level 3."""
    ops, d = [], 0x10
    for _ in range(DEPTH):
        ops.append(Op(1, 0, d)); d += 1
    ops += [Op(1, 0, 0xEE), Op(0, 0)] + [Op(0, 1) for _ in range(DEPTH + 1)]
    for _ in range(3):
        ops.append(Op(1, 0, d)); d += 1
    for _ in range(4):
        ops.append(Op(1, 1, d)); d += 1
    return ops + [Op(0, 1) for _ in range(3)]


def random_ops(n, seed, ppush=0.5, ppop=0.5):
    rng = random.Random(seed)
    return [Op(int(rng.random() < ppush), int(rng.random() < ppop), rng.randrange(256)) for _ in range(n)]


def biased_ops(n, seed):
    """Phases of 200 cycles: fill-heavy, drain-heavy, balanced."""
    rng, ops = random.Random(seed), []
    for i in range(n):
        pp, pq = [(0.8, 0.2), (0.2, 0.8), (0.5, 0.5)][(i // 200) % 3]
        ops.append(Op(int(rng.random() < pp), int(rng.random() < pq), rng.randrange(256)))
    return ops


# ---------------------------------------------------------------- the test harness
async def run_test(dut, ops, name):
    cocotb.start_soon(Clock(dut.clk, 10, unit="ns").start())
    dut.rst_n.value = 0
    dut.push.value = 0
    dut.pop.value = 0
    dut.wdata.value = 0
    gen_q, mon_q = Queue(), Queue()
    await Timer(22, unit="ns")
    dut.rst_n.value = 1
    for op in ops:                      # the generator's whole test goes into the queue
        gen_q.put_nowait(op)
    sb = Scoreboard(dut, mon_q)
    cocotb.start_soon(Driver(dut, gen_q).run())
    cocotb.start_soon(Monitor(dut, mon_q).run())
    cocotb.start_soon(sb.run())
    while not gen_q.empty():
        await FallingEdge(dut.clk)
    for _ in range(3):
        await FallingEdge(dut.clk)
    await Timer(1, unit="ns")
    sb.report(name)
    assert sb.errors == 0, f"{sb.errors} mismatches, first at cycle {sb.first_fail}"


SEED = int(os.environ.get("SEED") or 1)
N = int(os.environ.get("N") or 2000)


@cocotb.test()
async def test_directed(dut):
    """Directed: the hand-written corner list."""
    await run_test(dut, directed_ops(), "directed")


@cocotb.test()
async def test_random(dut):
    """Random: 50 % push, 50 % pop, every cycle independent."""
    await run_test(dut, random_ops(N, SEED), f"random seed {SEED}")


@cocotb.test()
async def test_biased(dut):
    """Random with phases that push the FIFO to full and to empty."""
    await run_test(dut, biased_ops(N, SEED), f"biased seed {SEED}")
