"""scheduler: share a few tool licences between many jobs, most urgent first. P08 lab, reference solution."""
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
    waiting = [(priority, i, name, minutes) for i, (name, priority, minutes) in enumerate(jobs)]
    heapq.heapify(waiting)
    free = [(0, lic) for lic in range(1, licences + 1)]     # (minute it becomes free, licence number)
    plan = []
    while waiting:
        priority, i, name, minutes = heapq.heappop(waiting)
        t, lic = heapq.heappop(free)
        plan.append((name, lic, t, t + minutes))
        heapq.heappush(free, (t + minutes, lic))
    return plan


def makespan(plan):
    """Return the minute at which the last job of plan ends (0 for an empty plan)."""
    return max((end for name, lic, start, end in plan), default=0)
