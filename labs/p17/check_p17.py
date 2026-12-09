#!/usr/bin/env python3
"""P17 lab checker.

usage (in the lab folder):   python3 check_p17.py            checks your lot.py
                             python3 check_p17.py solution   checks the reference solution
"""
import csv, importlib.util, io, math, subprocess, sys, tempfile, time, warnings
from pathlib import Path

try:
    import matplotlib, pandas as pd
except ImportError as e:
    sys.exit(f"{e}. Install what is missing:  python3 -m pip install pandas matplotlib")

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


spec = importlib.util.spec_from_file_location("lot", FOLDER / "lot.py")
L = importlib.util.module_from_spec(spec)
try:
    spec.loader.exec_module(L)
except Exception as e:
    print(f"FAIL  lot.py does not load: {type(e).__name__}: {e}")
    sys.exit(1)


def plain(x):
    """numbers and strings of NumPy and pandas as Python's own; a missing value is None"""
    if isinstance(x, (list, tuple)):
        return [plain(v) for v in x]
    if isinstance(x, dict):
        return {plain(k): plain(v) for k, v in x.items()}
    if x is None or x is pd.NA:
        return None
    if hasattr(x, "item"):
        x = x.item()
    if isinstance(x, float):
        return None if math.isnan(x) else int(x) if x == int(x) else round(x, 9)
    return x


def same(got, want, what):
    got, want = plain(got), plain(want)
    if got != want:
        raise Wrong(f"{what}\ngave     {got}\nexpected {want}")


def kind(x, cls, what):
    if not isinstance(x, cls):
        raise Wrong(f"{what} should return a {cls.__name__}, not a {type(x).__name__}")


def read(text):
    with tempfile.TemporaryDirectory() as d:
        p = Path(d, "t.csv")
        p.write_text(text, encoding="utf-8")
        return L.load(p)


HEAD = "wafer,x,y,site,idd,vth,fmax\n"


def rows(df):
    return df.values.tolist()


def t_load():
    df = read("# a comment\n" + HEAD + "W01,0,1,S1,40.5,450,900\nW01,1,1,S2,41.0,451,901\n")
    kind(df, pd.DataFrame, "load()")
    same(list(df.columns), ["wafer", "x", "y", "site", "idd", "vth", "fmax"], "the columns")
    same(rows(df), [["W01", 0, 1, "S1", 40.5, 450, 900], ["W01", 1, 1, "S2", 41, 451, 901]], "the rows of a file with two dies and a comment")


def t_missing():
    df = read(HEAD + "W01,0,0,S1,-999,OPEN,\nW01,1,0,S1,40,450,900\n")
    same(rows(df)[:1], [["W01", 0, 0, "S1", None, None, None]], "a die with -999, OPEN and nothing")
    for c in ("idd", "vth", "fmax"):
        if not pd.api.types.is_numeric_dtype(df[c]):
            raise Wrong(f"the column {c} should hold numbers, not {df[c].dtype}")


def t_tidy():
    df = read(HEAD + "w01,0,0,S1,40,450,900\n W01 ,1,0,S1,41,450,900\nW02,0,0,S1,42,450,900\n w01,0,0,S1,43,450,900\n")
    same(df["wafer"].tolist(), ["W01", "W02", "W01"], "the wafers, after w01, ' W01 ', W02 and ' w01' (the same die as the first)")
    same(df["idd"].tolist(), [41, 42, 43], "... and idd: the last test of a die counts")
    same(df.index.tolist(), [0, 1, 2], "... and the index")


LIM = pd.read_csv(io.StringIO("test,low,high,bin\nidd,,50,2\nvth,420,480,3\n"))


def frame(idd, vth):
    return pd.DataFrame({"wafer": "W01", "x": range(len(idd)), "y": 0, "site": "S1", "idd": idd, "vth": vth, "fmax": 900.0})


def t_bins():
    df = frame([40, 60, 40, 40, 60, 50], [450, 450, 400, 500, 400, 480])
    before = df.copy()
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        got = L.bins(df, LIM)
    kind(got, pd.DataFrame, "bins()")
    same(got["bin"].tolist(), [1, 2, 3, 3, 2, 1], "the bins for idd = [40, 60, 40, 40, 60, 50], vth = [450, 450, 400, 500, 400, 480], idd <= 50 and 420 <= vth <= 480")
    if not df.equals(before):
        raise Wrong("bins() has changed the DataFrame that it was given")
    swapped = L.bins(frame([60.0], [400.0]), LIM.iloc[::-1])
    same(swapped["bin"].tolist(), [3], "a die that fails both tests, if vth comes first in limits")


def t_nobins():
    got = L.bins(frame([None, 60, 40.0], [450, None, 450.0]), LIM)
    same(got["bin"].tolist(), [9, 9, 1], "the bins of dies with a measurement missing")
    d = frame([40.0], [450.0])
    d["fmax"] = float("nan")
    same(L.bins(d, LIM)["bin"].tolist(), [1], "a die without fmax, when fmax is not in limits")


