"""stats: summary statistics of a list of measurements. P06 lab, reference solution."""


def spread(xs):
    """Return the smallest and the largest value of xs, as a tuple (lo, hi)."""
    return min(xs), max(xs)


def mean(xs):
    """Return the average of the values in xs (xs has at least one value)."""
    return sum(xs) / len(xs)


def median(xs):
    """Return the middle value of xs once sorted; for an even number of values, the average of the middle two.

    xs itself must not change.
    """
    s = sorted(xs)
    mid = len(s) // 2
    if len(s) % 2 == 1:
        return s[mid]
    return (s[mid - 1] + s[mid]) / 2


def fastest(xs, n=3):
    """Return the positions of the n smallest values of xs, smallest first. xs itself must not change."""
    return sorted(range(len(xs)), key=lambda i: xs[i])[:n]


def outliers(xs, tol=0.15):
    """Return the positions of the values that differ from the median by more than tol (a fraction) of the median."""
    m = median(xs)
    return [i for i, x in enumerate(xs) if abs(x - m) > tol * m]


def histogram(xs, lo, width, bins):
    """Count the values in each of `bins` bins: bin k holds lo + k*width <= x < lo + (k+1)*width.

    Values below lo or at or above lo + bins*width are not counted. Returns a list of bins counts.
    """
    counts = [0] * bins
    for x in xs:
        k = int((x - lo) // width)
        if 0 <= k < bins:
            counts[k] += 1
    return counts
