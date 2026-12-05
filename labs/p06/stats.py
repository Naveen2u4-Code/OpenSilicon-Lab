"""stats: summary statistics of a list of measurements.

P06 lab, part 1. spread() is finished, as an example. Write the other functions so that each one RETURNS
its answer (none of them should print anything) and NONE of them changes the list it is given: the
caller still needs its measurements in their original order afterwards.
Check:  python3 check_p06.py
"""


def spread(xs):
    """Return the smallest and the largest value of xs, as a tuple (lo, hi)."""
    return min(xs), max(xs)


def mean(xs):
    """Return the average of the values in xs (xs has at least one value)."""
    pass   # TODO: one line


def median(xs):
    """Return the middle value of xs once sorted; for an even number of values, the average of the middle two.

    xs itself must not change.
    """
    pass   # TODO: work on a sorted COPY: sorted(xs), not xs.sort()


def fastest(xs, n=3):
    """Return the positions of the n smallest values of xs, smallest first. xs itself must not change.

    fastest([1.2, 0.9, 1.0, 0.95]) == [1, 3, 2]
    """
    pass   # TODO: sort the positions range(len(xs)), with a key that looks up each position's value


def outliers(xs, tol=0.15):
    """Return the positions of the values that differ from the median by more than tol (a fraction) of the median.

    outliers([1.0, 1.1, 0.5, 1.0, 1.6]) == [2, 4]   (median 1.0: 0.5 and 1.6 are more than 0.15 away)
    """
    pass   # TODO: a list comprehension over enumerate(xs)


def histogram(xs, lo, width, bins):
    """Count the values in each of `bins` bins: bin k holds lo + k*width <= x < lo + (k+1)*width.

    Values below lo or at or above lo + bins*width are not counted. Returns a list of bins counts.
    histogram([1, 5, 12, 19, 25, 40], 0, 10, 3) == [2, 2, 1]
    """
    pass   # TODO: start from [0] * bins; the bin of x is int((x - lo) // width)
