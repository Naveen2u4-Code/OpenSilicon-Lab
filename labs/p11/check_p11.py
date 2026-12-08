#!/usr/bin/env python3
"""P11 lab checker. It makes files of its own in a temporary folder, calls your functions on them, and runs
your programs.

usage (in the lab folder):   python3 check_p11.py            checks your programs
                             python3 check_p11.py solution   checks the reference solutions
"""
import contextlib, importlib.util, io, json, os, random, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
TMP = Path(tempfile.mkdtemp(prefix="p11_"))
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
    with contextlib.redirect_stdout(io.StringIO()):
        spec.loader.exec_module(mod)
    return mod


libs = {}
for name in ("textstats", "results"):
    try:
        libs[name] = load(name)
    except SystemExit:
        print(f"FAIL  importing {name}.py ended the program: put the call to main() under  if __name__ == \"__main__\":")
        sys.exit(1)
    except Exception as e:
        print(f"FAIL  {name}.py does not load: {type(e).__name__}: {e}")
        sys.exit(1)
T, R = libs["textstats"], libs["results"]


def same(got, want, what):
    if got != want:
        none = "  (None means it returned nothing)" if got is None else ""
        raise Wrong(f"{what}\nreturned {got!r}{none}\nexpected {want!r}")


def put(name, text):
    p = TMP / name
    p.write_text(text, encoding="utf-8", newline="")
    return str(p)


def run(prog, *args):
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    return subprocess.run([sys.executable, str(FOLDER / prog), *args], cwd=TMP, capture_output=True, encoding="utf-8", timeout=30, env=env)


# ---------------------------------------------------------------- part 1: textstats
rng = random.Random(1111)
WORDS = ["the", "gate", "Clock", "reset,", "(setup)", "hold.", "--", "don't", "x", "synthesis", "Synthesis", "97%", "µm", "résumé", "e.g.", "\"quoted\""]
TEXTS = ["", "\n", "one", "one\n", "two words\n\n  spaced   out \n", "no newline\nat the end", "Café 85 °C\n"]
for _ in range(40):
    TEXTS.append("".join(rng.choice(WORDS) + rng.choice([" ", " ", "  ", "\n", "\t"]) for _ in range(rng.randint(1, 60))))


def t_count():
    for i, text in enumerate(TEXTS):
        want = (text.count("\n") + (text != "" and not text.endswith("\n")), len(text.split()), len(text))
        same(T.count(put(f"t{i}.txt", text)), want, f"count() on a file holding {text[:60]!r}")


def t_longest():
    import string
    for i, text in enumerate(TEXTS):
        ws = {w.strip(string.punctuation).lower() for w in text.split()} - {""}
        want = sorted(sorted(ws), key=len, reverse=True)
        for n in (5, 1):
            same(T.longest_words(put(f"t{i}.txt", text), n), want[:n], f"longest_words(file, {n}) on a file holding {text[:60]!r}")
    same(T.longest_words(put("a.txt", "a bb ccc dddd eeeee ffffff")), ["ffffff", "eeeee", "dddd", "ccc", "bb"], "longest_words(file), with n left out")


def t_closed():
    import warnings
    p = put("c.txt", "a b\n")
    with warnings.catch_warnings(record=True) as w:
        warnings.simplefilter("always", ResourceWarning)
        same(T.count(p), (1, 2, 4), "count() on a file holding 'a b\\n'")
        T.longest_words(p)
        import gc
        gc.collect()
    if any(issubclass(x.category, ResourceWarning) for x in w):
        raise Wrong("a file was left open: use  with open(...) as f:")


def t_main():
    put("a.txt", "one two\nthree\n")
    put("b.txt", "x\n")
    p = run("textstats.py", "a.txt", "b.txt")
    want = "     2      3     14  a.txt\n       longest: three, one, two\n     1      1      2  b.txt\n       longest: x\n"
    if p.stderr:
        raise Wrong("python3 textstats.py a.txt b.txt:\n" + p.stderr.strip().splitlines()[-1])
    same(p.stdout, want, "python3 textstats.py a.txt b.txt")
    same(p.returncode, 0, "its exit status")


def t_missing():
    p = run("textstats.py", "gone.txt", "b.txt")
    if p.stderr:
        raise Wrong("with a missing file:\n" + p.stderr.strip().splitlines()[-1])
    same(p.stdout, "textstats: gone.txt: file not found\n     1      1      2  b.txt\n       longest: x\n", "python3 textstats.py gone.txt b.txt")
    same(p.returncode, 1, "the exit status when a file is missing")


def t_usage():
    p = run("textstats.py")
    same(p.stdout, "usage: python3 textstats.py FILE ...\n", "python3 textstats.py, with no file names")
    same(p.returncode, 2, "its exit status")


