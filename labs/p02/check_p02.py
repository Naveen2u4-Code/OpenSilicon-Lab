#!/usr/bin/env python3
"""P02 lab checker: runs units.py and regfield.py with several inputs and compares what they print.

usage (in the lab folder):   python3 check_p02.py            checks your programs
                             python3 check_p02.py solution   checks the reference solutions
"""
import subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
PROMPTS = ["Clock frequency in MHz? ", "Status register (hex)? "]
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
    return out.strip().splitlines(), p.stderr.strip()


def expect_units(f):
    return [f"Period: {round(1000 / f, 3)} ns", f"Half period: {round(1000 / f / 2, 3)} ns",
            f"Cycles in 1 ms: {round(f * 1000)}", f"Data rate at 32 bits per cycle: {round(32 * f * 1e6 / 1e9, 3)} Gbit/s"]


def expect_reg(r):
    return [f"version: {(r >> 12) & 0xF}", f"count: {(r >> 4) & 0xFF}", f"error: {(r >> 3) & 1}",
            f"mode: {r & 7}", f"with error cleared: {hex(r & ~8)}"]


def compare(name, got, err, want):
    if err:
        check(name, False, err.splitlines()[-1])
        return
    bad = [f"expected {w!r}, got {g!r}" for w, g in zip(want, got + [""] * len(want)) if w != g]
    check(name, not bad, "\n      ".join(bad[:3]))


for f in ["250", "133.33", "1"]:
    got, err = run("units.py", f)
    compare(f"units.py at {f} MHz", got, err, expect_units(float(f)))

for r in ["0x5A3C", "0xFFFF", "0x0001", "9c2e"]:
    got, err = run("regfield.py", r)
    compare(f"regfield.py for {r}", got, err, expect_reg(int(r, 16)))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
