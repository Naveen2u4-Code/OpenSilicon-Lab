"""D10 lab: reference model of the FIFO, written from the specification, not from the RTL.

It knows nothing about pointers or lap bits: a FIFO is a list. The model is used three
ways in the lab: scripts/gen_vectors.py runs it ahead of time to write expected values
into a vector file, the cocotb scoreboard (tests/test_fifo.py) runs it beside the DUT,
and you can run it on its own: python3 tests/fifo_model.py
"""
from collections import deque


class FifoModel:
    def __init__(self, depth=8, width=8):
        self.depth, self.mask = depth, (1 << width) - 1
        self.q = deque()

    # outputs for the current state (what the DUT shows before the next clock edge)
    @property
    def empty(self):
        return len(self.q) == 0

    @property
    def full(self):
        return len(self.q) == self.depth

    @property
    def count(self):
        return len(self.q)

    @property
    def head(self):
        """rdata is only defined while the FIFO is not empty."""
        return self.q[0] if self.q else None

    def step(self, push, pop, wdata=0):
        """One clock edge. Returns (pushed, popped_value) so callers can tell what happened.
        Both decisions are taken from the state before the edge, as in the RTL."""
        do_push = push and not self.full
        do_pop = pop and not self.empty
        popped = self.q.popleft() if do_pop else None
        if do_push:
            self.q.append(wdata & self.mask)
        return do_push, popped


if __name__ == "__main__":
    m = FifoModel(depth=4)
    for i in range(5):
        print(f"push {i}: accepted={m.step(1, 0, i)[0]} count={m.count} full={m.full}")
    print("push+pop while full:", m.step(1, 1, 9), "count", m.count)
    while not m.empty:
        print("pop ->", m.step(0, 1)[1])
    print("pop while empty:", m.step(0, 1), "push+pop while empty:", m.step(1, 1, 7), "count", m.count)
