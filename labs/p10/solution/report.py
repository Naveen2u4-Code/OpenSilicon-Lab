"""report: use levelize.py and router.py on the lab's adder and routing grid. Finished: nothing to change."""
from collections import defaultdict

from levelize import build_graph, fanout_cone, find_levels, topo_order
from netlist import ADDER, GRID, LATCH, NETS
from router import route

LOGIC = {"AND": lambda a, b: a & b, "OR": lambda a, b: a | b, "XOR": lambda a, b: a ^ b, "NAND": lambda a, b: 1 - (a & b)}


def add(order, a, b, c0):
    """Simulate the adder: evaluate every gate once, in topological order."""
    value = {"c0": c0}
    for i in range(4):
        value[f"a{i}"], value[f"b{i}"] = a >> i & 1, b >> i & 1
    for g in order:
        kind, ins, out = ADDER[g]
        value[out] = LOGIC[kind](*[value[n] for n in ins])
    return sum(value[f"s{i}"] << i for i in range(4)) + (value["c4"] << 4)


print("LEVELS OF THE ADDER")
levels = find_levels(ADDER)
rows = defaultdict(list)
for g, n in levels.items():
    rows[n].append(f"{g}:{ADDER[g][2]}")
for n in sorted(rows):
    print(f"  level {n}:  " + "  ".join(sorted(rows[n])))
print(f"  longest path: {max(levels.values())} gates")
graph = build_graph(ADDER)
print(f"  a change at u1 can reach {len(fanout_cone(graph, 'u1'))} of the other {len(graph) - 1} gates")

order = topo_order(graph)
wrong = [(a, b, c) for a in range(16) for b in range(16) for c in (0, 1) if add(order, a, b, c) != a + b + c]
print(f"  simulated all 512 additions: {len(wrong)} wrong")
print("  latch:", "combinational loop found" if find_levels(LATCH) is None else "no loop?")

print("\nROUTING")


def put(square, char):
    r, c = square
    grid[r] = grid[r][:c] + char + grid[r][c + 1:]


grid = list(GRID)
for name, pins in NETS.items():           # the pins of every net block the other nets
    for square in pins:
        put(square, name)
for name, (start, goal) in NETS.items():
    put(start, ".")                       # ... but not the net itself
    put(goal, ".")
    path = route(grid, start, goal)
    print(f"  net {name}: " + (f"{len(path) - 1} squares long" if path else "NO ROUTE"))
    for square in [start, goal] + path:   # a finished wire blocks the nets routed after it
        put(square, name)
print("\n".join("  " + row for row in grid))
