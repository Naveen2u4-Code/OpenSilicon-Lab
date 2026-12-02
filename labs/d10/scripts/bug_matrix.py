#!/usr/bin/env python3
"""D10 lab: run every test against the clean FIFO and each of its four bugs, and print
which test finds which bug, and after how many cycles.

usage (from the lab folder): python3 scripts/bug_matrix.py [--sim icarus|verilator]
or simply: make bugs
"""
import argparse, re, subprocess

BUGS = {
    "": "no bug (must all pass)",
    "1": "full raised one entry early",
    "2": "count reads 0 when full",
    "3": "pop on empty accepted with a push",
    "4": "push on full accepted with a pop",
}
TESTS = [
    ("basic", "dir. vec", ["basic", "VEC=vectors/directed.vec"]),
    ("basic", "rand. vec", ["basic", "VEC=vectors/random.vec"]),
    ("layered", "directed", ["layered", "TEST=directed"]),
    ("layered", "rand 50/50", ["layered", "TEST=random"]),
    ("layered", "biased", ["layered", "TEST=biased"]),
    ("layered", "rand 30/70", ["layered", "TEST=random", "ARGS=+PPUSH=30 +PPOP=70"]),
]


def run(sim, bug, args):
    cmd = ["make", "-s", "--no-print-directory", f"SIM={sim}", f"BUG={bug}"] + args
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    if re.search(r"^PASS", out, re.M):
        return "pass"
    m = re.search(r"first mismatch at cycle (\d+)", out) or re.search(r"FAIL vector (\d+)", out)
    return f"FAIL @{m.group(1)}" if m else "FAIL (?)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sim", default="icarus")
    a = ap.parse_args()
    subprocess.run(["make", "-s", "vectors"], capture_output=True)
    w = 12
    print(f"bug matrix ({a.sim}): 'FAIL @n' = the test caught the bug at cycle/vector n; 'pass' = the bug escaped")
    print(f"{'testbench':40}" + "".join(f"{t[0]:>{w}}" for t in TESTS))
    print(f"{'test':40}" + "".join(f"{t[1]:>{w}}" for t in TESTS))
    for bug, what in BUGS.items():
        name = f"BUG_{bug} {what}" if bug else what
        row = [run(a.sim, bug, args) for _, _, args in TESTS]
        print(f"{name:40}" + "".join(f"{r:>{w}}" for r in row), flush=True)


if __name__ == "__main__":
    main()
