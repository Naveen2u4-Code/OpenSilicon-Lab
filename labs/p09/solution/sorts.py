"""sorts: four sorting algorithms and a binary search, written by hand. P09 lab, reference solution.

Every sort returns a NEW sorted list and leaves xs alone; key works as in sorted(): items are compared by key(item).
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
    k = key or (lambda x: x)
    a = list(xs)
    for i in range(len(a)):
        m = i
        for j in range(i + 1, len(a)):
            if k(a[j]) < k(a[m]):
                m = j
        a[i], a[m] = a[m], a[i]
    return a


def insertion_sort(xs, key=None):
    """Take each item in turn and slide it left past the bigger items before it. O(n^2), fast on nearly sorted data. Stable."""
    k = key or (lambda x: x)
    a = list(xs)
    for i in range(1, len(a)):
        item = a[i]
        j = i - 1
        while j >= 0 and k(item) < k(a[j]):
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = item
    return a


def merge(left, right, key=None):
    """Merge two sorted lists into one sorted list. On a tie, the item from left comes first (that keeps merge_sort stable)."""
    k = key or (lambda x: x)
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if k(right[j]) < k(left[i]):
            out.append(right[j])
            j += 1
        else:
            out.append(left[i])
            i += 1
    return out + left[i:] + right[j:]


def merge_sort(xs, key=None):
    """Split in half, sort each half (recursively), merge the two sorted halves. O(n log n). Stable."""
    if len(xs) <= 1:
        return list(xs)
    mid = len(xs) // 2
    return merge(merge_sort(xs[:mid], key), merge_sort(xs[mid:], key), key)


def binary_search(xs, x):
    """Return the position of x in the sorted list xs, or -1 if it is not there. O(log n).
    If x appears more than once, any of its positions will do."""
    lo, hi = 0, len(xs) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if xs[mid] == x:
            return mid
        if xs[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
