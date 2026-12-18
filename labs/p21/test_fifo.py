"""P21. Drive the D10 FIFO, predict each edge and check the settled result."""
import os
from random import Random

import cocotb
from cocotb.clock import Clock
from cocotb.triggers import FallingEdge, ReadOnly, RisingEdge

if os.getenv("SOLUTION") == "1":
    from solution.model import Fifo
else:
    from model import Fifo


DEPTH = 8
OPS = ("idle", "push", "pop", "both")
GOALS = {(state, op) for state in ("empty", "middle", "full") for op in OPS}


def directed():
    # Visit each request in each occupancy class, starting and ending empty.
    yield from ("idle", "pop", "both", "idle", "both", "pop", "push")
    yield from ["push"] * (DEPTH - 1)
    yield from ("idle", "push", "both", "push", "pop")
    yield from ["pop"] * (DEPTH - 1)


def compare(dut, model, context):
    count, empty, full, head = model.snapshot()
    for name, expected in (("count", count), ("empty", empty), ("full", full), ("rdata", head)):
        if expected is None:
            continue  # rdata may be unknown on an empty FIFO
        value = getattr(dut, name).value
        assert value.is_resolvable, f"{context} {name} unresolved: {value}"
        assert int(value) == expected, f"{context} {name} expected={int(expected)} got={int(value)}"


@cocotb.test()
async def verify_fifo(dut):
    seed = int(os.getenv("SEED", "7"))
    n = int(os.getenv("N", "100"))
    assert n >= 0, "N must be nonnegative"
    rng = Random(seed)
    model = Fifo(DEPTH)
    hits = set()
    dut.rst_n.value = dut.push.value = dut.pop.value = dut.wdata.value = 0
    cocotb.start_soon(Clock(dut.clk, 10, unit="ns").start())
    for _ in range(2):
        await RisingEdge(dut.clk)
    await ReadOnly()
    compare(dut, model, "reset")

    async def cycle(i, op, data):
        push = op in ("push", "both")
        pop = op in ("pop", "both")
        await FallingEdge(dut.clk)
        dut.rst_n.value = 1
        dut.push.value = int(push)
        dut.pop.value = int(pop)
        dut.wdata.value = data
        await ReadOnly()
        count, empty, full, _ = model.snapshot()
        context = f"seed={seed} edge={i} op={op} data={data:02X} before={count}"
        compare(dut, model, context + " pre")
        state = "empty" if empty else "full" if full else "middle"
        hits.add((state, op))
        await RisingEdge(dut.clk)
        model.step(push, pop, data)
        await ReadOnly()
        compare(dut, model, context + " post")

    for i in range(1, n + 1):
        await cycle(i, rng.choice(OPS), rng.randrange(256))
    dut._log.info("seed=%d random=%d coverage=%d/12", seed, n, len(hits))
    i = n
    while model.snapshot()[0]:
        i += 1
        await cycle(i, "pop", 0)
    for data, op in enumerate(directed(), 1):
        i += 1
        await cycle(i, op, data)
    assert hits == GOALS, f"missing {sorted(GOALS - hits)}"
    assert model.snapshot()[0] == 0
    dut._log.info("P21 PASS seed=%d edges=%d coverage=%d/12", seed, i, len(hits))
