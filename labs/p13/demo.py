"""demo: a big log, read in two ways. Finished: nothing to change.

usage:   python3 demo.py            a log of 300 000 lines
         python3 demo.py 2000000    a log of 2 000 000 lines (some 90 MB; give it a minute)
"""
import os
import random
import sys
import tempfile
import tracemalloc

from logstream import at_least, before_errors, bursts, first, parse, read_lines
from tools import Stopwatch, safe_write, timed


def make_lines(n):
    """Yield the lines of a log, made up as they are needed."""
    rng, t = random.Random(13), 0
    for i in range(n):
        t += rng.choice([2, 5, 10, 400])
        level = rng.choices(["INFO", "WARN", "ERROR"], [980, 19, 1])[0]
        yield f"{t} {level} transaction {i} on port {rng.randrange(8)}\n"


@timed
def all_at_once(path):
    with open(path, encoding="utf-8") as f:
        messages = list(parse(f.read().splitlines()))
    return sum(1 for m in messages if m.level == "ERROR")


@timed
def one_by_one(path):
    return sum(1 for m in at_least(parse(read_lines(path)), "ERROR"))


def peak_mb(f, *args):
    """Run f, and return its result with the most memory it held at any moment."""
    tracemalloc.start()
    result = f(*args)
    peak = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    return result, peak / 1e6


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 300_000
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "big.log")
        with safe_write(path) as f:
            f.writelines(make_lines(n))
        print(f"log: {n} lines, {os.path.getsize(path) / 1e6:.1f} MB")

        for f in (all_at_once, one_by_one):
            errors, mb = peak_mb(f, path)
            print(f"{f.__name__:<12} {errors} errors, {mb:8.2f} MB of memory, {f.seconds:.2f} s")

        with Stopwatch() as w:
            error, recent = first(before_errors(parse(read_lines(path)), 2), 1)[0]
        print(f"the first error, and the 2 messages before it, found in {w.seconds * 1000:.1f} ms:")
        for m in recent + [error]:
            print("   ", m.time, m.level, m.text)

        longest = max(bursts(parse(read_lines(path)), 50), key=len)
        print(f"the longest burst: {len(longest)} messages, from {longest[0].time} to {longest[-1].time} ns")
