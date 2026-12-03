#!/usr/bin/env python3
"""D11 lab: run the three tests against the clean ALU and each of its four bugs, and
show who caught each bug: the scoreboard (wrong values), the assertions (broken
interface rules), both, or nobody.

usage (from the lab folder): python3 scripts/bug_matrix.py [--n 500] [--seed 1]
or simply: make bugs
"""
import argparse, re, subprocess

BUGS = {
    "": "no bug (must all pass)",
    "1": "SUB a == b sets borrow",
    "2": "0x80 + 0x80 misses overflow",
    "3": "out_valid one cycle late after SAR",
    "4": "y changes while out_valid is 0",
}
TESTS = ["rand", "corner", "closure"]


def run(bug, test, n, seed):
    cmd = ["make", "-s", "--no-print-directory", "sim", f"BUG={bug}", f"TEST={test}", f"N={n}", f"SEED={seed}"]
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    if re.search(r"^PASS", out, re.M):
        return "pass"
    sb = re.search(r"scoreboard errors: (\d+)", out)
    sva = re.search(r"assertion failures: (\d+)", out)
    if not sb or not sva:
        return "error"
    s, a = int(sb.group(1)), int(sva.group(1))
    return f"SB {s}, SVA {a}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=500)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    w = 18
    print(f"bug matrix: N={a.n}, seed {a.seed}. 'SB n, SVA m' = n scoreboard errors, m assertion failures; 'pass' = escaped")
    print(f"{'':42}" + "".join(f"{t:>{w}}" for t in TESTS))
    for bug, what in BUGS.items():
        name = f"BUG_{bug} {what}" if bug else what
        print(f"{name:42}" + "".join(f"{run(bug, t, a.n, a.seed):>{w}}" for t in TESTS), flush=True)


if __name__ == "__main__":
    main()
