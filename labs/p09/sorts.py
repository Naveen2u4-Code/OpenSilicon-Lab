"""sorts: four sorting algorithms and a binary search, written by hand.

P09 lab, part 1. bubble_sort() is finished, as an example of the rules every function here follows:
  * it returns a NEW sorted list: a = list(xs) first, and work on a; xs itself must not change;
  * it compares items by key(item), as sorted() does; with no key, by the items themselves.
Do not call sorted() or .sort() here: the point is to write the algorithms yourself.
Check:  python3 check_p09.py
"""


def bubble_sort(xs, key=None):
    """Repeatedly swap neighbours that are out of order. O(n^2). Stable."""
    k = key or (lambda x: x)
    a = list(xs)
    for end in range(len(a) - 1, 0, -1):
        swapped = False
        for i in range(end):
            if k(a[i + 1]) < k(a[i]):
                a[i], a[i + 1] = a[i + 1], a[i]
                swapped = True
        if not swapped:            # a pass with no swaps: already sorted
            break
    return a


def selection_sort(xs, key=None):
    """Find the smallest of the unsorted part and swap it to the front of that part. O(n^2). Not stable."""
    pass   # TODO: for each position i, find the position m of the smallest item from i onwards, then swap a[i] and a[m]


def insertion_sort(xs, key=None):
    """Take each item in turn and slide it left past the bigger items before it. O(n^2), fast on nearly sorted data. Stable."""
    pass   # TODO: for i from 1: item = a[i]; move every bigger item before it one place right; put item in the gap.
           #       Use < (not <=) when comparing, so equal items never pass each other: that keeps it stable.


def merge(left, right, key=None):
    """Merge two sorted lists into one sorted list. On a tie, the item from left comes first (that keeps merge_sort stable)."""
    pass   # TODO: two positions i and j; repeatedly append the smaller front item; then add whatever is left over


def merge_sort(xs, key=None):
    """Split in half, sort each half (recursively), merge the two sorted halves. O(n log n). Stable."""
    pass   # TODO: base case: a list of 0 or 1 items is sorted (return a copy). Otherwise sort xs[:mid] and xs[mid:]
           #       with merge_sort itself, and merge the results. Pass key on to both.


def binary_search(xs, x):
    """Return the position of x in the sorted list xs, or -1 if it is not there. O(log n).
    If x appears more than once, any of its positions will do."""
    pass   # TODO: lo and hi mark the part of xs that could still hold x; look at the middle and keep one half
