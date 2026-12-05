#!/usr/bin/env python3
"""D10 lab: mutation testing of the FIFO testbenches.

A test that passes proves little until you know it can fail. This script makes many small
copies of the clean DUT ("mutants"), each with one deliberate change of the kind a designer
types by mistake (&& for ||, a dropped !, == for !=, the wrong pointer, a constant flipped),
then runs every test against every mutant.

  killed   = at least one test failed: the tests noticed the change   (good)
  survived = every test still passed: the tests cannot tell this design from the right one

mutation score = killed / all mutants. A survivor is either a hole in the tests (add a check
or a stimulus that would catch it) or an "equivalent mutant": a change that does not alter
the behaviour at the pins, which no test can ever kill. Deciding which is the useful part.

usage (from the lab folder):
  python3 scripts/mutate.py                    table of mutants x tests, then the survivors
  python3 scripts/mutate.py --min-score 80     exit 1 if the score is below 80 % (for CI)
  python3 scripts/mutate.py --json build/mutants.json
or simply: make mutate
"""
import argparse, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

RTL = "rtl/sync_fifo.sv"
OUT = "build/mutants"

# (name, pattern, replacement): each match of the pattern on a line of logic is one mutant
OPERATORS = [
    ("&& -> ||", r"&&", "||"),
    ("drop !", r"!(?=[a-z(])", ""),
    ("== -> !=", r"==", "!="),
    ("- -> +", r"(?<=ptr) - (?=\w)", " + "),
    ("^ -> |", r"\^", "|"),
    ("+1 -> +0", r"\+ 1'b1", "+ 1'b0"),
    ("'0 -> '1", r"<= '0", "<= '1"),
    ("1'b1 -> 1'b0 in a constant", r"\{1'b1,", "{1'b0,"),
    ("wptr <-> rptr", r"\b(wptr|rptr)\b", None),          # swap one pointer for the other
    ("posedge -> negedge", r"posedge", "negedge"),
    ("push <-> pop", r"\b(do_push|do_pop)\b(?=\)| wptr| rptr)", None),
    ("drop a condition", r" && !(full|empty)", ""),
    ("^ -> -", r"\^", "-"),
    ("== -> >=", r"==(?= \{)", ">="),
    ("narrow an index", r"\[AW-1:0\]", "[AW-2:0]"),
]

TESTS = [
    ("basic dir", "tb_basic", ["+VEC=vectors/directed.vec"]),
    ("basic rand", "tb_basic", ["+VEC=vectors/random.vec"]),
    ("lay. directed", "tb_layered", ["+TEST=directed"]),
    ("lay. random", "tb_layered", ["+TEST=random", "+SEED=1", "+N=2000"]),
    ("lay. biased", "tb_layered", ["+TEST=biased", "+SEED=1", "+N=2000"]),
    ("random N=40", "tb_layered", ["+TEST=random", "+SEED=1", "+N=40"]),
]


def clean_source(path):
    """The DUT with every `ifdef BUG_n branch removed (the `else branch kept)."""
    out, mode = [], None
    for ln in open(path).read().splitlines():
        s = ln.strip()
        if re.match(r"`ifdef BUG_\d", s):
            mode = "bug"; continue
        if s == "`else" and mode == "bug":
            mode = "else"; continue
        if s == "`endif" and mode:
            mode = None; continue
        if mode != "bug":
            out.append(ln)
    return out


def logic_lines(src):
    """Indices of lines that describe behaviour: assignments and conditions, not declarations."""
    keep = []
    for i, ln in enumerate(src):
        code = ln.split("//")[0]
        if re.search(r"\bassign\b|<=|\bif\b|always_ff", code) and "parameter" not in code:
            keep.append(i)
    return keep


