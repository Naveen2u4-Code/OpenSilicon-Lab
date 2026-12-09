"""regress: compile and run every Verilog test, and say which ones pass. P15 lab, part 2.

Try it:  python3 regress.py
Check:   python3 check_p15.py
"""
import argparse
import json
import logging
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import NamedTuple

COMPILER = ["iverilog", "-g2012"]     # then:  -o PROGRAM  TEST  SOURCE ...
SIMULATOR = ["vvp", "-n"]             # then:  PROGRAM       (-n: stop at $stop, do not wait for the keyboard)

log = logging.getLogger("regress")


class Result(NamedTuple):
    """What became of one test. Finished."""
    name: str           # such as "tb_count"
    status: str         # PASS, FAIL, COMPILE, CRASH or TIMEOUT
    seconds: float
    detail: str         # one line that says why, or "" if it passed


def find_tests(folder, pattern="*"):
    """A sorted list of the Paths of the files tb_PATTERN.v in a folder."""
    return []   # TODO: Path.glob


def run(command, timeout):
    """Run a command, a list of words, and return subprocess.run()'s result, with the output captured as text. Give it
    an empty standard input (stdin=subprocess.DEVNULL), and log the command at level DEBUG."""
    # TODO


def first_line(text):
    """The first line of a text that is not blank, stripped, or "" if there is none. Finished."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return lines[0] if lines else ""


def verdict(test, sources, timeout):
    """Compile a test with the design's source files, run it, and return a tuple (status, detail).

    COMPILE   the compiler's return code is not 0          detail: the first line of its standard error
    TIMEOUT   either step takes longer than timeout        detail: "stopped after 5 s" (the timeout)
    CRASH     the simulator's return code is not 0         detail: the first line of its standard error
    FAIL      a line of its output starts with FAIL        detail: that line
    FAIL      there is no line that is exactly PASS        detail: "it never printed PASS"
    PASS      none of these                                detail: ""

    (Strip each line of the output before you look at it.)"""
    with tempfile.TemporaryDirectory() as folder:       # deleted at the end of the block, with all that is in it
        program = Path(folder) / "test.vvp"             # let the compiler put its result here
        return "CRASH", "verdict() is not written yet"   # TODO


def run_test(test, sources, timeout=5):
    """Run one test and return its Result, with the time taken. Finished."""
    start = time.perf_counter()
    status, detail = verdict(test, sources, timeout)
    return Result(Path(test).stem, status, time.perf_counter() - start, detail)


def table(results):
    """The results as a text, a line for each and one for the total. Finished."""
    width = max((len(r.name) for r in results), default=0)
    rows = [f"{r.name:<{width}}  {r.status:<7}  {r.detail}".rstrip() for r in results]
    passed = sum(r.status == "PASS" for r in results)
    return "\n".join(rows + [f"{passed} of {len(results)} passed"])


def build_parser():
    """The parser for the command line:

        pattern             may be left out; "*" if it is
        --tests FOLDER      "tests" if it is left out
        --rtl FOLDER        "rtl"
        -t, --timeout S     a float; 5
        --json FILE         None
        -v, --verbose       a flag
    """
    p = argparse.ArgumentParser(prog="regress", description="Compile and run every Verilog test.")
    # TODO: six add_argument() calls, each with a help text. For the first, use nargs="?".
    return p


def main(argv=None):
    """Run the tests, print the table, and return the exit code: 0 if every test passed, 1 if not, 2 if no test was
    found or a program could not be started (FileNotFoundError). For code 2, log an error and print no table.

    With --verbose, show log messages of level DEBUG and above; otherwise WARNING and above.
    With --json, also write a JSON list with a dictionary for each result (a NamedTuple has the method _asdict())."""
    args = build_parser().parse_args(argv)
    return 2   # TODO


if __name__ == "__main__":
    sys.exit(main())