# ---------------------------------------------------------------- part 2: results
def t_parse():
    same(R.parse_row(["uart_tx", "PASS", "41.5"]), {"test": "uart_tx", "status": "PASS", "ms": 41.5}, "parse_row(['uart_tx', 'PASS', '41.5'])")
    same(R.parse_row(["a", "FAIL", "1e3"]), {"test": "a", "status": "FAIL", "ms": 1000.0}, "parse_row(['a', 'FAIL', '1e3'])")
    same(R.parse_row(["a", "PASS", "0"]), {"test": "a", "status": "PASS", "ms": 0.0}, "parse_row(['a', 'PASS', '0'])")


def t_bad():
    for row, want in [(["a", "PASS"], "expected 3 columns, got 2"), ([], "expected 3 columns, got 0"), (["a", "FAIL", "1", "2"], "expected 3 columns, got 4"),
                      (["a", "MAYBE", "1"], "unknown status 'MAYBE'"), (["a", "pass", "x"], "unknown status 'pass'"),
                      (["a", "PASS", "fast"], "bad time 'fast'"), (["a", "PASS", ""], "bad time ''"), (["a", "FAIL", "-3"], "negative time -3.0")]:
        try:
            got = R.parse_row(row)
        except R.BadRow as e:
            same(str(e), want, f"parse_row({row!r}) raised BadRow, and its message")
        except Exception as e:
            raise Wrong(f"parse_row({row!r}) raised {type(e).__name__}: {e}\nexpected BadRow: {want}")
        else:
            raise Wrong(f"parse_row({row!r})\nreturned {got!r}\nexpected it to raise BadRow: {want}")


GOOD = [{"test": "a", "status": "PASS", "ms": 2.0}, {"test": "b, long", "status": "FAIL", "ms": 5.5}]


def t_read():
    p = put("r.csv", 'test,status,ms\na,PASS,2\nx,WHAT,1\n"b, long",FAIL,5.5\ny,PASS\nz,PASS,soon\n')
    same(R.read_results(p), (GOOD, ["line 3: unknown status 'WHAT'", "line 5: expected 3 columns, got 2", "line 6: bad time 'soon'"]), "read_results() on a file with three bad rows")
    same(R.read_results(put("h.csv", "test,status,ms\n")), ([], []), "read_results() on a file with only a header")
    same(R.read_results(put("e.csv", "")), ([], []), "read_results() on an empty file")


def t_gone():
    try:
        got = R.read_results(str(TMP / "gone.csv"))
    except FileNotFoundError:
        return
    raise Wrong(f"read_results() on a missing file\nreturned {got!r}\nexpected it to let FileNotFoundError through")


def t_sum():
    rows = [{"test": t, "status": s, "ms": m} for t, s, m in [("d", "FAIL", 1.0), ("b", "PASS", 8.0), ("a", "FAIL", 2.5)]]
    same(R.summarise(rows), {"tests": 3, "passed": 1, "failed": ["a", "d"], "total_ms": 11.5, "slowest": "b"}, "summarise() of three rows")
    same(R.summarise([]), {"tests": 0, "passed": 0, "failed": [], "total_ms": 0, "slowest": None}, "summarise([])")


def t_save():
    p = TMP / "s.json"
    data = {"b": [1, 2], "a": None}
    R.save_json(data, str(p))
    if not p.exists():
        raise Wrong("save_json() did not make the file")
    same(p.read_text(encoding="utf-8"), json.dumps(data, indent=2) + "\n", "save_json() wrote a file, and reading it")


def t_safe():
    p = TMP / "s2.json"
    p.write_text('"old"\n', encoding="utf-8")
    try:
        R.save_json({"ok": 1, "bad": {1, 2}}, str(p))          # JSON cannot hold a set
    except TypeError:
        pass
    else:
        raise Wrong("save_json() of something JSON cannot hold should let the TypeError through")
    same(p.read_text(encoding="utf-8"), '"old"\n', "after save_json() failed half-way, the old file")
    R.save_json([1], str(p))
    if (TMP / "s2.json.tmp").exists():
        raise Wrong("the temporary file was left behind: finish with os.replace(temp, path)")


def t_report():
    shutil.copy(HERE / "results.csv", TMP)
    p = run("report.py")
    if p.stderr:
        raise Wrong(p.stderr.strip().splitlines()[-1])
    for s in ("8 tests, 6 passed, 2 failed", "slowest fifo_random", "line 11: expected 3 columns, got 2"):
        if s not in p.stdout:
            raise Wrong(f"the report should say {s!r}")
    same(run("report.py", "gone.csv").returncode, 1, "report.py's exit status for a missing file")


try:
    check(f"count ({len(TEXTS)} files)", t_count)
    check(f"longest_words ({len(TEXTS)} files)", t_longest)
    check("textstats.py closes its files", t_closed)
    check("textstats.py as a program", t_main)
    check("textstats.py survives a missing file", t_missing)
    check("textstats.py with no file names", t_usage)
    check("parse_row, good rows", t_parse)
    check("parse_row, bad rows", t_bad)
    check("read_results", t_read)
    check("read_results, missing file", t_gone)
    check("summarise", t_sum)
    check("save_json", t_save)
    check("save_json never damages a file", t_safe)
    check("report.py runs", t_report)
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
