#!/usr/bin/env python3
"""P15 lab checker: runs your two programs on folders and tests of its own, in a temporary folder.

usage (in the lab folder):   python3 check_p15.py            checks your programs
                             python3 check_p15.py solution   checks the reference solutions

It does not need Icarus: a small Python program plays the part of the compiler and the simulator. The last check, with
the real Icarus, is skipped if Icarus is not installed.
"""
import contextlib, importlib.util, io, json, logging, shutil, subprocess, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
FOLDER = HERE / "solution" if "solution" in sys.argv[1:] else HERE
sys.dont_write_bytecode = True
ok = fail = skipped = 0


class Wrong(Exception):
    pass


class Skip(Exception):
    pass


def check(name, test):
    global ok, fail, skipped
    detail = ""
    try:
        with tempfile.TemporaryDirectory() as d:
            test(Path(d))
    except Skip as e:
        skipped += 1
        print(f"SKIP  {name}: {e}")
        return
    except Wrong as e:
        detail = str(e)
    except SystemExit as e:
        detail = f"it stopped with exit code {e.code}"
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


O, R = load("organise"), load("regress")


def same(got, want, what):
    if got != want:
        raise Wrong(f"{what}\ngave     {got!r}\nexpected {want!r}")


def call(main, *argv):
    """Run a main(), and return (exit code, what it printed, what it wrote to standard error)."""
    for h in logging.root.handlers[:]:
        logging.root.removeHandler(h)
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = main([str(a) for a in argv])
        except SystemExit as e:
            code = e.code
    return code, out.getvalue(), err.getvalue()


def fill(folder, *names):
    for n in names:
        p = folder / n
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(n)


def files(folder):
    return sorted(p.relative_to(folder).as_posix() for p in folder.rglob("*") if p.is_file())


# ---------------------------------------------------------------- part 1: organise
def t_kind(d):
    for n, want in [("top.v", "verilog"), ("TOP.V", "verilog"), ("a.b.Vcd", "waves"), ("notes.md", "documents"), ("x.zip", None), ("Makefile", None), ("v", None)]:
        same(O.kind_of(n), want, f"kind_of({n!r})")


def t_free(d):
    fill(d, "a.v", "a (2).v", "b.tar.gz")
    same(O.free_name(d / "new.v", set()).name, "new.v", "free_name() for new.v, which does not exist")
    same(O.free_name(d / "a.v", set()).name, "a (3).v", "free_name() for a.v, when a.v and a (2).v exist")
    same(O.free_name(d / "a.v", {d / "a (3).v"}).name, "a (4).v", "... and a (3).v is in taken")


def t_plan(d):
    fill(d, "top.v", "run.log", "photo.JPG", ".hidden.v", "data.bin", "sub/inner.v", "odd.v/x")
    names = [(a.name, b.relative_to(d).as_posix()) for a, b in O.plan(d)]
    same(names, [("photo.JPG", "pictures/photo.JPG"), ("run.log", "logs/run.log"), ("top.v", "verilog/top.v")], "plan() of a folder with top.v, run.log, photo.JPG, .hidden.v, data.bin and two sub-folders, sub and odd.v")
    same(len(files(d)), 7, "the number of files left in the folder after plan(), which must not move anything, and make no folders")
    same((d / "verilog").exists(), False, "whether plan() has made the folder verilog")


def t_clash(d):
    fill(d, "a.v", "verilog/a.v", "verilog/b.v", "b (2).v", "b.v")
    moves = [(a.name, b.name) for a, b in O.plan(d)]
    same(sorted(moves), [("a.v", "a (2).v"), ("b (2).v", "b (2).v"), ("b.v", "b (3).v")], "plan() for a.v, b (2).v and b.v, when verilog/a.v and verilog/b.v exist")


def t_dry(d):
    fill(d, "top.v", "run.log")
    code, out, err = call(O.main, d)
    same(out.splitlines(), ["run.log -> logs/run.log", "top.v -> verilog/top.v", "2 files would be moved; add --go to do it"], "what organise FOLDER printed")
    same((code, files(d)), (0, ["run.log", "top.v"]), "its exit code, and the files: nothing may move without --go")


def t_go(d):
    fill(d, "top.v", "run.log", "verilog/top.v", "keep.bin")
    (d / "top.v").write_text("new")
    code, out, err = call(O.main, d, "--go")
    same((code, out.split()), (0, "2 files moved".split()), "the exit code and output of organise FOLDER --go")
    same(files(d), ["keep.bin", "logs/run.log", "verilog/top (2).v", "verilog/top.v"], "the files afterwards")
    same(((d / "verilog/top.v").read_text(), (d / "verilog/top (2).v").read_text()), ("verilog/top.v", "new"), "what is in verilog/top.v and verilog/top (2).v")
    same(call(O.main, d, "--go")[1].split(), "0 files moved".split(), "the output of a second organise FOLDER --go")


