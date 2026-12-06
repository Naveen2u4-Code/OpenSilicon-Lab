#!/usr/bin/env python3
"""P09 lab checker: tests every sort on hundreds of lists (with and without key=, for stability, and that the
list given is left alone), checks that binary_search reads only a few items, that merge_sort is fast, and that
best_time and ratios measure properly; then runs race.py with small sizes.

usage (in the lab folder):   python3 check_p09.py            checks your programs
                             python3 check_p09.py solution   checks the reference solutions
"""
import ast, contextlib, copy, importlib.util, io, math, random, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
ok = fail = 0


def check(name, cond, detail=""):
    global ok, fail
    ok += bool(cond)
    fail += not cond
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not cond else ""))
    return cond


def load(name):
    spec = importlib.util.spec_from_file_location(name, FOLDER / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


try:
    S = load("sorts")
    M = load("measure")
except Exception as e:
    print(f"FAIL  a file does not load: {type(e).__name__}: {e}")
    sys.exit(1)

rng = random.Random(909)


def show(x):
    r = repr(x)
    return r if len(r) < 100 else r[:90] + "...]"


def run_cases(fname, cases):
    """cases: list of (args, kwargs, expected). Returns an error message, or None if every case is right."""
    f = getattr(S, fname, None)
    if f is None:
        return f"sorts.py has no function called {fname}"
    printed = io.StringIO()
    for args, kw, want in cases:
        kw = dict(kw)
        exact = kw.pop("exact", False)
        before = copy.deepcopy(args)
        call = f"{fname}({', '.join(show(a) for a in args)}{''.join(f', {k}={v.__name__}' for k, v in kw.items())})"
        try:
            with contextlib.redirect_stdout(printed):
                got = f(*args, **kw)
        except RecursionError:
            return f"{call}\n      never stopped calling itself (RecursionError): check the base case"
        except Exception as e:
            return f"{call}\n      stopped with {type(e).__name__}: {e}"
        if args != before:
            return f"{call}\n      changed the list it was given. Work on a copy: a = list(xs)."
        k = kw.get("key")
        right = got == want if k is None or exact else (
            isinstance(got, list) and [k(x) for x in got] == [k(x) for x in want] and sorted(got, key=repr) == sorted(want, key=repr))
        if not right:
            extra = "  (None means the function has no return, or returned nothing)" if got is None else ""
            return f"{call}\n      returned {show(got)}, expected {show(want)}{extra}"
        if isinstance(got, list) and args and got is args[0]:
            return f"{call}\n      returned the very list it was given: return a new list"
    if printed.getvalue():
        return f"{fname} printed {printed.getvalue()[:40]!r}: it should only return its answer"
    return None


def first(xs):
    return xs[0]


lists = []
for _ in range(250):
    n = rng.randint(0, 25)
    kind = rng.random()
    if kind < 0.4:
        lists.append([rng.randint(-20, 20) for _ in range(n)])          # duplicates
    elif kind < 0.7:
        lists.append([round(rng.uniform(0, 2), 3) for _ in range(n)])
    else:
        lists.append([rng.choice(["clk", "rst_n", "a", "b", "data_in", "q", "sel", "en"]) + str(rng.randint(0, 3)) for _ in range(n)])
lists.sort(key=len)
plain = [((xs,), {}, sorted(xs)) for xs in lists]
keyed = [((xs,), {"key": abs}, sorted(xs, key=abs)) for xs in lists if xs and isinstance(xs[0], int)]
keyed += [((xs,), {"key": len}, sorted(xs, key=len)) for xs in lists if xs and isinstance(xs[0], str)]
# stability: pairs (value, submission number) sorted by value only; a stable sort keeps the numbers in order
pairs = [[(rng.randint(0, 4), i) for i in range(rng.randint(2, 20))] for _ in range(150)]
stable = [((p,), {"key": first, "exact": True}, sorted(p, key=first)) for p in pairs]

for fname in ("bubble_sort", "selection_sort", "insertion_sort"):
    err = run_cases(fname, plain + keyed)
    check(f"{fname} ({len(plain) + len(keyed)} lists)" if not err else fname, not err, err)
err = run_cases("insertion_sort", stable)
check(f"insertion_sort is stable ({len(stable)} lists)" if not err else "insertion_sort is stable", not err,
      err and err + ("" if "returned [" not in err else "\n      equal items must keep their order: compare with <, never <="))

mcases = []
for _ in range(200):
    a, b = sorted(rng.randint(0, 30) for _ in range(rng.randint(0, 8))), sorted(rng.randint(0, 30) for _ in range(rng.randint(0, 8)))
    mcases.append(((a, b), {}, sorted(a + b)))
mcases.append((([(1, "L")], [(1, "R")]), {"key": first, "exact": True}, [(1, "L"), (1, "R")]))
err = run_cases("merge", mcases)
check(f"merge ({len(mcases)} pairs of lists)" if not err else "merge", not err, err)
err = run_cases("merge_sort", plain + keyed)
merge_ok = check(f"merge_sort ({len(plain) + len(keyed)} lists)" if not err else "merge_sort", not err, err)
err = run_cases("merge_sort", stable)
check(f"merge_sort is stable ({len(stable)} lists)" if not err else "merge_sort is stable", not err,
      err and err + ("" if "returned [" not in err else "\n      on a tie, merge must take the item from the LEFT half first"))

# merge_sort must really be O(n log n): 20,000 items take an O(n^2) sort many seconds
if merge_ok:
    big = [rng.random() for _ in range(20000)]
    t0 = time.perf_counter()
    S.merge_sort(big)
    t = time.perf_counter() - t0
    check("merge_sort sorts 20,000 items quickly" if t < 2 else "merge_sort is fast", t < 2,
          f"20,000 items took {t:.1f} s: that is O(n^2) behaviour. Split in half, sort each half with merge_sort, merge.")
else:
    check("merge_sort is fast", False, "fix merge_sort first")

# the sorts must be written by hand
tree = ast.parse((FOLDER / "sorts.py").read_text(encoding="utf-8"))
used = sorted({node.lineno for node in ast.walk(tree) if isinstance(node, ast.Call) and (
    (isinstance(node.func, ast.Name) and node.func.id == "sorted") or (isinstance(node.func, ast.Attribute) and node.func.attr == "sort"))})
check("sorts.py does not call sorted() or .sort()", not used, f"line {', '.join(map(str, used))}: write the algorithm yourself")


# binary_search, on a list that counts how many items are read
class Counted(list):
    reads = 0

    def __getitem__(self, i):
        Counted.reads += len(range(*i.indices(len(self)))) if isinstance(i, slice) else 1
        return list.__getitem__(self, i)

    def __iter__(self):
        Counted.reads += len(self)
        return list.__iter__(self)

    def __contains__(self, x):
        Counted.reads += len(self)
        return list.__contains__(self, x)

    def index(self, *a):
        Counted.reads += len(self)
        return list.index(self, *a)

    def count(self, x):
        Counted.reads += len(self)
        return list.count(self, x)


def test_search():
    f = getattr(S, "binary_search", None)
    if f is None:
        return "sorts.py has no function called binary_search"
    for t in range(400):
        n = rng.choice([0, 1, 2, 3, 7, 8, 100, 1000, 5000])
        xs = sorted(rng.sample(range(3 * n + 5), n))
        x = rng.choice(xs) if xs and t % 3 else rng.randint(-2, 3 * n + 6)
        c = Counted(xs)
        Counted.reads = 0
        try:
            got = f(c, x)
        except Exception as e:
            return f"binary_search({show(xs)}, {x}) stopped with {type(e).__name__}: {e}"
        want_in = x in xs
        if want_in and (not isinstance(got, int) or not 0 <= got < n or xs[got] != x):
            return f"binary_search({show(xs)}, {x}) returned {got!r}, but {x} is at position {xs.index(x)}"
        if not want_in and got != -1:
            return f"binary_search({show(xs)}, {x}) returned {got!r}, expected -1: {x} is not in the list"
        limit = 2 * (math.floor(math.log2(n)) + 1) + 2 if n else 2
        if Counted.reads > limit:
            return f"binary_search read {Counted.reads} items of a list of {n} to look for {x}; binary search needs at most about {limit}. Look only at the middle item, and halve."
    return None


err = test_search()
check("binary_search (400 searches, counting the items read)" if not err else "binary_search", not err, err)


# best_time: a function that sleeps for different times on each call, and records what it was given
def test_best_time():
    f = getattr(M, "best_time", None)
    if f is None:
        return "measure.py has no function called best_time"
    calls, waits = [], [0.03, 0.01, 0.02, 0.025]
    data = [3, 1, 2]

    def fake(arg):
        calls.append((arg is data, list(arg)))
        time.sleep(waits[len(calls) - 1])
        arg.sort()                        # changes its argument, as a sort might
    try:
        got = f(fake, data, 3)
    except Exception as e:
        return f"best_time stopped with {type(e).__name__}: {e}"
    if len(calls) != 3:
        return f"best_time(fn, data, 3) called fn {len(calls)} times, expected 3"
    if any(same for same, _ in calls) or any(arg != [3, 1, 2] for _, arg in calls) or data != [3, 1, 2]:
        return "each call must get its own fresh copy of data (list(data)), and data itself must not change"
    if not isinstance(got, float) or not 0.009 <= got < 0.02:
        return f"three calls took about 0.03, 0.01 and 0.02 s, so the best time is about 0.01 s; best_time returned {got!r}"
    return None


err = test_best_time()
check("best_time" if err else "best_time (copies, repeats, keeps the best)", not err, err)
rcases = [[rng.uniform(0.1, 5) for _ in range(rng.randint(1, 6))] for _ in range(100)]


def test_ratios():
    f = getattr(M, "ratios", None)
    if f is None:
        return "measure.py has no function called ratios"
    for t in rcases:
        want = [b / a for a, b in zip(t, t[1:])]
        try:
            got = f(t)
        except Exception as e:
            return f"ratios({show(t)}) stopped with {type(e).__name__}: {e}"
        if not isinstance(got, list) or len(got) != len(want) or any(abs(g - w) > 1e-9 * w for g, w in zip(got, want)):
            return f"ratios({show(t)}) returned {got!r}, expected {want!r}"
    return None


err = test_ratios()
check("ratios (100 lists)" if not err else "ratios", not err, err)

# race.py with small sizes: it must run and report every algorithm
try:
    p = subprocess.run([sys.executable, "race.py", "quick"], cwd=FOLDER, capture_output=True, text=True, timeout=120)
    out, err = p.stdout.splitlines(), p.stderr.strip()
except subprocess.TimeoutExpired:
    out, err = [], "still running after 2 minutes"
if err:
    check("race.py quick", False, err.splitlines()[-1])
else:
    rows = [l for l in out[2:7]]
    good = len(out) > 7 and all(r.split()[0] == n for r, n in zip(rows, ["bubble", "selection", "insertion", "merge", "sorted()"])) and all(len(r.split()) == 6 for r in rows)
    check("race.py quick", good, "the first table should have a row for each of the five algorithms: " + repr(out[:7]))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
