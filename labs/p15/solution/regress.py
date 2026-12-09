"""regress: compile and run every Verilog test, and say which ones pass. P15 lab, reference solution."""
import argparse
import json
import logging
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import NamedTuple

COMPILER = ["iverilog", "-g2012"]
SIMULATOR = ["vvp", "-n"]

log = logging.getLogger("regress")


class Result(NamedTuple):
    name: str
    status: str
    seconds: float
    detail: str


def find_tests(folder, pattern="*"):
    return sorted(Path(folder).glob(f"tb_{pattern}.v"))


def run(command, timeout):
    log.debug("running: %s", " ".join(map(str, command)))
    return subprocess.run(command, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)


def first_line(text):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return lines[0] if lines else ""


def verdict(test, sources, timeout):
    with tempfile.TemporaryDirectory() as folder:
        program = Path(folder) / "test.vvp"
        try:
            p = run([*COMPILER, "-o", program, test, *sources], timeout)
            if p.returncode != 0:
                return "COMPILE", first_line(p.stderr)
            p = run([*SIMULATOR, program], timeout)
        except subprocess.TimeoutExpired:
            return "TIMEOUT", f"stopped after {timeout} s"
    if p.returncode != 0:
        return "CRASH", first_line(p.stderr)
    lines = [line.strip() for line in p.stdout.splitlines()]
    for line in lines:
        if line.startswith("FAIL"):
            return "FAIL", line
    if "PASS" in lines:
        return "PASS", ""
    return "FAIL", "it never printed PASS"


def run_test(test, sources, timeout=5):
    start = time.perf_counter()
    status, detail = verdict(test, sources, timeout)
    return Result(Path(test).stem, status, time.perf_counter() - start, detail)


def table(results):
    width = max((len(r.name) for r in results), default=0)
    rows = [f"{r.name:<{width}}  {r.status:<7}  {r.detail}".rstrip() for r in results]
    passed = sum(r.status == "PASS" for r in results)
    return "\n".join(rows + [f"{passed} of {len(results)} passed"])


def build_parser():
    p = argparse.ArgumentParser(prog="regress", description="Compile and run every Verilog test.")
    p.add_argument("pattern", nargs="?", default="*", help="run only the tests tb_PATTERN.v")
    p.add_argument("--tests", default="tests", metavar="FOLDER", help="where the tests are")
    p.add_argument("--rtl", default="rtl", metavar="FOLDER", help="where the design is")
    p.add_argument("-t", "--timeout", type=float, default=5, metavar="S", help="seconds allowed for each step")
    p.add_argument("--json", metavar="FILE", help="write the results to FILE as well")
    p.add_argument("-v", "--verbose", action="store_true", help="show the commands")
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.WARNING, format="%(levelname)s: %(message)s")
    tests = find_tests(args.tests, args.pattern)
    if not tests:
        log.error("no tests match tb_%s.v in %s", args.pattern, args.tests)
        return 2
    sources = sorted(Path(args.rtl).glob("*.v"))
    try:
        results = [run_test(t, sources, args.timeout) for t in tests]
    except FileNotFoundError as e:
        log.error("cannot start a program: %s", e)
        return 2
    print(table(results))
    if args.json:
        with open(args.json, "w") as f:
            json.dump([r._asdict() for r in results], f, indent=2)
    return 0 if all(r.status == "PASS" for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
