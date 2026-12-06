"""measure: time a function fairly.

P09 lab, part 2. race.py uses these two functions to time your sorts.
Check:  python3 check_p09.py
"""
import time


def best_time(fn, data, repeats=3):
    """Call fn(copy of data) `repeats` times and return the shortest time taken, in seconds.

    Each call gets its own fresh copy (list(data)), so a function that changes its argument cannot
    hand the next call data that is already sorted, and data itself never changes.
    """
    pass   # TODO: make the copy BEFORE starting the clock, and time only the call: time.perf_counter() before and after


def ratios(times):
    """For a doubling experiment: each time divided by the one before. [1, 2, 8] -> [2.0, 4.0]."""
    pass   # TODO: one line; zip(times, times[1:]) pairs each time with the next one
