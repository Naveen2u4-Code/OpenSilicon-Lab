#!/usr/bin/env python3
"""P12 lab checker: makes objects of your classes, uses them, and compares what they do.

usage (in the lab folder):   python3 check_p12.py            checks your programs
                             python3 check_p12.py solution   checks the reference solutions
"""
import importlib.util, itertools, random, subprocess, sys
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


K, G = load("calculator"), load("logic")


def same(got, want, what):
    if got != want or type(got) is not type(want) and not isinstance(got, (int, float)):
        raise Wrong(f"{what}\ngave     {got!r}\nexpected {want!r}")


def raises(kind, message, what, f):
    try:
        got = f()
    except kind as e:
        if message is not None:
            same(str(e), message, f"{what} raised {kind.__name__}, and its message")
        return
    except Exception as e:
        raise Wrong(f"{what}\nraised   {type(e).__name__}: {e}\nexpected {kind.__name__}")
    raise Wrong(f"{what}\ngave     {got!r}\nexpected it to raise {kind.__name__}" + (f": {message}" if message else ""))


# ---------------------------------------------------------------- part 1: calculator
def t_arith():
    c = K.Calculator(10)
    r = c.add(5)
    if r is not c:
        raise Wrong(f"c.add(5) must return c itself, so that calls can be chained; it returned {r!r}")
    same(c.value, 15, "Calculator(10), add(5), value")
    same(c.multiply(4).subtract(12).divide(6).value, 8, "... multiply(4).subtract(12).divide(6).value")
    same(K.Calculator().value, 0, "Calculator().value")


def t_readonly():
    c = K.Calculator(3)
    try:
        c.value = 9
    except AttributeError:
        return same(c.value, 3, "Calculator(3).value")
    raise Wrong("c.value = 9 was allowed: make value a property with no setter")


def t_history():
    a, b = K.Calculator(1), K.Calculator(1)
    a.add(5).multiply(2)
    b.subtract(1.5)
    same(a.history, ["+ 5", "* 2"], "history after add(5).multiply(2)")
    same(b.history, ["- 1.5"], "another calculator's history after subtract(1.5)")
    a.divide(3)
    same(a.history, ["+ 5", "* 2", "/ 3"], "history after divide(3) as well")


def t_undo():
    c = K.Calculator(2).add(1).multiply(10)
    if c.undo() is not c:
        raise Wrong("undo() must return the calculator itself")
    same((c.value, c.history), (3, ["+ 1"]), "value and history after add(1).multiply(10).undo() from 2")
    c.undo()
    same((c.value, c.history), (2, []), "... and after one more undo()")
    raises(IndexError, "nothing to undo", "undo() with nothing done", c.undo)


def t_zero():
    c = K.Calculator(7).add(1)
    raises(ZeroDivisionError, None, "divide(0)", lambda: c.divide(0))
    same((c.value, c.history), (8, ["+ 1"]), "value and history after divide(0) failed")


def t_repr():
    same(repr(K.Calculator(15)), "Calculator(15)", "repr(Calculator(15))")
    same(repr(K.EngineeringCalculator(2.5)), "EngineeringCalculator(2.5)", "repr(EngineeringCalculator(2.5))")
    if "__repr__" in vars(K.EngineeringCalculator):
        raise Wrong("EngineeringCalculator should inherit __repr__, not have its own")


def t_eng():
    E = K.EngineeringCalculator
    if not issubclass(E, K.Calculator):
        raise Wrong("EngineeringCalculator must inherit from Calculator")
    same(E(3).power(2).value, 9, "EngineeringCalculator(3).power(2).value")
    same(E(16).sqrt().value, 4.0, "EngineeringCalculator(16).sqrt().value")
    same(E(200).parallel(200).value, 100.0, "EngineeringCalculator(200).parallel(200).value")
    c = E(1).add(8).sqrt().power(3).parallel(9)
    same(c.history, ["+ 8", "sqrt", "** 3", "|| 9"], "its history after add(8).sqrt().power(3).parallel(9)")
    same(c.undo().undo().value, 3.0, "... and its value after undo() twice")
    n = E(-4)
    raises(ValueError, "square root of a negative number", "EngineeringCalculator(-4).sqrt()", n.sqrt)
    same((n.value, n.history), (-4, []), "its value and history after sqrt() failed")


# ---------------------------------------------------------------- part 2: logic
REF = {"And": lambda v: int(all(v)), "Or": lambda v: int(any(v)), "Xor": lambda v: sum(v) % 2, "Nand": lambda v: int(not all(v)), "Nor": lambda v: int(not any(v)), "Not": lambda v: 1 - v[0]}


def t_gate():
    a, b, y = G.Net("a"), G.Net("b"), G.Net("y")
    u = G.Gate("u1", [a, b], y)
    same((u.name, u.inputs == [a, b], u.output is y, y.driver is u), ("u1", True, True, True), "Gate('u1', [a, b], y): its name, whether inputs is [a, b], output is y, and y.driver is the gate")
    raises(ValueError, "net y already has a driver", "a second gate driving y", lambda: G.Gate("u2", [a], y))
    if y.driver is not u:
        raise Wrong("the second gate was refused, but it has still replaced the first as y's driver")
    raises(NotImplementedError, None, "evaluate() of a plain Gate, which must call self.logic()", u.evaluate)


