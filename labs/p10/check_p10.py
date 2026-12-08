"""Checker for the P10 lab: graphs and routing.

    python3 check_p10.py            check levelize.py and router.py in this folder
    python3 check_p10.py solution   check the reference solution
"""
import ast
import copy
import importlib.util
import pathlib
import random
import subprocess
import sys
import time
from collections import deque

FOLDER = pathlib.Path(__file__).resolve().parent / (sys.argv[1] if len(sys.argv) > 1 else "")
ok = fail = 0


def check(name, err):
    """err is None if the check passed, or a message saying what is wrong."""
    global ok, fail
    ok += not err
    fail += bool(err)
    print(f"{'FAIL' if err else 'PASS'}  {name}" + (f"\n      {err}" if err else ""))
    return not err


def load(name):
    spec = importlib.util.spec_from_file_location(name, FOLDER / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


try:
    L, R = load("levelize"), load("router")
except Exception as e:
    print(f"FAIL  a file does not load: {type(e).__name__}: {e}")
    sys.exit(1)

rng = random.Random(1010)


class Wrong(Exception):
    pass


def show(x):
    r = repr(x)
    return r if len(r) < 160 else r[:150] + " ..."


def call(mod, fname, *args):
    f = getattr(mod, fname, None)
    if f is None:
        raise Wrong(f"there is no function called {fname}")
    before = copy.deepcopy(args)
    text = f"{fname}({', '.join(show(a) for a in args)})"
    try:
        got = f(*args)
    except RecursionError:
        raise Wrong(f"{text}\n      stopped with a RecursionError: too deep for recursion, use a list as a stack")
    except Exception as e:
        raise Wrong(f"{text}\n      stopped with {type(e).__name__}: {e}")
    if args != before:
        raise Wrong(f"{text}\n      changed what it was given. Build new lists and dicts instead.")
    return got, text


def guard(test):
    try:
        test()
    except Wrong as e:
        return str(e)
    return None


def bad(text, got, want):
    raise Wrong(f"{text}\n      returned {show(got)}, expected {show(want)}" + ("  (None means it returned nothing)" if got is None else ""))


# ---- random netlists: gate k reads earlier gates or pins, then the gates are shuffled
def netlist(n, loop=False):
    gates = []
    for k in range(n):
        ins = []
        for _ in range(rng.randint(1, 3)):
            ins.append(f"w{rng.randrange(k)}" if k and rng.random() < 0.65 else rng.choice(["a", "b", "c"]))
        gates.append([f"u{k}", (rng.choice(["AND", "OR", "XOR"]), ins, f"w{k}")])
    if loop and n > 1:                       # send a later gate's output back to one it depends on
        j = rng.randrange(n - 1)
        for k in range(j + 1, n):
            if f"w{j}" in gates[k][1][1]:
                gates[j][1][1].append(f"w{k}")
                break
        else:
            gates[j][1][1].append(f"w{j}")
    rng.shuffle(gates)
    return dict(gates)


def ref_graph(gates):
    return {g: [h for h in gates if gates[g][2] in gates[h][1]] for g in gates}


def ref_level(gates):
    driver = {v[2]: k for k, v in gates.items()}
    memo = {}

    def lev(g):
        if g not in memo:
            memo[g] = 1 + max((lev(driver[x]) for x in gates[g][1] if x in driver), default=0)
        return memo[g]
    return {g: lev(g) for g in gates}


good = [netlist(rng.randint(0, 12)) for _ in range(150)]
good.sort(key=len)
loops = [netlist(rng.randint(2, 10), loop=True) for _ in range(60)]


def t_build():
    for g in good + loops:
        got, text = call(L, "build_graph", g)
        want = ref_graph(g)
        if not isinstance(got, dict) or set(got) != set(want) or any(not isinstance(got[k], list) or sorted(got[k]) != sorted(want[k]) for k in want):
            bad(text, got, want)


def verify_order(got, text, graph):
    if not isinstance(got, list):
        bad(text, got, "a list of all the gates")
    if sorted(got) != sorted(graph):
        raise Wrong(f"{text}\n      returned {show(got)}: every gate must be there exactly once")
    place = {g: i for i, g in enumerate(got)}
    for g in graph:
        for d in graph[g]:
            if place[g] > place[d]:
                raise Wrong(f"{text}\n      returned {show(got)}, but {g} drives {d}, so {g} must come first")


def t_topo():
    for n in good:
        g = ref_graph(n)
        got, text = call(L, "topo_order", g)
        verify_order(got, text, g)


def none_for_loops(fname, args):
    for a in args:
        got, text = call(L, fname, a)
        if got is not None:
            raise Wrong(f"{text}\n      returned {show(got)}, but this netlist has a loop: expected None")


def chain(n):
    return {f"u{k}": [f"u{k + 1}"] if k < n - 1 else [] for k in range(n)}


def timed(limit, what, fn):
    t0 = time.perf_counter()
    got = fn()
    t = time.perf_counter() - t0
    if t > limit:
        raise Wrong(f"{what} took {t:.1f} s; it should take well under {limit} s. Are you searching a list with `in`, using pop(0), or visiting things twice?")
    return got


def t_topo_big():
    g = chain(20000)
    got, text = timed(2, "topo_order on a chain of 20,000 gates", lambda: call(L, "topo_order", g))
    verify_order(got, text, g)


def t_graphlib():
    tree = ast.parse((FOLDER / "levelize.py").read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module] if isinstance(node, ast.ImportFrom) else []
        if "graphlib" in names:
            raise Wrong("levelize.py imports graphlib: write the topological sort yourself")


def t_levels():
    for n in good:
        got, text = call(L, "find_levels", n)
        want = ref_level(n)
        if got != want:
            bad(text, got, want)


def ref_cone(graph, g):
    seen, todo = set(), list(graph[g])
    while todo:
        x = todo.pop()
        if x not in seen:
            seen.add(x)
            todo += graph[x]
    return seen


def t_cone():
    for n in good + loops:
        g = ref_graph(n)
        for gate in g:
            got, text = call(L, "fanout_cone", g, gate)
            want = ref_cone(g, gate)
            if got != want:
                bad(text, got, want)


def t_cone_big():
    g = chain(20000)
    got, _ = timed(2, "fanout_cone on a chain of 20,000 gates", lambda: call(L, "fanout_cone", g, "u0"))
    if got != set(g) - {"u0"}:
        raise Wrong("fanout_cone of the first gate of a chain of 20,000 should hold the other 19,999")


def grid_of(h, w, blocked):
    return ["".join("#" if rng.random() < blocked else "." for _ in range(w)) for _ in range(h)]


def ref_next(grid, sq):
    r, c = sq
    return [(a, b) for a, b in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)) if 0 <= a < len(grid) and 0 <= b < len(grid[0]) and grid[a][b] == "."]


