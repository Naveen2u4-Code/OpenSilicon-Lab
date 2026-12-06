#!/usr/bin/env python3
"""P08 lab checker: calls first_error() with hundreds of generated texts, schedule() and makespan() with
hundreds of job lists, then runs report.py and compares its output line by line.

usage (in the lab folder):   python3 check_p08.py            checks your programs
                             python3 check_p08.py solution   checks the reference solutions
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


libs = {}
for name in ("brackets", "scheduler"):
    try:
        libs[name] = load(name)
    except Exception as e:
        print(f"FAIL  {name}.py does not load: {type(e).__name__}: {e}")
        sys.exit(1)


# ---------------------------------------------------------------- reference answers, written independently
def blank_out(text):
    """The text with every character of comments and strings (quotes and comment markers included) made a
    space, except newlines, so positions do not move."""
    out, i, n = list(text), 0, len(text)
    while i < n:
        if text.startswith("//", i):
            j = text.find("\n", i)
            j = n if j < 0 else j
        elif text.startswith("/*", i):
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
        elif text[i] == '"':
            j = i + 1
            while j < n and text[j] != '"':
                j += 2 if text[j] == "\\" and j + 1 < n and text[j + 1] != "\n" else 1
            j = min(j + 1, n)
        else:
            i += 1
            continue
        for k in range(i, j):
            if out[k] != "\n":
                out[k] = " "
        i = j
    return "".join(out)


def r_first_error(text):
    code = blank_out(text)

    def where(k):
        return code.count("\n", 0, k) + 1, k - (code.rfind("\n", 0, k) + 1) + 1
    opened = []
    for k, ch in enumerate(code):
        if ch in "([{":
            opened.append(k)
        elif ch in ")]}":
            if not opened:
                return (*where(k), f"unexpected '{ch}'")
            o = opened.pop()
            if "([{".index(code[o]) != ")]}".index(ch):
                return (*where(k), f"'{ch}' does not match '{code[o]}' from line {where(o)[0]} col {where(o)[1]}")
    if opened:
        return (*where(opened[-1]), f"'{code[opened[-1]]}' is never closed")
    return None


def r_schedule(jobs, licences):
    order = sorted(range(len(jobs)), key=lambda i: jobs[i][1])          # sorted() is stable: ties keep submission order
    free_at = [0] * licences
    plan = []
    for i in order:
        lic = min(range(licences), key=lambda k: (free_at[k], k))
        name, _, minutes = jobs[i]
        plan.append((name, lic + 1, free_at[lic], free_at[lic] + minutes))
        free_at[lic] += minutes
    return plan


# ---------------------------------------------------------------- generated inputs
rng = random.Random(808)


def nested(depth):
    """A balanced run of brackets and words, with newlines now and then."""
    parts = []
    for _ in range(rng.randint(1, 4)):
        r = rng.random()
        if r < 0.45 and depth < 4:
            o = rng.choice("([{")
            parts.append(o + nested(depth + 1) + ")]}"["([{".index(o)])
        elif r < 0.6:
            parts.append("\n" + " " * rng.randint(0, 6))
        else:
            parts.append(rng.choice(["a", "wr_ptr", " + 1", ":0", "x;", "1'b0", " && ", "if "]))
    return "".join(parts)


def noise():
    return rng.choice(['// note (\n', '/* old: a[3:0) */', '"(%d"', '"a \\" ]"', '// } done\n', '/* {\n ( */', '"}"', "/* ) */"])


def damage(t):
    """Usually break one bracket: delete it, add a stray one, or change its kind."""
    spots = [i for i, ch in enumerate(t) if ch in "()[]{}"]
    r = rng.random()
    if r < 0.25 or not spots:
        return t
    i = rng.choice(spots)
    if r < 0.5:
        return t[:i] + t[i + 1:]
    if r < 0.75:
        return t[:i] + rng.choice("()[]{}") + t[i:]
    return t[:i] + rng.choice("()[]{}".replace(t[i], "")) + t[i + 1:]


plain = [damage(nested(0)) for _ in range(400)] + ["", "abc", ")", "(", "([)]", "a\n  (b]\n", "{\n\n  [\n"]
with_noise = []
for _ in range(400):
    t = nested(0)
    for _ in range(rng.randint(1, 3)):
        k = rng.randint(0, len(t))
        t = t[:k] + noise() + t[k:]
    with_noise.append(damage(t))
with_noise += ['// (\n)', '"(" )', 'a /* ( */ )', '"\\"(" (', "/* never ends (", '"a\\', "x // }"]


def show(x):
    return repr(x) if len(repr(x)) < 120 else repr(x)[:110] + "...'"


def test(lib, fname, cases, label, kind):
    f = getattr(libs[lib], fname, None)
    if f is None:
        check(label, False, f"{lib}.py has no function called {fname}")
        return
    printed = io.StringIO()
    for args, want in cases:
        before = copy.deepcopy(args)
        call = f"{fname}({', '.join(show(a) for a in args)})"
        try:
            with contextlib.redirect_stdout(printed):
                got = f(*args)
        except Exception as e:
            check(label, False, f"{call}\n      stopped with {type(e).__name__}: {e}")
            return
        if args != before:
            check(label, False, f"{fname}() changed what it was given: build a new list, and keep the jobs as they are.")
            return
        if got != want:
            extra = "  (None means the function has no return, or returned nothing)" if got is None and want is not None else ""
            check(label, False, f"{call}\n      returned {got!r}, expected {want!r}{extra}")
            return
    if printed.getvalue():
        check(label, False, f"{fname} printed {printed.getvalue()[:40]!r}: it should only return its answer")
        return
    check(f"{label} ({len(cases)} {kind})", True)


plain.sort(key=len)
with_noise.sort(key=len)
test("brackets", "is_balanced", [((t,), r_first_error(t) is None) for t in plain], "is_balanced", "texts")
test("brackets", "first_error", [((t,), r_first_error(t)) for t in plain], "first_error, brackets only", "texts")
test("brackets", "first_error", [((t,), r_first_error(t)) for t in with_noise], "first_error, with comments and strings", "texts")

job_lists = []
for _ in range(300):
    jobs = [(f"job{i}", rng.randint(1, 4), rng.choice([5, 10, 15, 20, 30, 45, 60])) for i in range(rng.randint(1, 12))]
    job_lists.append((jobs, rng.randint(1, 4)))
job_lists += [([], 2), ([("a", 1, 10)], 3), ([("a", 2, 10), ("b", 1, 10), ("c", 2, 10)], 1)]
job_lists.sort(key=lambda c: len(c[0]))
test("scheduler", "by_priority", [((j,), [x[0] for x in r_schedule(j, 1)]) for j, _ in job_lists], "by_priority", "job lists")
test("scheduler", "schedule", [((j, n), r_schedule(j, n)) for j, n in job_lists], "schedule", "job lists")
test("scheduler", "makespan", [((r_schedule(j, n),), max([e for *_, e in r_schedule(j, n)], default=0)) for j, n in job_lists], "makespan", "plans")


# ---------------------------------------------------------------- report.py, run in the folder being checked
def expected_report():
    m = load("jobs")
    err = r_first_error((FOLDER / "fifo_ctrl.v").read_text())
    lines = ["fifo_ctrl.v: brackets OK" if err is None else f"fifo_ctrl.v line {err[0]} col {err[1]}: {err[2]}"]
    plan = r_schedule(m.JOBS, m.LICENCES)
    lines.append(f"{len(m.JOBS)} jobs on {m.LICENCES} licences:")
    lines += [f"  {n:12} licence {lic}  {s:3} to {e:3} min" for n, lic, s, e in plan]
    lines.append(f"all done at {max(e for *_, e in plan)} min")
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