def t_kinds():
    for name, f in REF.items():
        if not hasattr(G, name):
            raise Wrong(f"there is no class {name} yet")
        for n in ([1] if name == "Not" else [1, 2, 3, 4]):
            for vals in itertools.product([0, 1], repeat=n):
                ins = [G.Net(f"i{k}") for k in range(n)]
                for net, v in zip(ins, vals):
                    net.value = v
                y = G.Net("y")
                g = getattr(G, name)("u", ins, y)
                want = f(list(vals))
                got = g.evaluate()
                same(y.value, want, f"{name} with inputs {list(vals)}: the output net")
                same(got, bool(want), f"{name} with inputs {list(vals)}: evaluate() for the first time (the output was 0)")
                same(g.evaluate(), False, f"{name} with inputs {list(vals)}: evaluate() for the second time")


def t_family():
    for child, parent in [("And", "Gate"), ("Or", "Gate"), ("Xor", "Gate"), ("Not", "Gate"), ("Nand", "And"), ("Nor", "Or")]:
        c, p = getattr(G, child, None), getattr(G, parent)
        if c is None:
            raise Wrong(f"there is no class {child} yet")
        if p not in c.__bases__:
            raise Wrong(f"{child} must inherit from {parent}")
        if "evaluate" in vars(c):
            raise Wrong(f"{child} should inherit evaluate(), not have its own")
    for c in ("Nand", "Nor"):
        if "super" not in vars(getattr(G, c))["logic"].__code__.co_names:
            raise Wrong(f"{c}.logic() should use super().logic(values)")
    raises(ValueError, None, "a Not with 2 inputs", lambda: G.Not("u", [G.Net("a"), G.Net("b")], G.Net("y")))
    raises(ValueError, None, "a Not with no inputs", lambda: G.Not("u", [], G.Net("y")))


def t_circuit():
    c = G.Circuit()
    same(len(c), 0, "len() of an empty Circuit")
    n = c.net("a")
    if not isinstance(n, G.Net) or n.name != "a":
        raise Wrong(f"c.net('a') should return a Net called a; it returned {n!r}")
    if c.net("a") is not n:
        raise Wrong("c.net('a') must return the same net the second time, not a new one")
    g = c.add(G.Nand, "u1", ["a", "b"], "y")
    if type(g) is not G.Nand or g.inputs != [c.net("a"), c.net("b")] or g.output is not c.net("y"):
        raise Wrong("c.add(Nand, 'u1', ['a', 'b'], 'y') should return a Nand joined to the circuit's nets a, b and y")
    c.add(G.Not, "u2", ["y"], "z")
    same(len(c), 2, "len() of a circuit with two gates")
    same(len(G.Circuit()), 0, "len() of another, new circuit")


rng = random.Random(1212)


def t_sim():
    for _ in range(150):
        pins = [f"i{k}" for k in range(rng.randint(1, 4))]
        nets, spec = list(pins), []
        for k in range(rng.randint(1, 12)):
            kind = rng.choice(sorted(REF))
            spec.append((kind, f"u{k}", [rng.choice(nets) for _ in range(1 if kind == "Not" else rng.randint(1, 3))], f"n{k}"))
            nets.append(f"n{k}")
        c = G.Circuit()
        for p in pins:
            c.net(p)
        shuffled = spec[:]
        rng.shuffle(shuffled)                  # the gates are not always in a helpful order
        for kind, name, ins, out in shuffled:
            c.add(getattr(G, kind), name, ins, out)
        for _ in range(4):
            v = {p: rng.randint(0, 1) for p in pins}
            want = dict(v)
            for kind, name, ins, out in spec:
                want[out] = REF[kind]([want[i] for i in ins])
            same(c.simulate(v), want, f"a circuit of {shuffled}\nsimulate({v})")


def t_unknown():
    c = G.Circuit()
    c.add(G.Not, "u", ["a"], "y")
    raises(KeyError, None, "simulate({'zz': 1}) on a circuit with no net zz", lambda: c.simulate({"zz": 1}))


def t_loops():
    c = G.Circuit()
    c.add(G.Nor, "u1", ["r", "qb"], "q")
    c.add(G.Nor, "u2", ["s", "q"], "qb")
    for s, r, q in [(1, 0, 1), (0, 0, 1), (0, 1, 0), (0, 0, 0)]:
        same(c.simulate({"s": s, "r": r})["q"], q, f"a latch of two Nors: q when s = {s} and r = {r}")
    ring = G.Circuit()
    ring.add(G.Not, "u", ["n"], "n")
    raises(RuntimeError, "the circuit does not settle", "settle() of an inverter that drives itself", ring.settle)


def t_demo():
    p = subprocess.run([sys.executable, "-B", "demo.py"], cwd=FOLDER, capture_output=True, text=True, timeout=60)
    if p.stderr:
        raise Wrong(p.stderr.strip().splitlines()[-1])
    for s in ("4-bit adder: 20 gates, 256 additions, 0 wrong", "ring of 3 inverters: the circuit does not settle", "220 || 330 = 132.0 ohms"):
        if s not in p.stdout:
            raise Wrong(f"the demo should say {s!r}")


check("Calculator: arithmetic and chaining", t_arith)
check("Calculator: value is read-only", t_readonly)
check("Calculator: history", t_history)
check("Calculator: undo", t_undo)
check("Calculator: dividing by zero does no harm", t_zero)
check("Calculator: repr", t_repr)
check("EngineeringCalculator", t_eng)
check("Gate", t_gate)
check("the six kinds of gate", t_kinds)
check("the gates' family tree", t_family)
check("Circuit: net, add, len", t_circuit)
check("Circuit: simulate (150 random circuits)", t_sim)
check("Circuit: unknown nets", t_unknown)
check("Circuit: loops", t_loops)
check("demo.py runs", t_demo)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