def t_speed():
    n = 60_000
    start = time.perf_counter()
    got = L.bins(frame([40.0, 60.0] * (n // 2), [450.0] * n), LIM)
    s = time.perf_counter() - start
    same(int((got["bin"] == 2).sum()), n // 2, "how many of 60 000 dies are in bin 2")
    if s > 1:
        raise Wrong(f"60 000 dies took {s:.1f} s: there must be a loop over the dies")


B = pd.DataFrame({"wafer": ["W02", "W01", "W02", "W01", "W02", "W03"], "site": ["S1", "S1", "S2", "S2", "S1", "S1"], "x": [0, 0, 1, 1, 2, 3], "y": [0, 0, 0, 1, 2, 4],
                  "fmax": [900, 910, None, 930, 700, 800.0], "bin": [1, 1, 9, 1, 4, 4]})


def t_yield():
    y = L.yield_by(B, "wafer")
    kind(y, pd.Series, "yield_by()")
    same(list(y.items()), [("W03", 0), ("W02", 33.3), ("W01", 100)], "yield_by(df, 'wafer')")
    same(L.yield_by(B, "site").to_dict(), {"S1": 50, "S2": 50}, "yield_by(df, 'site')")
    if "good" in B or len(B.columns) != 6:
        raise Wrong("yield_by() has changed the DataFrame that it was given")


def t_counts():
    c = L.bin_counts(B)
    kind(c, pd.DataFrame, "bin_counts()")
    same(c.to_dict("index"), {"W01": {1: 2, 4: 0, 9: 0}, "W02": {1: 1, 4: 1, 9: 1}, "W03": {1: 0, 4: 1, 9: 0}}, "bin_counts()")


def t_summary():
    s = L.summary(B)
    kind(s, pd.DataFrame, "summary()")
    same(list(s.columns), ["dies", "good", "fmax"], "the columns of summary()")
    same(s.to_dict("index"), {"W01": dict(dies=2, good=2, fmax=920), "W02": dict(dies=3, good=1, fmax=800), "W03": dict(dies=1, good=0, fmax=800)}, "summary()")


def t_zones():
    d = B.iloc[::-1]
    z = L.zones(d, 4.9)
    kind(z, pd.Series, "zones()")
    same(list(z.items()), [(5, "edge"), (4, "centre"), (3, "centre"), (2, "centre"), (1, "centre"), (0, "centre")], "zones() with radius 4.9 (the first of these dies is at 3, 4)")
    same(L.zones(d, 5).iloc[0], "centre", "a die whose distance is exactly the radius")


def t_map():
    m = L.wafer_map(B, "W02")
    kind(m, pd.DataFrame, "wafer_map()")
    same((m.index.tolist(), m.columns.tolist()), ([0, 2], [0, 1, 2]), "the y and x of wafer_map(df, 'W02')")
    same(m.values.tolist(), [[1, 9, None], [None, None, 4]], "wafer_map(df, 'W02')")


def t_real():
    """the whole lot, against a calculation without pandas"""
    last = {}
    with open(HERE / "lot.csv", encoding="utf-8") as f:
        for r in csv.DictReader(x for x in f if not x.startswith("#")):
            last[r["wafer"].strip().upper(), r["x"], r["y"]] = r
    want = {}
    for (w, _, _), r in last.items():
        v = [r["idd"], r["vth"], r["fmax"]]
        if any(x in ("", "-999", "OPEN") for x in v):
            b = 9
        else:
            i, t, f = map(float, v)
            b = 2 if i > 50 else 3 if not 420 <= t <= 480 else 4 if f < 850 else 1
        want.setdefault(w, []).append(b)
    df = L.bins(L.load(HERE / "lot.csv"), pd.read_csv(HERE / "limits.csv"))
    same({w: int(n) for w, n in df.groupby("wafer").size().items()}, {w: len(b) for w, b in sorted(want.items())}, "the number of dies on each wafer of lot.csv")
    same(df.groupby("bin").size().to_dict(), {b: sum(x.count(b) for x in want.values()) for b in (1, 2, 3, 4, 9)}, "how many dies of lot.csv are in each bin")
    same(L.yield_by(df, "wafer").to_dict(), {w: round(100 * b.count(1) / len(b), 1) for w, b in want.items()}, "the yields of lot.csv")


def t_report():
    p = subprocess.run([sys.executable, "-B", "report.py"], cwd=FOLDER, capture_output=True, text=True, timeout=180)
    if p.returncode:
        raise Wrong((p.stderr.strip().splitlines() or ["report.py stopped"])[-1])


check("load", t_load)
check("load: missing measurements", t_missing)
check("load: wafer names and retests", t_tidy)
check("bins", t_bins)
check("bins: missing measurements", t_nobins)
check("bins: 60 000 dies", t_speed)
check("yield_by", t_yield)
check("bin_counts", t_counts)
check("summary", t_summary)
check("zones", t_zones)
check("wafer_map", t_map)
check("the whole lot", t_real)
check("report.py runs", t_report)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
