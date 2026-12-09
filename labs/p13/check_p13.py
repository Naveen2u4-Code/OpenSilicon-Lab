#!/usr/bin/env python3
"""P13 lab checker: feeds your generators streams that never end, and your decorators functions that fail.

usage (in the lab folder):   python3 check_p13.py            checks your programs
                             python3 check_p13.py solution   checks the reference solutions
"""
import gzip, importlib.util, itertools, os, random, subprocess, sys, tempfile, time
from pathlib import Path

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


L, T = load("logstream"), load("tools")
M = L.Message


def same(got, want, what):
    if got != want:
        raise Wrong(f"{what}\ngave     {got!r}\nexpected {want!r}")


class Feed:
    """An iterator that counts what is taken from it, and stops the test if somebody tries to take everything."""

    def __init__(self, items, limit=2000):
        self.it, self.taken, self.limit = iter(items), 0, limit

    def __iter__(self):
        return self

    def __next__(self):
        if self.taken >= self.limit:
            raise Wrong(f"it took {self.taken} items from a stream that never ends: it is not lazy")
        x = next(self.it)
        self.taken += 1
        return x


def lazily(f, items, n, most, what):
    """f(an endless feed) must give n results, taking no more than `most` items, and nothing before it is asked."""
    feed = Feed(items)
    it = iter(f(feed))
    same(feed.taken, 0, f"{what}: items taken from the input before the first result was asked for")
    out = list(itertools.islice(it, n))
    same(len(out), n, f"{what}: how many of the first {n} results came")
    if feed.taken > most:
        raise Wrong(f"{what}: for {n} results it took {feed.taken} items, and {most} are enough")
    return out


# ---------------------------------------------------------------- part 1: logstream
def t_lines():
    with tempfile.TemporaryDirectory() as d:
        text = "0 INFO start\n\n   5 WARN hot \n\t\n9 ERROR µA too high"
        want = ["0 INFO start", "5 WARN hot", "9 ERROR µA too high"]
        p, z, e = Path(d, "a.log"), Path(d, "b.log.gz"), Path(d, "empty.log")
        p.write_text(text, encoding="utf-8")
        with gzip.open(z, "wt", encoding="utf-8") as f:
            f.write(text)
        e.write_text("")
        same(list(L.read_lines(str(p))), want, f"read_lines() of a file holding {text!r}")
        same(list(L.read_lines(str(z))), want, "read_lines() of the same file compressed, b.log.gz")
        same(list(L.read_lines(p)), want, "read_lines() of a pathlib.Path")
        same(list(L.read_lines(str(e))), [], "read_lines() of an empty file")
        try:
            g = L.read_lines(str(Path(d, "missing.log")))
        except FileNotFoundError:
            raise Wrong("read_lines() opened the file before the first line was asked for: make it a generator")
        try:
            next(g)
        except FileNotFoundError:
            return
        raise Wrong("read_lines() of a file that does not exist should raise FileNotFoundError at the first next()")


def t_parse():
    lines = ["0 INFO start", "hello", "12 ERROR", "x9 WARN a", "15 FATAL b", "-3 INFO c", "20  WARN  two  words", "", "7 ERROR z"]
    same(list(L.parse(lines)), [M(0, "INFO", "start"), M(20, "WARN", "two  words"), M(7, "ERROR", "z")], f"parse({lines})")
    got = next(iter(L.parse(["5 INFO a"])))
    if not isinstance(got, M):
        raise Wrong(f"parse() should yield Message objects, not {type(got).__name__}")
    lazily(L.parse, (f"{i} INFO m" for i in itertools.count()), 3, 3, "parse()")


def t_level():
    ms = [M(1, "INFO", "a"), M(2, "ERROR", "b"), M(3, "WARN", "c"), M(4, "INFO", "d")]
    for lev, want in [("INFO", ms), ("WARN", ms[1:3]), ("ERROR", ms[1:2])]:
        same(list(L.at_least(ms, lev)), want, f"at_least(messages, {lev!r}) of {ms}")
    endless = (M(i, "ERROR" if i % 10 == 9 else "INFO", "m") for i in itertools.count())
    lazily(lambda s: L.at_least(s, "ERROR"), endless, 2, 20, "at_least()")


