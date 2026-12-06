"""race: four sorting algorithms against each other, and against Python's own sorted(). P09 lab, part 3.

This file is complete: it only uses your sorts.py and measure.py. Run it once they pass the checker:
    python3 race.py            the full race, under a minute
    python3 race.py quick      small sizes, a few seconds
"""
import random
import sys

from measure import best_time, ratios
from sorts import bubble_sort, insertion_sort, merge_sort, selection_sort

QUICK = "quick" in sys.argv[1:]
SIZES = [50, 100, 200, 400] if QUICK else [250, 500, 1000, 2000]
ALGOS = [("bubble", bubble_sort), ("selection", selection_sort), ("insertion", insertion_sort),
         ("merge", merge_sort), ("sorted()", sorted)]

rng = random.Random(9)
data = {n: [rng.random() for _ in range(n)] for n in SIZES}

# 1. random data, each size twice the one before: the doubling experiment
print("random data, best of 3 runs, in milliseconds")
print(f"{'algorithm':10}" + "".join(f"{'n=' + str(n):>11}" for n in SIZES) + f"{'last x2':>10}")
results = {}
for name, fn in ALGOS:
    times = [best_time(fn, data[n]) for n in SIZES]
    results[name] = times
    print(f"{name:10}" + "".join(f"{t * 1000:11.2f}" for t in times) + f"{ratios(times)[-1]:9.1f}x")

# 2. a text bar chart of the largest size, each bar scaled to the slowest
n = SIZES[-1]
slowest = max(t[-1] for t in results.values())
print(f"\nn = {n}, random data")
for name, times in results.items():
    t = times[-1]
    print(f"{name:10} {'#' * max(1, round(50 * t / slowest)):50} {t * 1000:8.2f} ms")

# 3. the same size, already sorted and reversed: which algorithms notice?
print(f"\nn = {n}, already sorted and reversed data, in milliseconds")
ordered = sorted(data[n])
for name, fn in ALGOS:
    print(f"{name:10} sorted {best_time(fn, ordered) * 1000:9.2f}   reversed {best_time(fn, ordered[::-1]) * 1000:9.2f}")
