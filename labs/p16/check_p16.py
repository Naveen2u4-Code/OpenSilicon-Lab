#!/usr/bin/env python3
"""P16 lab checker: compares your functions with known answers, and times the ones that should not loop.

usage (in the lab folder):   python3 check_p16.py            checks your programs
                             python3 check_p16.py solution   checks the reference solutions
"""
import importlib.util, subprocess, sys, tempfile, time
from pathlib import Path

try:
    import matplotlib, numpy as np, scipy
except ImportError as e:
    sys.exit(f"{e}. Install what is missing:  python3 -m pip install numpy scipy matplotlib")

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
sys.dont_write_bytecode = True
ok = fail = 0


class Wrong(Exception):
    pass


def check(name, test):
    global ok, fail
    try:
        test()
        detail = ""
    except Wrong as e:
        detail = str(e)
    except Exception as e:
        detail = f"it stopped with {type(e).__name__}: {e}"
    ok += not detail
    fail += bool(detail)
    print(f"{'FAIL' if detail else 'PASS'}  {name}" + ("\n      " + detail.replace("\n", "\n      ") if detail else ""))


def load(name):
    spec = importlib.util.spec_from_file_location(name, FOLDER / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    try:
        spec.loader.exec_module(mod)
    except Exception as e:
        print(f"FAIL  {name}.py does not load: {type(e).__name__}: {e}")
        sys.exit(1)
    return mod


N, W = load("network"), load("waves")


def close(got, want, what, rel=1e-9, abs_=1e-15):
    g, w = np.asarray(got, dtype=float), np.asarray(want, dtype=float)
    if g.shape != w.shape:
        raise Wrong(f"{what}\nhas the shape {g.shape}\nexpected      {w.shape}")
    if not np.allclose(g, w, rtol=rel, atol=abs_):
        raise Wrong(f"{what}\ngave     {g}\nexpected {w}")


def array(x, what):
    if not isinstance(x, np.ndarray):
        raise Wrong(f"{what} should be a NumPy array, not a {type(x).__name__}")


rng = np.random.default_rng(16)


# ---------------------------------------------------------------- part 1: network
def t_cond():
    G = N.conductance(2, [(0, 1, 2.0), (1, 2, 4.0)])
    array(G, "conductance()")
    close(G, [[0.5, -0.5, 0], [-0.5, 0.75, -0.25], [0, -0.25, 0.25]], "conductance(2, [(0, 1, 2.0), (1, 2, 4.0)])")
    close(N.conductance(1, [(1, 0, 10), (0, 1, 10)]), [[0.2, -0.2], [-0.2, 0.2]], "conductance() of two resistors in parallel")


def t_solve():
    v = N.solve(2, [(0, 1, 100), (1, 2, 50)], {2: 0.01})
    array(v, "solve()")
    close(v, [0, 1.0, 1.5], "solve() for 10 mA through 50 and 100 ohms in series")
    for _ in range(30):
        n = int(rng.integers(2, 9))
        rs = [(k, int(rng.integers(0, k)), float(rng.uniform(10, 1000))) for k in range(1, n + 1)]
        rs += [(int(a), int(b), float(rng.uniform(10, 1000))) for a, b in rng.integers(0, n + 1, (n, 2)) if a != b]
        src = {int(k): float(rng.normal()) for k in rng.integers(1, n + 1, 2)}
        v = N.solve(n, rs, src)
        close(v[:1], [0], "the voltage of ground")
        for node in range(1, n + 1):
            out = sum((v[node] - v[b if a == node else a]) / r for a, b, r in rs if node in (a, b))
            if abs(out - src.get(node, 0)) > 1e-9:
                raise Wrong(f"resistors {rs}\nsources {src}: the currents at node {node} do not add up (Kirchhoff)")


def t_res():
    close(N.resistance(1, [(0, 1, 200), (1, 0, 200)], 1, 0), 100.0, "two resistors of 200 ohms in parallel")
    tri = [(0, 1, 30), (1, 2, 30), (2, 0, 30)]
    close(N.resistance(2, tri, 1, 2), 20.0, "a triangle of three 30 ohm resistors, between nodes 1 and 2")
    close(N.resistance(2, tri, 0, 2), 20.0, "... and between ground and node 2")
    cube = [(a, a ^ (1 << k), 1.0) for a in range(8) for k in range(3) if a < a ^ (1 << k)]
    close(N.resistance(7, cube, 0, 7), 5 / 6, "a cube of twelve 1 ohm resistors, from corner to opposite corner")


def t_power():
    rs = [(0, 1, 100), (1, 2, 50), (2, 2, 7)]
    p = N.power(rs, np.array([0, 1.0, 1.5]))
    array(p, "power()")
    close(p, [0.01, 0.005, 0], "power() for 100 and 50 ohms at 0, 1 and 1.5 V")


# ---------------------------------------------------------------- part 2: waves
def t_load():
    with tempfile.TemporaryDirectory() as d:
        p = Path(d, "x.dat")
        p.write_text(" time  v(a) v(b) v(c)\n 0.0e+00  1.0 2.0  3.0\n 1.0e-12 4.0 5.0 6.0 \n 2e-12 7 8 9\n")
        got = W.load(p)
        close(got, [[0, 1e-12, 2e-12], [1, 4, 7], [2, 5, 8], [3, 6, 9]], "load() of a file with four columns and three rows")
    t, vin, vout = W.load(HERE / "inverter.dat")
    close(len(t), 1120, "the number of rows in inverter.dat")


def t_cross():
    t = np.array([0., 1, 2, 3, 4, 5, 6])
    v = np.array([0., 2, 2, 0, 0, 1, 0])
    c = W.crossings(t, v, 1)
    array(c, "crossings()")
    close(c, [0.5, 5], f"crossings(t, v, 1) for t = {t} and v = {v}")
    close(W.crossings(t, v, 1, rising=False), [2.5, 5], "... on the way down")
    close(W.crossings(t, v, 5), [], "... and of the level 5, which v never reaches")
    tt = np.array([0., 1, 4, 10])
    close(W.crossings(tt, np.array([0., 0, 3, 9]), 1), [2.0], "crossings() when the samples are not evenly spaced: t = [0 1 4 10], v = [0 0 3 9], level 1")


def t_fast():
    t = np.linspace(0, 1, 2_000_000)
    v = np.sin(2 * np.pi * 50 * t)
    start = time.perf_counter()
    c = W.crossings(t, v, 0.5)
    s = time.perf_counter() - start
    close(len(c), 50, "the number of upward crossings of a sine wave with 50 periods")
    if s > 0.5:
        raise Wrong(f"2 million samples took {s:.1f} s: there must be a loop in crossings()")


def t_rise():
    t = np.linspace(0, 10, 1001)
    close(W.rise_time(t, np.clip(t - 2, 0, 5), 5.0), 4.0, "rise_time() of a ramp from 0 to 5 V in 5 s", 1e-6)
    v = np.interp(t, [0, 1, 2, 3, 4, 9], [5, 5, 0, 0, 5, 5])
    close(W.rise_time(t, v, 5.0), 0.8, "rise_time() of a signal that begins high, falls, and rises again in 1 s", 1e-6)
    v = np.interp(t, [0, 1, 2, 3, 4, 8, 9], [0, 0, 3, 2, 5, 5, 0])
    close(W.rise_time(t, v, 5.0), 8 / 3, "rise_time() of a signal that hesitates on the way up", 1e-6)
    tt, vin, vout = W.load(HERE / "inverter.dat")
    close(W.rise_time(tt, vout, 1.8), 7.990484e-11, "the rise time of the inverter (ngspice measured it too)", 2e-3)


def t_fit():
    x = np.array([0., 10, 20, 50])
    close(W.delay_fit(x, 1.5 * x + 7), (1.5, 7), "delay_fit() of points on the line 1.5 x + 7", 1e-6)
    d = np.loadtxt(HERE / "delays.csv", delimiter=",", skiprows=1)
    A = np.column_stack([d[:, 0], np.ones(len(d))])
    close(W.delay_fit(d[:, 0], d[:, 1]), np.linalg.lstsq(A, d[:, 1], rcond=None)[0], "delay_fit() of the tpHL in delays.csv", 1e-6)


def t_tone():
    t = np.arange(1000) / 8000
    x = 5 + 0.7 * np.sin(2 * np.pi * 440 * t + 1) + 0.2 * np.sin(2 * np.pi * 1600 * t)
    close(W.main_tone(x, 8000), (440, 0.7), "main_tone() of 5 + a sine of 440 Hz and amplitude 0.7 + a weaker one", 1e-6)
    t = np.arange(2048) / 1e6
    close(W.main_tone(1e-3 * np.cos(2 * np.pi * 125e3 * t), 1e6), (125e3, 1e-3), "main_tone() of 1 mV at 125 kHz, sampled at 1 MHz", 1e-6)


def t_differ():
    a, b = rng.normal(10, 1, 50), rng.normal(12, 1, 50)
    for got, want, what in [(W.differ(a, b), True, "for means of 10 and 12"), (W.differ(a, a + 0.01), False, "for means that differ by 0.01"), (W.differ(a, a + 0.5, alpha=1e-9), False, "for a difference of 0.5, with alpha = 1e-9")]:
        if got is not want:
            raise Wrong(f"differ() {what}\ngave     {got!r}\nexpected {want!r}")
    few, many = np.array([-4., 2, 8, 14]), np.linspace(-0.1, 0.1, 400)      # Student's test says True, Welch's says False
    if W.differ(few, many) is not False:
        raise Wrong("differ() is wrong for sets of different size and spread: use equal_var=False")


def t_plots():
    p = subprocess.run([sys.executable, "-B", "plots.py"], cwd=FOLDER, capture_output=True, text=True, timeout=180)
    if p.returncode:
        raise Wrong((p.stderr.strip().splitlines() or ["plots.py stopped"])[-1])
    for s in ("R-2R ladder: 10000 ohms", "bit 3 alone gives 0.9000 V", "tpHL 36.19 ps"):
        if s not in p.stdout:
            raise Wrong(f"plots.py should say {s!r}")


check("conductance", t_cond)
check("solve", t_solve)
check("resistance", t_res)
check("power", t_power)
check("load", t_load)
check("crossings", t_cross)
check("crossings: 2 million samples", t_fast)
check("rise_time", t_rise)
check("delay_fit", t_fit)
check("main_tone", t_tone)
check("differ", t_differ)
check("plots.py runs", t_plots)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
