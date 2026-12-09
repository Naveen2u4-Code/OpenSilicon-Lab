#!/usr/bin/env python3
"""P14 lab checker: gives your functions reports, Verilog and expressions, easy ones and nasty ones.

usage (in the lab folder):   python3 check_p14.py            checks your programs
                             python3 check_p14.py solution   checks the reference solutions
"""
import importlib.util, random, subprocess, sys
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


T, V = load("timing"), load("vports")
RPT = (HERE / "timing.rpt").read_text()


def same(got, want, what):
    if got != want:
        raise Wrong(f"{what}\ngave     {got!r}\nexpected {want!r}")


def refuses(f, what):
    try:
        got = f()
    except ValueError:
        return
    except Exception as e:
        raise Wrong(f"{what}\nraised   {type(e).__name__}: {e}\nexpected ValueError")
    raise Wrong(f"{what}\ngave     {got!r}\nexpected it to raise ValueError")


# ---------------------------------------------------------------- part 1: timing
def t_stage():
    S = T.Stage
    for line, want in [
        ("   0.499    0.499 ^ a_q_reg[7]/Q (sky130_fd_sc_hd__dfxtp_1)", S(0.499, "a_q_reg[7]/Q", "sky130_fd_sc_hd__dfxtp_1")),
        ("   1.074    1.572 v _0616_/X (sky130_fd_sc_hd__and2_0)\n", S(1.074, "_0616_/X", "sky130_fd_sc_hd__and2_0")),
        ("  -0.012   10.250 v u_core/u_alu/_12_/Y (inv_x4)", S(-0.012, "u_core/u_alu/_12_/Y", "inv_x4")),
        ("            7.000 ^ acc_reg[18]/CLK (sky130_fd_sc_hd__dfxtp_1)", None),
        ("   0.000    1.000 ^ clear (in)", None),
        ("   0.000    0.000   clock clk (rise edge)", None),
        ("  -0.138    6.862   library setup time", None),
        ("Startpoint: a_q_reg[7] (rising edge-triggered flip-flop clocked by clk)", None),
        ("", None),
    ]:
        same(T.stage(line), want, f"stage({line!r})")


def t_paths():
    ps = list(T.read_paths(RPT.splitlines()))
    same(len(ps), RPT.count("Startpoint:"), "the number of paths in timing.rpt")
    for p in ps:
        if not isinstance(p, T.Path):
            raise Wrong(f"read_paths() should yield Path objects, not {type(p).__name__}")
    same([(p.start, p.end) for p in ps[:3]], [("a_q_reg[7]", "acc_reg[18]"), ("clear", "acc_reg[4]"), ("b_q_reg[0]", "acc_reg[13]")], "start and end of the first three paths")
    same([p.kind for p in ps], ["max"] * 9 + ["min"] * 2, "the kinds of the paths")
    same([p.slack for p in ps], [float(x.split()[0]) for x in RPT.splitlines() if " slack (" in x], "the slacks of the paths")


def t_stages():
    for k, (p, block) in enumerate(zip(T.read_paths(RPT.splitlines()), RPT.split("Startpoint:")[1:]), 1):
        rows = [w for w in (x.split() for x in block.splitlines()) if len(w) == 5 and w[2] in "v^" and "/" in w[3]]
        same([tuple(s) for s in p.stages], [(float(w[0]), w[3], w[4].strip("()")) for w in rows], f"the stages of path {k} of timing.rpt")
    if not list(T.read_paths(RPT.splitlines())):
        raise Wrong("read_paths() found no paths")


def t_lazy():
    def feed():
        for block in range(10 ** 6):
            if block > 1:
                raise Wrong("read_paths() read far past the first path before it yielded it")
            yield from RPT.split("\n\n\n")[0].splitlines(keepends=True)
    first = next(iter(T.read_paths(feed())))
    same(first.end, "acc_reg[18]", "the end of the first path")
    with open(HERE / "timing.rpt") as f:
        same(len(list(T.read_paths(f))), RPT.count("Startpoint:"), "the number of paths, read from an open file")


