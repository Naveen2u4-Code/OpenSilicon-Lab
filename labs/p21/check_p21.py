"""Run with Python alone. Add 'solution' to check the reference model."""
import sys

if sys.argv[1:] == ["solution"]:
    from solution.model import Fifo
elif not sys.argv[1:]:
    from model import Fifo
else:
    sys.exit("usage: python3 check_p21.py [solution]")


def check():
    fifo = Fifo(3)
    empty = (0, True, False, None)
    assert fifo.snapshot() == empty, "initial state"
    # (request, data, removed byte, expected post-edge contents)
    cases = [
        ("pop", 0, None, []),
        ("both", 0, None, [0]),
        ("idle", 99, None, [0]),
        ("push", 23, None, [0, 23]),
        ("both", 42, 0, [23, 42]),
        ("push", 255, None, [23, 42, 255]),
        ("push", 77, None, [23, 42, 255]),
        ("both", 88, 23, [42, 255]),
        ("pop", 0, 42, [255]),
        ("pop", 0, 255, []),
    ]
    for i, (op, data, removed, q) in enumerate(cases, 1):
        result = fifo.step(op in ("push", "both"), op in ("pop", "both"), data)
        state = len(q), not q, len(q) == 3, q[0] if q else None
        assert result == removed, f"edge {i} {op}: expected removed={removed}, got {result}"
        assert fifo.snapshot() == state, f"edge {i} {op}: expected {state}, got {fifo.snapshot()}"
    print(f"Model PASS · {len(cases)} edges")


if __name__ == "__main__":
    check()