def t_org_cli(d):
    code, out, err = call(O.main, d / "missing")
    same(code, 2, "the exit code for a folder that does not exist")
    fill(d, "top.v")
    p = subprocess.run([sys.executable, "-B", FOLDER / "organise.py", d, "--go", "-v"], capture_output=True, text=True)
    same((p.returncode, "moved top.v" in p.stderr, "moved top.v" in p.stdout), (0, True, False), "organise.py FOLDER --go -v: its exit code, and whether 'moved top.v' is in its standard error and in its standard output")


# ---------------------------------------------------------------- part 2: regress
FAKE = r'''
import sys, time
if sys.argv[1] == "compile":               # compile -o PROGRAM TEST SOURCE...
    out, test = sys.argv[3], sys.argv[4]
    text = open(test).read()
    if "SLOWCOMPILE" in text: time.sleep(20)
    if "SYNTAX" in text: sys.exit("\n  " + test.replace(chr(92), "/").split("/")[-1] + ":3: syntax error\nI give up.")
    open(out, "w").write(text)
    if not sys.argv[5:]: sys.exit("no source files")
else:                                      # simulate PROGRAM
    if sys.stdin.read(): print("who is typing?")
    exec(open(sys.argv[2]).read().replace("//", "#"))
'''


def lab(d, **tests):
    """A folder with tests, a design and tools that only pretend."""
    (d / "tool.py").write_text(FAKE)
    R.COMPILER[:] = [sys.executable, str(d / "tool.py"), "compile"]
    R.SIMULATOR[:] = [sys.executable, str(d / "tool.py"), "simulate"]
    (d / "tests").mkdir()
    (d / "rtl").mkdir()
    (d / "rtl" / "x.v").write_text("")
    for name, text in tests.items():
        (d / "tests" / f"{name}.v").write_text(text)
    return d / "tests", [d / "rtl" / "x.v"]


def t_find(d):
    t, _ = lab(d, tb_b="", tb_a="", helper="", tb_fifo_full="", tb_fifo_empty="")
    (t / "tb_notes.md").write_text("")
    same([p.name for p in R.find_tests(t)], ["tb_a.v", "tb_b.v", "tb_fifo_empty.v", "tb_fifo_full.v"], "find_tests(folder)")
    same([p.name for p in R.find_tests(str(t), "fifo*")], ["tb_fifo_empty.v", "tb_fifo_full.v"], "find_tests(folder, 'fifo*')")


def verdicts(d, cases, timeout=5):
    t, src = lab(d, **{k: v[0] for k, v in cases.items()})
    for k, (text, want) in cases.items():
        same(R.verdict(t / f"{k}.v", src, timeout), want, f"verdict() of a test that {k[3:].replace('_', ' ')}")


def t_pass(d):
    verdicts(d, {
        "tb_passes": ('print("PASS")', ("PASS", "")),
        "tb_passes_after_other_lines": ('print("VCD info: x\\n  PASS  ")', ("PASS", "")),
        "tb_fails": ('print("FAIL: q is 3")', ("FAIL", "FAIL: q is 3")),
        "tb_passes_and_then_fails": ('print("PASS\\n  FAIL late ")', ("FAIL", "FAIL late")),
        "tb_prints_nothing": ("", ("FAIL", "it never printed PASS")),
        "tb_prints_PASSWORD": ('print("PASSWORD ok")', ("FAIL", "it never printed PASS")),
        "tb_prints_PASS_to_standard_error_only": ('print("PASS", file=sys.stderr)', ("FAIL", "it never printed PASS")),
    })


def t_crash(d):
    verdicts(d, {
        "tb_does_not_compile": ("SYNTAX", ("COMPILE", "tb_does_not_compile.v:3: syntax error")),
        "tb_crashes": ('print("PASS"); sys.exit("\\n bad vector \\nmore")', ("CRASH", "bad vector")),
        "tb_crashes_silently": ('print("PASS"); sys.exit(3)', ("CRASH", "")),
    })


def t_timeout(d):
    start = time.perf_counter()
    verdicts(d, {
        "tb_hangs": ('time.sleep(20)', ("TIMEOUT", "stopped after 1 s")),
        "tb_takes_too_long_to_compile": ("SLOWCOMPILE", ("TIMEOUT", "stopped after 1 s")),
    }, timeout=1)
    if time.perf_counter() - start > 8:
        raise Wrong("the tests that hang were not stopped in time: pass timeout= to subprocess.run()")


