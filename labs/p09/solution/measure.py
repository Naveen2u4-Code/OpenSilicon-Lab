"""measure: time a function fairly. P09 lab, reference solution."""
import time


def best_time(fn, data, repeats=3):
    """Call fn(copy of data) `repeats` times and return the shortest time taken, in seconds.

    Each call gets its own fresh copy (list(data)), so a function that changes its argument cannot
    hand the next call data that is already sorted, and data itself never changes.
    """
    best = float("inf")
    for _ in range(repeats):
        arg = list(data)
        t0 = time.perf_counter()
        fn(arg)
        best = min(best, time.perf_counter() - t0)
    return best


def ratios(times):
    """For a doubling experiment: each time divided by the one before. [1, 2, 8] -> [2.0, 4.0]."""
    return [b / a for a, b in zip(times, times[1:])]