def P(end="q", slack=0.0, cells=()):
    return T.Path("a", end, "max", slack, [T.Stage(0.1, "u/Y", c) for c in cells])


def t_failing():
    ps = [P("a", 0.2), P("b", -0.1), P("c", 0.0), P("d", -0.5), P("e", -0.3)]
    same([p.end for p in T.failing(ps)], ["d", "e", "b"], "the ends of failing(), for slacks a 0.2, b -0.1, c 0.0, d -0.5 and e -0.3")
    same(T.failing(iter(ps[:1])), [], "failing() when no path fails")


def t_bus():
    same(T.bus_names([P("acc_reg[18]"), P("sat"), P("acc_reg[0]")]), ["acc_reg", "sat"], "bus_names() for acc_reg[18], sat and acc_reg[0]")
    same(T.bus_names([P("mem[3]/data_reg[12]"), P("x[1]y")]), ["mem[3]/data_reg", "x[1]y"], "bus_names() for mem[3]/data_reg[12] and x[1]y")


def t_drive():
    h = "sky130_fd_sc_hd__"
    same(T.drive_strengths(P(cells=[h + "a21oi_4", h + "and2_0", h + "dfxtp_1", h + "buf_16", h + "inv_1"])), {4: 1, 0: 1, 1: 2, 16: 1}, "drive_strengths() for a21oi_4, and2_0, dfxtp_1, buf_16 and inv_1")
    same(T.drive_strengths(P(cells=["my_" + h + "inv_2", "inv_x4", h + "macro", h + "sram_32x8"])), {}, "drive_strengths() for " + ", ".join(["my_" + h + "inv_2", "inv_x4", h + "macro", h + "sram_32x8"]))


# ---------------------------------------------------------------- part 2: vports
def t_comments():
    for text, want in [
        ("a // b\nc", "a  \nc"), ("a /* b\n * c */ d", "a   d"), ("/*x*/ y /*z*/", "  y  "), ("a / b * c", "a / b * c"),
        ('s = "http://x"; // url', 's = "http://x";  '), ('p = "/*"; q = "*/";', 'p = "/*"; q = "*/";'), (r't = "a\"//b"; //c', r't = "a\"//b";  '),
        ('// "quoted\n"x"', ' \n"x"'), ("/* // */ a", "  a"), ("// /*\nb // */", " \nb  "),
    ]:
        same(V.strip_comments(text), want, f"strip_comments({text!r})")


def t_tokens():
    same(V.tokens("2*W - 1"), ["2", "*", "W", "-", "1"], "tokens('2*W - 1')")
    same(V.tokens(" (ADDR_W+16)/ -x2 "), ["(", "ADDR_W", "+", "16", ")", "/", "-", "x2"], "tokens(' (ADDR_W+16)/ -x2 ')")
    same(V.tokens("  "), [], "tokens('  ')")
    for bad in ("2 $ 3", "a ? b : c", "W-1]"):
        refuses(lambda: V.tokens(bad), f"tokens({bad!r})")


def t_eval():
    n = {"W": 8, "D": 3}
    for text, want in [("7", 7), ("W", 8), ("W-1", 7), ("2*W-1", 15), ("2+3*4", 14), ("(2+3)*4", 20), ("8-3-2", 3), ("24/4/2", 3), ("7/2", 3), ("-W+10", 2), ("2*-3", -6), ("--5", 5), ("((W))", 8), ("W*(D+1)-(2-1)", 31)]:
        same(V.evaluate(text, n), want, f"evaluate({text!r}, {n})")


