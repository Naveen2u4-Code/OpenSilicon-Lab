#!/usr/bin/env python3
"""P04 lab checker: plays guess.py with set secrets and typed guesses, and runs truth.py for every gate.

usage (in the lab folder):   python3 check_p04.py            checks your programs
                             python3 check_p04.py solution   checks the reference solutions
"""
import os, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
PROMPTS = ["Guess? ", "Gate (and/or/xor/maj)? "]
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))


def run(script, answers, secret=None):
    env = dict(os.environ)
    if secret is not None:
        env["GUESS_SECRET"] = str(secret)
    try:
        p = subprocess.run([sys.executable, str(FOLDER / script)], input="".join(a + "\n" for a in answers),
                           capture_output=True, text=True, timeout=10, env=env)
    except subprocess.TimeoutExpired:
        return [], "the program was still running after 10 seconds: is a loop never ending?"
    out = p.stdout
    for pr in PROMPTS:
        out = out.replace(pr, "")
    err = p.stderr.strip()
    if "EOFError" in err:
        err = "the program asked for more input than the test typed: it should have stopped earlier\n" + err
    return out.rstrip("\n").splitlines(), err


def compare(name, got, err, want):
    if err:
        check(name, False, err.splitlines()[0] if err.startswith("the program") else err.splitlines()[-1])
        return
    bad = [f"line {i + 1}: expected {w!r}\n        got {g!r}" for i, (w, g) in enumerate(zip(want, got + [""] * len(want))) if w != g]
    if len(got) > len(want):
        bad.append(f"extra lines: {got[len(want):]!r}")
    check(name, not bad, "\n      ".join(bad[:3]))


# ---- guess.py: (secret, what the player types, what must be printed)
GAMES = [
    (42, ["50", "ten", "25", "42"], ["Too high", "Whole numbers only", "Too low", "Correct! 3 guesses"]),
    (7, ["7"], ["Correct! 1 guess"]),
    (63, ["50", "75", "62", "68", "65", "64", "1"], ["Too low", "Too high", "Too low", "Too high", "Too high", "Too high", "Too low", "Out of guesses. It was 63"]),
    (100, ["4.5", "", "1e3", "99", "100"], ["Whole numbers only", "Whole numbers only", "Whole numbers only", "Too low", "Correct! 2 guesses"]),
    (1, ["2", "2", "2", "2", "2", "2", "1"], ["Too high"] * 6 + ["Correct! 7 guesses"]),
]
for secret, typed, want in GAMES:
    got, err = run("guess.py", typed, secret)
    compare(f"guess.py, secret {secret}, typing {' '.join(t or '(empty)' for t in typed)}", got, err, want)


# ---- truth.py
def table(gate):
    rule = {"and": lambda n: n == 4, "or": lambda n: n >= 1, "xor": lambda n: n % 2 == 1, "maj": lambda n: n >= 3}[gate]
    rows, ones = ["a b c d | y", "--------+--"], 0
    for i in range(16):
        bits = [(i >> s) & 1 for s in (3, 2, 1, 0)]
        y = int(rule(sum(bits)))
        ones += y
        rows.append(" ".join(map(str, bits)) + f" | {y}")
    return rows + [f"ones: {ones}"]


for typed, gate in [("and", "and"), ("or", "or"), ("XOR", "xor"), ("maj", "maj")]:
    got, err = run("truth.py", [typed])
    compare(f"truth.py for {typed}", got, err, table(gate))
got, err = run("truth.py", ["nand"])
compare("truth.py for nand (unknown)", got, err, ["unknown gate: nand"])

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
