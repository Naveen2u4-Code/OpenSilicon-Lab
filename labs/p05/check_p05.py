#!/usr/bin/env python3
"""P05 lab checker: calls every function in bitlib.py with many values, then runs gray_table.py.

usage (in the lab folder):   python3 check_p05.py            checks your programs
                             python3 check_p05.py solution   checks the reference solutions
"""
import contextlib, importlib.util, io, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))


# load bitlib.py from the folder being checked
spec = importlib.util.spec_from_file_location("bitlib", FOLDER / "bitlib.py")
lib = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(lib)
except Exception as e:
    print(f"FAIL  bitlib.py does not load: {type(e).__name__}: {e}")
    sys.exit(1)


def test(fname, cases):
    """cases: list of (args, kwargs, expected). Reports the first wrong answer, and any printing."""
    f = getattr(lib, fname, None)
    if f is None:
        check(fname, False, f"bitlib.py has no function called {fname}")
        return
    printed = io.StringIO()
    for args, kw, want in cases:
        call = f"{fname}({', '.join([repr(a) for a in args] + [f'{k}={v!r}' for k, v in kw.items()])})"
        try:
            with contextlib.redirect_stdout(printed):
                got = f(*args, **kw)
        except Exception as e:
            check(fname, False, f"{call} stopped with {type(e).__name__}: {e}")
            return
        if got != want or type(got) is not type(want):
            extra = "  (None means the function has no return, or returned nothing)" if got is None else ""
            check(fname, False, f"{call} returned {got!r}, expected {want!r}{extra}")
            return
    if printed.getvalue():
        check(fname, False, f"{fname} printed {printed.getvalue()[:40]!r}: it should only return its answer")
        return
    check(f"{fname} ({len(cases)} cases)", True)


def ones(x):
    return bin(x).count("1")


test("count_ones", [((x,), {}, ones(x)) for x in range(300)])
test("parity", [((x,), {}, ones(x) % 2) for x in range(1024)])
test("gray", [((x,), {}, x ^ (x >> 1)) for x in range(1024)])
test("gray_to_bin", [((x ^ (x >> 1),), {}, x) for x in range(1024)])
test("to_twos", [((v,), {}, v % 256) for v in range(-128, 128)] + [((v, 4), {}, v % 16) for v in range(-8, 8)]
     + [((v,), {"bits": 16}, v % 65536) for v in (-32768, -1, 0, 1, 1234, 32767)])
test("from_twos", [((c,), {}, c - 256 if c >= 128 else c) for c in range(256)] + [((c, 4), {}, c - 16 if c >= 8 else c) for c in range(16)]
     + [((c,), {"bits": 12}, c - 4096 if c >= 2048 else c) for c in (0, 1, 2047, 2048, 4095)])
test("fmt_bin", [((x,), {}, format(x, "08b")) for x in range(256)] + [((x, 3), {}, format(x, "03b")) for x in range(8)]
     + [((5,), {"bits": 12}, "000000000101")])

missing = [n for n in ("count_ones", "parity", "gray", "gray_to_bin", "to_twos", "from_twos", "fmt_bin")
           if not (getattr(lib, n, None) and (getattr(lib, n).__doc__ or "").strip())]
check("every function has a docstring", not missing, f"no docstring: {', '.join(missing)}")


# gray_table.py, run in the folder being checked so that "from bitlib import ..." finds that folder's bitlib.py
def table(bits):
    return [f"{n:>3}  {n:0{bits}b}  {n ^ (n >> 1):0{bits}b}  {ones(n) % 2}" for n in range(2 ** bits)]


for bits in (3, 1, 5):
    try:
        p = subprocess.run([sys.executable, "gray_table.py"], cwd=FOLDER, input=f"{bits}\n", capture_output=True, text=True, timeout=10)
        got = p.stdout.replace("Bits (1-8)? ", "").rstrip("\n").splitlines()[1:]
        err = p.stderr.strip()
    except subprocess.TimeoutExpired:
        got, err = [], "still running after 10 seconds"
    want = table(bits)
    if err:
        check(f"gray_table.py for {bits} bits", False, err.splitlines()[-1])
    else:
        bad = [f"row {i}: expected {w!r}, got {g!r}" for i, (w, g) in enumerate(zip(want, got + [""] * len(want))) if w != g]
        if len(got) > len(want):
            bad.append(f"extra lines: {got[len(want):][:2]!r}")
        check(f"gray_table.py for {bits} bits", not bad, "\n      ".join(bad[:2]))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
