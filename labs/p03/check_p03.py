#!/usr/bin/env python3
"""P03 lab checker: runs bitstr.py and portinfo.py with several inputs and compares what they print.

usage (in the lab folder):   python3 check_p03.py            checks your programs
                             python3 check_p03.py solution   checks the reference solutions
"""
import subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
PROMPTS = ["Number (0-255)? ", "Port line? "]
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))


def run(script, answer):
    p = subprocess.run([sys.executable, str(FOLDER / script)], input=answer + "\n", capture_output=True, text=True, timeout=10)
    out = p.stdout
    for pr in PROMPTS:
        out = out.replace(pr, "")
    return out.rstrip("\n").splitlines(), p.stderr.strip()


def expect_bits(n):
    b = format(n, "08b")
    return [f"decimal : {n}", f"binary  : {b}", f"hex     : {n:02X}", f"reversed: {b[::-1]}",
            f"high nibble: {b[:4]}", f"low nibble : {b[4:]}", f"ones    : {b.count('1')}"]


def expect_port(name, direction, msb, lsb):
    return [f"{name:<12} {direction:<6} {msb - lsb + 1:>3} bits  [{msb}:{lsb}]"]


def compare(name, got, err, want):
    if err:
        check(name, False, err.splitlines()[-1])
        return
    bad = [f"expected {w!r}\n        got {g!r}" for w, g in zip(want, got + [""] * len(want)) if w != g]
    if len(got) > len(want):
        bad.append(f"extra lines: {got[len(want):]!r}")
    check(name, not bad, "\n      ".join(bad[:3]))


for n in [11, 165, 0, 255, 96]:
    got, err = run("bitstr.py", str(n))
    compare(f"bitstr.py for {n}", got, err, expect_bits(n))

PORTS = [("    output reg  [15:0] rdata,", "rdata", "output", 15, 0),
         ("input wire [7:0] data_in ,", "data_in", "input", 7, 0),
         ("  input logic [3:0]   sel ;", "sel", "input", 3, 0),
         ("output [11:4] field", "field", "output", 11, 4)]
for line, name, direction, msb, lsb in PORTS:
    got, err = run("portinfo.py", line)
    compare(f"portinfo.py for {line.strip()!r}", got, err, expect_port(name, direction, msb, lsb))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
