"""Specification model for the D10 fall-through FIFO."""
from collections import deque


class Fifo:
    def __init__(self, depth=8):
        self.depth = depth
        self.q = deque()

    def snapshot(self):
        n = len(self.q)
        return n, n == 0, n == self.depth, self.q[0] if n else None

    def step(self, push, pop, data):
        put = push and len(self.q) < self.depth
        take = pop and bool(self.q)
        removed = self.q.popleft() if take else None
        if put:
            self.q.append(data)
        return removed
