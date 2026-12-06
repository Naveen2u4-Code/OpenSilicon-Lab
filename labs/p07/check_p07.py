#!/usr/bin/env python3
"""P07 lab checker: calls every function in netstats.py with many random netlists, checks that none of them
changes what it was given, then runs report.py and compares its output line by line.

usage (in the lab folder):   python3 check_p07.py            checks your programs
                             python3 check_p07.py solution   checks the reference solutions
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
    lib = load("netstats")
except Exception as e:
    print(f"FAIL  netstats.py does not load: {type(e).__name__}: {e}")
    sys.exit(1)


# reference answers, written independently of the reference solution (plain loops, no sets or Counter)
def r_reads(cells):
    return [n for c in cells.values() for n in c["in"]]


def r_drives(cells):
    return [c["out"] for c in cells.values()]


def r_fanout(cells):
    r = r_reads(cells)
    return {n: r.count(n) for n in r}


def r_busiest(cells):
    f = r_fanout(cells)
    top = max(f.values())
    return sorted(n for n in f if f[n] == top)[0], top


def r_undriven(cells, inputs):
    d = r_drives(cells)
    return {n for n in r_reads(cells) if n not in d and n not in inputs}


def r_unused(cells, outputs):
    r = r_reads(cells)
    return {n for n in r_drives(cells) if n not in r and n not in outputs}


def r_multi(cells):
    d = r_drives(cells)
    return {n for n in d if d.count(n) > 1}


TYPES = {"INV": 1, "BUF": 1, "NAND2": 2, "NOR2": 2, "AND2": 2, "XOR2": 2, "NAND3": 3, "MUX2": 3, "DFF": 2}
AREA = {"INV": 3.75, "BUF": 3.75, "NAND2": 3.75, "NOR2": 3.75, "AND2": 6.26, "XOR2": 8.76, "NAND3": 5.0, "MUX2": 11.26, "DFF": 20.02}


def random_netlist(rng):
    """A random netlist with a few primary inputs and outputs, and now and then an undriven, unused or doubly driven net."""
    n = rng.randint(1, 14)
    pis = rng.sample(["a", "b", "c", "d", "clk", "rst_n", "en", "sel"], rng.randint(1, 4))
    nets, cells = list(pis), {}
    for i in range(1, n + 1):
        t = rng.choice(sorted(TYPES))
        ins = [rng.choice(nets + ["x" + str(rng.randint(0, 3))] if rng.random() < 0.1 else nets) for _ in range(TYPES[t])]
        out = rng.choice(nets[len(pis):]) if rng.random() < 0.08 and len(nets) > len(pis) else f"n{i}"
        cells[f"u{i}"] = {"type": t, "in": ins, "out": out}
        nets.append(out)
    drives = r_drives(cells)
    outs = set(rng.sample(drives, rng.randint(0, min(2, len(drives)))))
    return cells, set(pis), outs


def close(a, b):
    if isinstance(a, float) or isinstance(b, float):
        return isinstance(a, (int, float)) and abs(a - b) <= 1e-9 * max(1, abs(b))
    return type(a) is type(b) and a == b


def test(fname, cases, kind):
    """cases: list of (args, expected). Reports the first wrong answer, any printing, and any change to the arguments."""
    f = getattr(lib, fname, None)
    if f is None:
        check(fname, False, f"netstats.py has no function called {fname}")
        return
    printed = io.StringIO()
    for args, want in cases:
        before = copy.deepcopy(args)
        call = f"{fname}({', '.join(repr(a) for a in args)})"
        try:
            with contextlib.redirect_stdout(printed):
                got = f(*args)
        except Exception as e:
            check(fname, False, f"{call}\n      stopped with {type(e).__name__}: {e}")
            return
        if args != before:
            check(fname, False, f"{fname}() changed what it was given. Build new dicts and sets; do not add to or remove from the arguments.")
            return
        if not close(got, want):
            if got is None:
                extra = "  (None means the function has no return, or returned nothing)"
            elif type(got) is not type(want):
                extra = f"  (it should return a {type(want).__name__}, not a {type(got).__name__})"
            else:
                extra = ""
            check(fname, False, f"{call}\n      returned {got!r}, expected {want!r}{extra}")
            return
    if printed.getvalue():
        check(fname, False, f"{fname} printed {printed.getvalue()[:40]!r}: it should only return its answer")
        return
    check(f"{fname} ({len(cases)} {kind})", True)


rng = random.Random(707)
cases = [random_netlist(rng) for _ in range(300)]
cases.append(({"u1": {"type": "NAND2", "in": ["a", "a"], "out": "y"}}, {"a"}, {"y"}))
cases.append(({"u1": {"type": "INV", "in": ["b"], "out": "y"}, "u2": {"type": "INV", "in": ["a"], "out": "z"}}, {"a", "b"}, {"y", "z"}))

test("count_types", [((c,), {t: [x["type"] for x in c.values()].count(t) for t in {x["type"] for x in c.values()}}) for c, _, _ in cases], "netlists")
test("fanout", [((c,), r_fanout(c)) for c, _, _ in cases], "netlists")
test("busiest", [((c,), r_busiest(c)) for c, _, _ in cases], "netlists")
test("undriven", [((c, i), r_undriven(c, i)) for c, i, _ in cases], "netlists")
test("unused", [((c, o), r_unused(c, o)) for c, _, o in cases], "netlists")
test("multi_driven", [((c,), r_multi(c)) for c, _, _ in cases], "netlists")
test("total_area", [((c, AREA), sum(AREA[x["type"]] for x in c.values())) for c, _, _ in cases], "netlists")


# report.py, run in the folder being checked so that it imports that folder's netstats.py
def expected_report():
    m = load("netlist")
    c = m.CELLS
    f = r_fanout(c)
    types = [x["type"] for x in c.values()]

    def names(s):
        return ", ".join(sorted(s)) or "none"
    net, n = r_busiest(c)
    return [f"{len(c)} cells, {sum(m.AREA[t] for t in types):.2f} um2",
            "by type: " + ", ".join(f"{t} {types.count(t)}" for t in sorted(set(types))),
            f"busiest net: {net} ({n} loads)",
            "fan-out: " + ", ".join(f"{k} {f[k]}" for k in sorted(f, key=lambda k: (-f[k], k))),
            "undriven: " + names(r_undriven(c, m.INPUTS)),
            "unused: " + names(r_unused(c, m.OUTPUTS)),
            "multiply driven: " + names(r_multi(c))]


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
