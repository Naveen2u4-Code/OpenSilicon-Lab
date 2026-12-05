#!/usr/bin/env python3
"""P06 lab checker: calls every function in stats.py with many lists, checks that none of them changes
the list it was given, then runs report.py and compares its output line by line.

usage (in the lab folder):   python3 check_p06.py            checks your programs
                             python3 check_p06.py solution   checks the reference solutions
"""
import contextlib, copy, importlib.util, io, random, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))


def load(name):
    spec = importlib.util.spec_from_file_location(name, FOLDER / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


try:
    lib = load("stats")
except Exception as e:
    print(f"FAIL  stats.py does not load: {type(e).__name__}: {e}")
    sys.exit(1)


# reference answers, written independently of the reference solution
def r_median(xs):
    s = sorted(xs)
    n = len(s)
    return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2


def r_fastest(xs, n=3):
    return [i for _, i in sorted(zip(xs, range(len(xs))))][:n]


def r_outliers(xs, tol=0.15):
    m = r_median(xs)
    return [i for i in range(len(xs)) if abs(xs[i] - m) > tol * m]


def r_hist(xs, lo, width, bins):
    return [sum(1 for x in xs if lo + k * width <= x < lo + (k + 1) * width) for k in range(bins)]


def close(a, b):
    if isinstance(a, (list, tuple)) and isinstance(b, (list, tuple)):
        return type(a) is type(b) and len(a) == len(b) and all(close(x, y) for x, y in zip(a, b))
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        return abs(a - b) <= 1e-9 * max(1, abs(b))
    return a == b


def test(fname, cases):
    """cases: list of (args, expected). Reports the first wrong answer, any printing, and any change to the list."""
    f = getattr(lib, fname, None)
    if f is None:
        check(fname, False, f"stats.py has no function called {fname}")
        return
    printed = io.StringIO()
    for args, want in cases:
        before = copy.deepcopy(args)
        call = f"{fname}({', '.join(repr(a) for a in args)})"
        try:
            with contextlib.redirect_stdout(printed):
                got = f(*args)
        except Exception as e:
            check(fname, False, f"{call} stopped with {type(e).__name__}: {e}")
            return
        if args != before:
            check(fname, False, f"{fname}() changed the list it was given: it was {before[0]!r}, afterwards {args[0]!r}. Work on a copy (sorted(xs), not xs.sort()).")
            return
        if not close(got, want):
            extra = "  (None means the function has no return, or returned nothing)" if got is None else ""
            check(fname, False, f"{call} returned {got!r}, expected {want!r}{extra}")
            return
    if printed.getvalue():
        check(fname, False, f"{fname} printed {printed.getvalue()[:40]!r}: it should only return its answer")
        return
    check(f"{fname} ({len(cases)} cases)", True)


random.seed(606)
lists = [[round(random.uniform(0.5, 2.0), 3) for _ in range(random.randint(1, 15))] for _ in range(300)]
lists += [[3.0], [2.0, 1.0], [1.0, 1.0, 1.0, 1.0], [5.0, 1.0, 4.0, 2.0, 3.0], [1.2, 0.9, 1.0, 0.95]]

test("spread", [((xs,), (min(xs), max(xs))) for xs in lists])
test("mean", [((xs,), sum(xs) / len(xs)) for xs in lists])
test("median", [((xs,), r_median(xs)) for xs in lists])
test("fastest", [((xs,), r_fastest(xs)) for xs in lists if len(set(xs)) == len(xs)]
     + [((xs, 1), r_fastest(xs, 1)) for xs in lists[:50]])
test("outliers", [((xs,), r_outliers(xs)) for xs in lists] + [((xs, 0.3), r_outliers(xs, 0.3)) for xs in lists[:80]]
     + [(([1.0, 1.1, 0.5, 1.0, 1.6],), [2, 4])])
ints = [[random.randint(-20, 120) for _ in range(random.randint(0, 30))] for _ in range(200)]
test("histogram", [((xs, 0, 10, 10), r_hist(xs, 0, 10, 10)) for xs in ints]
     + [((xs, 20, 25, 3), r_hist(xs, 20, 25, 3)) for xs in ints[:60]]
     + [(([1, 5, 12, 19, 25, 40], 0, 10, 3), [2, 2, 1])])


# report.py, run in the folder being checked so that it imports that folder's stats.py
def expected_report():
    m = load("measurements")
    d = m.DELAYS
    lines = [f"{len(d)} dies measured", f"mean   {sum(d) / len(d):.3f} ns", f"median {r_median(d):.3f} ns",
             f"range  {min(d):.3f} to {max(d):.3f} ns",
             "fastest: " + ", ".join(f"die {i} ({d[i]:.3f})" for i in r_fastest(d)),
             "outliers: " + ", ".join(f"die {i} ({d[i]:.3f})" for i in r_outliers(d))]
    for k, c in enumerate(r_hist(d, 0.90, 0.05, 4)):
        lines.append(f"{0.90 + k * 0.05:.2f}-{0.95 + k * 0.05:.2f} | {'#' * c}")
    return lines


try:
    p = subprocess.run([sys.executable, "report.py"], cwd=FOLDER, capture_output=True, text=True, timeout=10)
    got, err = p.stdout.rstrip("\n").splitlines(), p.stderr.strip()
except subprocess.TimeoutExpired:
    got, err = [], "still running after 10 seconds"
want = expected_report()
if err:
    check("report.py", False, err.splitlines()[-1])
else:
    bad = [f"line {i + 1}: expected {w!r}, got {g!r}" for i, (w, g) in enumerate(zip(want, got + [""] * len(want))) if w.rstrip() != g.rstrip()]
    if len(got) > len(want):
        bad.append(f"extra lines: {got[len(want):][:2]!r}")
    check("report.py", not bad, "\n      ".join(bad[:3]))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
