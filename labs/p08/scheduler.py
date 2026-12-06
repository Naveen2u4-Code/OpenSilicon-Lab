"""scheduler: share a few tool licences between many jobs, most urgent first.

P08 lab, part 2. by_priority() is finished, as an example of heapq as a priority queue: the heap holds
tuples, and tuples compare item by item, so (priority, submission number, name) puts the most urgent job
first and breaks a tie by submission order. Write schedule() and makespan().
Check:  python3 check_p08.py
"""
import heapq


def by_priority(jobs):
    """jobs: a list of (name, priority, minutes). Return the names in the order they would run on ONE licence:
    lowest priority number first, and jobs with the same priority in the order they were submitted."""
    heap = [(priority, i, name) for i, (name, priority, minutes) in enumerate(jobs)]
    heapq.heapify(heap)
    return [heapq.heappop(heap)[2] for _ in range(len(heap))]


def schedule(jobs, licences):
    """Run every job on one of `licences` licences, numbered 1, 2, ...; all jobs are waiting at minute 0.

    Whenever a licence becomes free, the waiting job that comes first by priority (ties: submission order)
    starts on it at once. If several licences are free at the same minute, the lowest-numbered one is used.
    Return a list of (name, licence, start, end) tuples, in the order the jobs start. jobs must not change.
    """
    pass   # TODO: TWO heaps. One holds the waiting jobs, as in by_priority(). The other holds the licences
           #       as (minute it becomes free, licence number): at the start, (0, 1), (0, 2), ...
           #       Take the next job and the licence that is free first; the job runs from that minute;
           #       push the licence back with the minute the job ends.


def makespan(plan):
    """Return the minute at which the last job of plan ends (0 for an empty plan)."""
    pass   # TODO: one line; max() has a default= for an empty sequence