def make_mutants(src):
    muts = []
    for i in logic_lines(src):
        code, _, comment = src[i].partition("//")
        for name, pat, rep in OPERATORS:
            for m in re.finditer(pat, code):
                if rep is None:
                    other = {"wptr": "rptr", "rptr": "wptr", "do_push": "do_pop", "do_pop": "do_push"}[m.group(1)]
                    new = code[:m.start()] + other + code[m.end():]
                else:
                    new = code[:m.start()] + rep + code[m.end():]
                if new == code:
                    continue
                muts.append({"id": len(muts) + 1, "line": i + 1, "op": name,
                             "before": code.strip(), "after": new.strip(), "src": src[:i] + [new] + src[i + 1:]})
    return muts


def run_one(path, top, args, tag):
    exe = f"{OUT}/{tag}_{top}.vvp"
    c = subprocess.run(["iverilog", "-g2012", "-o", exe, path, f"tb/{top}.sv"], capture_output=True, text=True)
    if c.returncode:
        return "compile"
    try:
        r = subprocess.run(["vvp", "-n", exe] + args, capture_output=True, text=True, timeout=60)
    except subprocess.TimeoutExpired:
        return "killed"                                            # a hang is a detected failure too
    return "pass" if re.search(r"^PASS", r.stdout, re.M) else "killed"


def run_mutant(m):
    path = f"{OUT}/m{m['id']:02d}.sv"
    open(path, "w").write("\n".join(m["src"]) + "\n")
    m["res"] = [run_one(path, top, args, f"m{m['id']:02d}") for _, top, args in TESTS]
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--min-score", type=float, default=None, help="exit 1 below this score in %%")
    ap.add_argument("--json", help="also write the results to this file")
    ap.add_argument("-j", type=int, default=os.cpu_count() or 2)
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(["make", "-s", "vectors"], capture_output=True)

    src = clean_source(RTL)
    base = {"id": 0, "src": src}
    run_mutant(base)
    if any(r != "pass" for r in base["res"]):
        sys.exit("the clean DUT does not pass every test: fix that first")

    muts = make_mutants(src)
    with ThreadPoolExecutor(a.j) as ex:
        muts = list(ex.map(run_mutant, muts))
    muts = [m for m in muts if "compile" not in m["res"]]          # a mutant that does not compile is no test

    w = 15
    print(f"mutation testing of {RTL}: {len(muts)} mutants x {len(TESTS)} tests   (K = killed, . = survived)")
    print(f"{'#':>3} {'line':>4}  {'mutation':28}" + "".join(f"{t[0]:>{w}}" for t in TESTS) + "   any")
    for m in muts:
        m["killed"] = "killed" in m["res"]
        print(f"{m['id']:>3} {m['line']:>4}  {m['op']:28}" + "".join(f"{('K' if r == 'killed' else '.'):>{w}}" for r in m["res"])
              + f"   {'K' if m['killed'] else 'SURVIVED'}")
    n = len(muts)
    per = [sum(m["res"][k] == "killed" for m in muts) for k in range(len(TESTS))]
    tot = sum(m["killed"] for m in muts)
    print(f"{'':37}" + "".join(f"{100 * p / n:>{w - 1}.0f}%" for p in per) + f"   {100 * tot / n:.0f}%")
    print(f"\nmutation score: {tot}/{n} = {100 * tot / n:.1f} %")
    surv = [m for m in muts if not m["killed"]]
    if surv:
        print("\nsurvivors (a hole in the tests, or an equivalent mutant?):")
        for m in surv:
            print(f"  #{m['id']} line {m['line']} {m['op']}:\n      was: {m['before']}\n      now: {m['after']}")

    if a.json:
        os.makedirs(os.path.dirname(a.json) or ".", exist_ok=True)
        json.dump({"tests": [t[0] for t in TESTS],
                   "mutants": [{k: m[k] for k in ("id", "line", "op", "before", "after", "res")} for m in muts]},
                  open(a.json, "w"), indent=1)
    if a.min_score is not None and 100 * tot / n < a.min_score:
        print(f"\nFAIL: mutation score {100 * tot / n:.1f} % is below the required {a.min_score} %")
        sys.exit(1)


if __name__ == "__main__":
    main()
