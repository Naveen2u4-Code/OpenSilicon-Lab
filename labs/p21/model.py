"""P21 exercise. Complete both methods, then run python3 check_p21.py."""
from collections import deque


class Fifo:
    def __init__(self, depth=8):
        self.depth = depth
        self.q = deque()

    def snapshot(self):
        """Return (count, empty, full, head). Use None for an invalid head."""
        raise NotImplementedError("implement snapshot")

    def step(self, push, pop, data):
        """Apply one edge and return the byte removed, or None."""
        # Decide both permissions before changing the queue.
        raise NotImplementedError("implement step")