def t_first():
    same(L.first("abcdef", 3), ["a", "b", "c"], "first('abcdef', 3)")
    same(L.first([1, 2], 5), [1, 2], "first([1, 2], 5)")
    feed = Feed(itertools.count())
    same(L.first(feed, 4), [0, 1, 2, 3], "first() of the numbers 0, 1, 2, ... with n = 4")
    same(feed.taken, 4, "the number of items that first(items, 4) took from its input")
    same(L.first(feed, 0), [], "first(items, 0)")
    same(feed.taken, 4, "the number of items taken after first(items, 0) as well")


def t_before():
    m = [M(i, "ERROR" if i in (0, 3, 4) else "INFO", "m") for i in range(6)]
    same(list(L.before_errors(m, 2)), [(m[0], []), (m[3], [m[1], m[2]]), (m[4], [m[2], m[3]])], "before_errors(messages, 2), with errors at times 0, 3 and 4")
    same(list(L.before_errors(m[:4], 0)), [(m[0], []), (m[3], [])], "before_errors(messages, 0)")
    out = list(L.before_errors(m, 1))
    if len({id(x[1]) for x in out}) != len(out):
        raise Wrong("every result must have a list of its own: yield list(recent), not the deque itself")
    endless = (M(i, "ERROR" if i % 10 == 9 else "INFO", "m") for i in itertools.count())
    lazily(lambda s: L.before_errors(s, 3), endless, 2, 20, "before_errors()")