def ref_dist(grid, start):
    dist, q = {start: 0}, deque([start])
    while q:
        s = q.popleft()
        for n in ref_next(grid, s):
            if n not in dist:
                dist[n] = dist[s] + 1
                q.append(n)
    return dist


def t_next():
    for _ in range(60):
        grid = grid_of(rng.randint(1, 5), rng.randint(1, 6), 0.3)
        for r in range(len(grid)):
            for c in range(len(grid[0])):
                got, text = call(R, "neighbours", grid, (r, c))
                want = ref_next(grid, (r, c))
                if not isinstance(got, list) or sorted(got) != sorted(want):
                    bad(text, got, want)


def verify_path(got, text, grid, start, goal, dist):
    if not isinstance(got, list):
        bad(text, got, "a list of squares")
    want = dist + 1
    if not got or got[0] != start or got[-1] != goal:
        raise Wrong(f"{text}\n      returned {show(got)}: a route must begin with {start} and end with {goal}")
    for a, b in zip(got, got[1:]):
        if b not in ref_next(grid, a):
            raise Wrong(f"{text}\n      steps from {a} to {b}, which is not a free neighbouring square")
    if len(got) != want:
        raise Wrong(f"{text}\n      returned a route of {len(got)} squares; the shortest has {want}. Use a queue (popleft), and mark a square when you first reach it")


def route_cases():
    for _ in range(300):
        grid = grid_of(rng.randint(1, 8), rng.randint(2, 10), rng.choice([0, 0.2, 0.35]))
        free = [(r, c) for r, row in enumerate(grid) for c, x in enumerate(row) if x == "."]
        if free:
            yield grid, rng.choice(free), rng.choice(free)


cases = list(route_cases())
cases.sort(key=lambda x: len(x[0]) * len(x[0][0]))


def t_route():
    for grid, s, g in cases:
        d = ref_dist(grid, s)
        if g in d:
            got, text = call(R, "route", grid, s, g)
            verify_path(got, text, grid, s, g, d[g])


def t_none():
    for grid, s, g in cases:
        if g not in ref_dist(grid, s):
            got, text = call(R, "route", grid, s, g)
            if got != []:
                bad(text, got, [])


def t_route_big():
    grid = ["." * 150] * 150
    got, text = timed(3, "route across an empty 150 x 150 grid", lambda: call(R, "route", grid, (0, 0), (149, 149)))
    verify_path(got, text, grid, (0, 0), (149, 149), 298)


def t_report():
    try:
        p = subprocess.run([sys.executable, "report.py"], cwd=FOLDER, capture_output=True, text=True, timeout=30)
    except subprocess.TimeoutExpired:
        raise Wrong("still running after 30 seconds")
    if p.stderr:
        raise Wrong(p.stderr.strip().splitlines()[-1])
    for s in ("longest path: 9 gates", "512 additions: 0 wrong", "combinational loop found", "ROUTING"):
        if s not in p.stdout:
            raise Wrong(f"the report should say {s!r}")


check(f"build_graph ({len(good + loops)} netlists)", guard(t_build))
topo = check(f"topo_order ({len(good)} netlists)", guard(t_topo))
check("topo_order finds loops", guard(lambda: none_for_loops("topo_order", [ref_graph(n) for n in loops])) if topo else "get topo_order right first")
check("topo_order is fast (20,000 gates)", guard(t_topo_big) if topo else "get topo_order right first")
check("levelize.py does not use graphlib", guard(t_graphlib))
lev = check(f"find_levels ({len(good)} netlists)", guard(t_levels))
check("find_levels finds loops", guard(lambda: none_for_loops("find_levels", loops)) if lev else "get find_levels right first")
check("fanout_cone (every gate of every netlist)", guard(t_cone))
check("fanout_cone goes deep (20,000 gates)", guard(t_cone_big))
check("neighbours (60 grids)", guard(t_next))
rt = check("route finds a shortest route", guard(t_route))
check("route returns [] when there is none", guard(t_none))
check("route is fast (150 x 150 grid)", guard(t_route_big) if rt else "get route right first")
check("report.py runs", guard(t_report))

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
