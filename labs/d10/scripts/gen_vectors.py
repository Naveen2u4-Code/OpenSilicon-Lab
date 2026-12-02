#!/usr/bin/env python3
"""D10 lab: write a vector file for tb_basic. Each line is one clock cycle:

    push pop wdata | exp_empty exp_full exp_count exp_rdata

The inputs are applied for that cycle; the expected values are the outputs the DUT must
show *before* that cycle's clock edge. exp_rdata is "--" when the FIFO is empty (rdata
is undefined then, so the testbench must not compare it). The expected values come from
the reference model in tests/fifo_model.py, so the testbench needs no model of its own.

usage: gen_vectors.py [--random N] [--seed S] [--depth D] -o vectors/directed.vec
"""
import argparse, os, random, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests"))
from fifo_model import FifoModel


def directed(depth):
    """Fill, overflow, drain, underflow, then simultaneous push/pop at three levels."""
    ops, d = [], 0x10
    for _ in range(depth):                      # fill: 8 pushes
        ops.append((1, 0, d)); d += 1
    ops.append((1, 0, 0xEE))                    # push while full: must be ignored
    ops.append((0, 0, 0))
    for _ in range(depth):                      # drain: 8 pops, data in order
        ops.append((0, 1, 0))
    ops.append((0, 1, 0))                       # pop while empty: must be ignored
    for _ in range(3):                          # three entries in
        ops.append((1, 0, d)); d += 1
    for _ in range(4):                          # push and pop together at level 3
        ops.append((1, 1, d)); d += 1
    for _ in range(3):
        ops.append((0, 1, 0))
    return ops


def rand_ops(n, seed):
    rng = random.Random(seed)
    return [(int(rng.random() < 0.5), int(rng.random() < 0.5), rng.randrange(256)) for _ in range(n)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--random", type=int, default=0, help="N random cycles instead of the directed list")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--depth", type=int, default=8)
    ap.add_argument("-o", "--out", required=True)
    a = ap.parse_args()
    ops = rand_ops(a.random, a.seed) if a.random else directed(a.depth)
    m = FifoModel(depth=a.depth)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    with open(a.out, "w", newline="\n") as f:
        kind = f"random, {a.random} cycles, seed {a.seed}" if a.random else "directed"
        f.write(f"# D10 FIFO vectors ({kind}), depth {a.depth}, from tests/fifo_model.py\n")
        f.write("# push pop wdata | empty full count rdata\n")
        for push, pop, wd in ops:
            h = "--" if m.head is None else f"{m.head:02x}"
            f.write(f"{push} {pop} {wd:02x} | {int(m.empty)} {int(m.full)} {m.count} {h}\n")
            m.step(push, pop, wd)
    print(f"{a.out}: {len(ops)} vectors ({kind})")


if __name__ == "__main__":
    main()