def t_bursts():
    rng = random.Random(7)
    for _ in range(200):
        t, want = 0, []
        for _ in range(rng.randint(0, 5)):
            t += rng.randint(11, 40)
            group = []
            for k in range(rng.randint(1, 4)):
                t += rng.randint(0, 10) if k else 0
                group.append(M(t, "INFO", "m"))
            want.append(group)
        flat = [m for g in want for m in g]
        got = [[m.time for m in g] for g in L.bursts(flat, 10)]
        same(got, [[m.time for m in g] for g in want], f"bursts() with gap 10 of messages at the times {[m.time for m in flat]}")
    lazily(lambda s: L.bursts(s, 5), (M(i // 3 * 100, "INFO", "m") for i in itertools.count()), 2, 7, "bursts()")


def t_merge():
    a, b, c = [[M(t, "INFO", n) for t in ts] for n, ts in (("a", [1, 5, 9]), ("b", [2, 3, 10]), ("c", []))]
    same([m.time for m in L.merge(a, b, c)], [1, 2, 3, 5, 9, 10], "the times in merge(a, b, c)")
    z, y = M(5, "WARN", "z"), M(5, "INFO", "a")
    same(list(L.merge([z], [y])), [z, y], "merge() of two messages of the same time (the first stream's comes first: compare the times only)")
    same(list(L.merge()), [], "merge() of nothing")
    x = Feed(M(2 * i, "INFO", "x") for i in itertools.count())
    lazily(lambda s: L.merge(s, x), (M(2 * i + 1, "INFO", "s") for i in itertools.count()), 6, 4, "merge()")


# ---------------------------------------------------------------- part 2: tools
def t_timed():
    @T.timed
    def work(a, b=2):
        """Docs."""
        time.sleep(0.02)
        return a * b
    same((work(3), work(3, b=5)), (6, 15), "the results of a decorated function")
    same(work.__name__, "work", "the name of a decorated function (functools.wraps keeps it)")
    same(getattr(work, "calls", "no attribute"), 2, "calls after two calls")
    if not 0.03 < work.seconds < 1:
        raise Wrong(f"two calls took about 0.04 s, but seconds is {work.seconds}")

    @T.timed
    def bad():
        raise KeyError("x")
    same((bad.calls, bad.seconds), (0, 0), "calls and seconds of another function, before any call")
    try:
        bad()
    except KeyError:
        return same(bad.calls, 1, "calls after a call that raised an exception")
    raise Wrong("the function raised KeyError, and the caller never saw it")


def flaky(fails, error):
    def f(x, y=0):
        """Docs."""
        f.calls += 1
        if f.calls <= fails:
            raise error(f"call {f.calls}")
        return x + y
    f.calls = 0
    return f


def t_retry():
    for times, fails in [(3, 0), (3, 2), (1, 0), (5, 4)]:
        f = flaky(fails, OSError)
        same(T.retry(times)(f)(4, y=1), 5, f"@retry({times}) on a function that fails {fails} times: the result")
        same(f.calls, fails + 1, f"@retry({times}) on a function that fails {fails} times: the number of calls")
    f = flaky(9, OSError)
    g = T.retry(3)(f)
    same(g.__name__, "f", "the name of a function decorated with @retry(3)")
    try:
        got = g(1)
    except OSError as e:
        same((str(e), f.calls), ("call 3", 3), "@retry(3) on a function that always fails: the last message and the number of calls")
    else:
        raise Wrong(f"@retry(3) on a function that always fails should let the last exception out, but it returned {got!r}")


def t_retry_on():
    f = flaky(1, ValueError)
    try:
        T.retry(3, on=OSError)(f)(1)
    except ValueError:
        same(f.calls, 1, "@retry(3, on=OSError) on a function that raises ValueError: the number of calls")
    else:
        raise Wrong("@retry(3, on=OSError) must not catch a ValueError")
    f = flaky(2, FileNotFoundError)
    same(T.retry(3, on=OSError)(f)(1, 1), 2, "@retry(3, on=OSError) with FileNotFoundError, which is a kind of OSError")


def t_remember():
    f = flaky(0, OSError)
    g = T.remember(f)
    same([g(1, 2), g(1, 2), g(2, 1), g(1, 2)], [3, 3, 3, 3], "results of a function decorated with @remember")
    same(f.calls, 2, "how often it ran, for calls with (1, 2), (1, 2), (2, 1) and (1, 2)")
    same((g.__name__, g.known), ("f", {(1, 2): 3, (2, 1): 3}), "its name, and known")

    @T.remember
    def none(x):
        none_ran.append(x)
    none_ran = []
    none(1), none(1)
    same(none_ran, [1], "a function that returns None, called twice with 1: the calls that ran")

    @T.remember
    def fib(n):
        return n if n < 2 else fib(n - 1) + fib(n - 2)
    same(fib(90), 2880067194370816120, "fib(90) with @remember")


def t_watch():
    with T.Stopwatch() as w:
        inside = w.seconds
        time.sleep(0.03)
    same(inside, None, "w.seconds inside the block")
    if w.seconds is None or not 0.02 < w.seconds < 1:
        raise Wrong(f"the block took about 0.03 s, but w.seconds is {w.seconds}")
    w2 = T.Stopwatch()
    try:
        with w2:
            raise ValueError("x")
    except ValueError:
        if w2.seconds is None:
            raise Wrong("w.seconds is not set when the block raises an exception")
        return
    raise Wrong("the block raised ValueError, and Stopwatch swallowed it: __exit__ must not return True")


def t_safe():
    with tempfile.TemporaryDirectory() as d:
        p = Path(d, "r.rpt")
        with T.safe_write(str(p)) as f:
            f.write("slack 0.1 µs\n")
            f.flush()
            same(sorted(os.listdir(d)), ["r.rpt.part"], "the files in the folder while the block is running")
        same(sorted(os.listdir(d)), ["r.rpt"], "the files in the folder after the block")
        same(p.read_text(encoding="utf-8"), "slack 0.1 µs\n", "what is in r.rpt")
        with T.safe_write(p) as f:
            f.write("new")
        same(p.read_text(), "new", "what is in r.rpt after it has been written a second time")


def t_safe_fail():
    with tempfile.TemporaryDirectory() as d:
        p = Path(d, "r.rpt")
        p.write_text("old")
        try:
            with T.safe_write(str(p)) as f:
                f.write("half a rep")
                raise ValueError("crash")
        except ValueError:
            pass
        else:
            raise Wrong("the block raised ValueError, and safe_write swallowed it")
        same(p.read_text(), "old", "what is in r.rpt after the block crashed")
        same(sorted(os.listdir(d)), ["r.rpt"], "the files in the folder after the block crashed")
        same(f.closed, True, "whether the file was closed after the crash")


def t_demo():
    p = subprocess.run([sys.executable, "-B", "demo.py", "20000"], cwd=FOLDER, capture_output=True, text=True, timeout=120)
    if p.stderr:
        raise Wrong(p.stderr.strip().splitlines()[-1])
    for s in ("all_at_once  33 errors", "one_by_one   33 errors", "the longest burst: 44 messages"):
        if s not in p.stdout:
            raise Wrong(f"the demo should say {s!r}")


check("read_lines", t_lines)
check("parse", t_parse)
check("at_least", t_level)
check("first", t_first)
check("before_errors", t_before)
check("bursts", t_bursts)
check("merge", t_merge)
check("@timed", t_timed)
check("@retry: how many calls", t_retry)
check("@retry: which exceptions", t_retry_on)
check("@remember", t_remember)
check("Stopwatch", t_watch)
check("safe_write: the block ends well", t_safe)
check("safe_write: the block crashes", t_safe_fail)
check("demo.py runs", t_demo)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
