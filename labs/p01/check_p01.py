#!/usr/bin/env python3
"""P01 lab checker: runs hello.py and chip_card.py and compares what they print.

usage (in the lab folder):   python3 check_p01.py            checks your chip_card.py
                             python3 check_p01.py solution   checks the reference solution
"""
import subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
target = HERE / ("solution" if "solution" in sys.argv[1:] else "") / "chip_card.py"
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))


def run(script, answers=""):
    p = subprocess.run([sys.executable, str(script)], input=answers, capture_output=True, text=True, timeout=10)
    return p.stdout, p.stderr


def card(answers):
    """The card lines a correct program prints for these four answers."""
    n, node, w, h = answers
    return ["=== Chip card ===", f"Name : {n}", f"Node : {node}", f"Die  : {w} mm x {h} mm", "Ready for tape-out review."]


out, err = run(HERE / "hello.py")
check("hello.py prints: hello, silicon", out.strip() == "hello, silicon", f"it printed: {out.strip()!r} {err.strip()}")

for answers in (["riscv_mini", "sky130", "2.92", "3.52"], ["uart_tx", "gf180mcu", "0.50", "0.75"]):
    out, err = run(target, "\n".join(answers) + "\n")
    if err:
        check(f"{target.name} runs for {answers[0]}", False, err.strip().splitlines()[-1])
        continue
    got = out.split("=== Chip card ===", 1)
    got = ("=== Chip card ===" + got[1]).strip().splitlines() if len(got) == 2 else []
    want = card(answers)
    check(f"{target.name}: card for {answers[0]} has the right lines", got == want,
          "expected:\n        " + "\n        ".join(want) + "\n      got:\n        " + ("\n        ".join(got) or "(no '=== Chip card ===' line)"))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