def t_eval_random():
    rng = random.Random(14)

    def make(depth):
        k = rng.randrange(6) if depth else rng.randrange(2)
        if k == 0: return str(rng.randint(0, 20))
        if k == 1: return rng.choice("WD")
        if k == 2: return f"({make(depth - 1)})"
        return f"{make(depth - 1)}{rng.choice([' + ', '-', '*', ' *'])}{make(depth - 1)}"
    for _ in range(300):
        text = make(4)
        same(V.evaluate(text, {"W": 8, "D": 3}), eval(text, {"W": 8, "D": 3}), f"evaluate({text!r}, {{'W': 8, 'D': 3}})")


def t_eval_bad():
    same(V.evaluate("W+1", {"W": 8}), 9, "evaluate('W+1', {'W': 8}), a good one for comparison")
    for bad in ("", "2 3", "2+", "*2", "(2", "2)", "()", "Q+1", "2+(3*)"):
        refuses(lambda: V.evaluate(bad, {"W": 8}), f"evaluate({bad!r}, {{'W': 8}})")


def module(text):
    name, params, ports = V.read_module(text)
    return name, params, [tuple(p) for p in ports]


def t_module():
    same(module("module inv (input a, output y); assign y = ~a; endmodule"), ("inv", {}, [("input", "a", 1), ("output", "y", 1)]), "read_module() of an inverter")
    got = module((HERE / "mac.v").read_text())
    same(got, ("mac", {"W": 8, "ACCW": 20}, [("input", "clk", 1), ("input", "rst_n", 1), ("input", "en", 1), ("input", "clear", 1), ("input", "a", 8), ("input", "b", 8), ("output", "acc", 20), ("output", "valid", 1), ("output", "sat", 1)]), "read_module() of mac.v")


def t_module_hard():
    text = """// module fake (input no);
module fifo #(parameter W = 4, parameter D = (W + 1) * 2, AW = D/2)
(
  input  wire clk, rst,
  input  [W-1:0] din, /* x, */ dmask, input push,
  output reg [2*W-1 : 0] wide, output logic signed [0:AW-1] rev,
  inout sda
);
endmodule
module other (input z); endmodule"""
    want = ("fifo", {"W": 4, "D": 10, "AW": 5}, [("input", "clk", 1), ("input", "rst", 1), ("input", "din", 4), ("input", "dmask", 4), ("input", "push", 1), ("output", "wide", 8), ("output", "rev", 5), ("inout", "sda", 1)])
    same(module(text), want, f"read_module() of\n{text}")
    same(module("module tb (); endmodule"), ("tb", {}, []), "read_module('module tb (); endmodule')")
    same(module("module m (input input_valid, output reg_out, output wire [3:0] wires); endmodule")[2], [("input", "input_valid", 1), ("output", "reg_out", 1), ("output", "wires", 4)], "the ports of a module with the names input_valid, reg_out and wires")
    refuses(lambda: V.read_module("// module x (input a);"), "read_module() of a text whose only module is in a comment")


def t_demo():
    p = subprocess.run([sys.executable, "-B", "demo.py"], cwd=FOLDER, capture_output=True, text=True, timeout=60)
    if p.stderr:
        raise Wrong(p.stderr.strip().splitlines()[-1])
    for s in ("11 paths, 3 failing; endpoints: a_q_reg, acc_reg, en_q_reg, sat", "wire [19:0]  acc;", "mac #(.W(8), .ACCW(20)) dut ("):
        if s not in p.stdout:
            raise Wrong(f"the demo should say {s!r}")


check("stage", t_stage)
check("read_paths: endpoints, kinds and slacks", t_paths)
check("read_paths: stages", t_stages)
check("read_paths: one path at a time", t_lazy)
check("failing", t_failing)
check("bus_names", t_bus)
check("drive_strengths", t_drive)
check("strip_comments", t_comments)
check("tokens", t_tokens)
check("evaluate", t_eval)
check("evaluate: 300 random expressions", t_eval_random)
check("evaluate: bad expressions", t_eval_bad)
check("read_module", t_module)
check("read_module: hard cases", t_module_hard)
check("demo.py runs", t_demo)

print(f"\n{ok} passed, {fail} failed")
sys.exit(1 if fail else 0)