def t_parser(d):
    p = R.build_parser()
    for argv, want in [
        ([], dict(pattern="*", tests="tests", rtl="rtl", timeout=5, json=None, verbose=False)),
        (["fifo*", "-t", "0.5", "-v"], dict(pattern="fifo*", tests="tests", rtl="rtl", timeout=0.5, json=None, verbose=True)),
        (["--json", "r.json", "--tests", "a", "--rtl=b", "--timeout", "9", "--verbose"], dict(pattern="*", tests="a", rtl="b", timeout=9, json="r.json", verbose=True)),
    ]:
        with contextlib.redirect_stderr(io.StringIO()):
            try:
                got = vars(p.parse_args(argv))
            except SystemExit:
                raise Wrong(f"the parser refused {argv}")
        same(got, want, f"the arguments for the command line {argv}")
    with contextlib.redirect_stderr(io.StringIO()):
        try:
            p.parse_args(["-t", "soon"])
        except SystemExit:
            return
    raise Wrong("the parser accepted -t soon: give --timeout type=float")


def t_main(d):
    t, _ = lab(d, tb_one='print("PASS")', tb_two='print("PASS")', tb_bad='print("FAIL: x")')
    base = ["--tests", t, "--rtl", d / "rtl"]
    code, out, err = call(R.main, *base)
    same((code, out.splitlines()), (1, ["tb_bad  FAIL     FAIL: x", "tb_one  PASS", "tb_two  PASS", "2 of 3 passed"]), "the exit code and output of regress with one test that fails")
    code, out, err = call(R.main, "o*", *base)
    same((code, out.splitlines()), (0, ["tb_one  PASS", "1 of 1 passed"]), "the exit code and output of regress 'o*'")


def t_main_bad(d):
    t, _ = lab(d, tb_one='print("PASS")')
    base = ["--tests", t, "--rtl", d / "rtl"]
    same(call(R.main, *base)[0], 0, "the exit code when the only test passes, for comparison")
    code, out, err = call(R.main, "zzz", *base)
    same((code, out), (2, ""), "the exit code and standard output when no test matches")
    if not err.strip():
        raise Wrong("when no test matches, log an error: nothing came on standard error")
    R.COMPILER[:] = ["no-such-program-p15"]
    code, out, err = call(R.main, *base)
    same((code, out), (2, ""), "the exit code and standard output when the compiler is not installed")


def t_json(d):
    t, _ = lab(d, tb_one='print("PASS")', tb_bad='print("FAIL: x")')
    call(R.main, "--tests", t, "--rtl", d / "rtl", "--json", d / "r.json")
    data = json.loads((d / "r.json").read_text())
    same([(r["name"], r["status"], r["detail"], isinstance(r["seconds"], float)) for r in data], [("tb_bad", "FAIL", "FAIL: x", True), ("tb_one", "PASS", "", True)], "the names, states, details and whether seconds is a float, in the JSON file")


def t_verbose(d):
    t, _ = lab(d, tb_one='print("PASS")')
    base = ["--tests", t, "--rtl", d / "rtl"]
    quiet, loud = call(R.main, *base), call(R.main, "-v", *base)
    same(quiet[2], "", "standard error without -v")
    if "tool.py" not in loud[2]:
        raise Wrong("with -v, the commands should be logged to standard error")
    same(loud[1], quiet[1], "standard output with -v (the table goes there, and the log does not)")


def t_real(d):
    if not shutil.which("iverilog"):
        raise Skip("Icarus (iverilog) is not installed")
    p = subprocess.run([sys.executable, "-B", FOLDER / "regress.py", "-t", "2"], cwd=HERE, capture_output=True, text=True, timeout=60)
    got = {line.split()[0]: line.split()[1] for line in p.stdout.splitlines() if line.startswith("tb_")}
    same(sorted(got), ["tb_clear", "tb_count", "tb_hang", "tb_load", "tb_typo", "tb_wrap"], "the tests in the table")
    same({k: got[k] for k in ("tb_clear", "tb_count", "tb_wrap")}, dict.fromkeys(["tb_clear", "tb_count", "tb_wrap"], "PASS"), "three tests that pass")


check("organise: kind_of", t_kind)
check("organise: free_name", t_free)
check("organise: plan", t_plan)
check("organise: files of the same name", t_clash)
check("organise: without --go", t_dry)
check("organise: with --go", t_go)
check("organise: the command line", t_org_cli)
check("regress: find_tests", t_find)
check("regress: PASS and FAIL", t_pass)
check("regress: COMPILE and CRASH", t_crash)
check("regress: TIMEOUT", t_timeout)
check("regress: the command line", t_parser)
check("regress: exit codes 0 and 1", t_main)
check("regress: exit code 2", t_main_bad)
check("regress: --json", t_json)
check("regress: --verbose", t_verbose)
check("regress: with the real Icarus", t_real)

print(f"\n{ok} passed, {fail} failed" + (f", {skipped} skipped" if skipped else ""))
sys.exit(1 if fail else 0)
