"""levelize: treat a gate netlist as a graph. P10 lab, reference solution."""
from collections import deque


def build_graph(gates):
    driver = {out: name for name, (kind, ins, out) in gates.items()}
    graph = {name: [] for name in gates}
    for name, (kind, ins, out) in gates.items():
        for net in ins:
            if net in driver and name not in graph[driver[net]]:
                graph[driver[net]].append(name)
    return graph


def topo_order(graph):
    waiting = {g: 0 for g in graph}            # arrows into each gate, from gates not yet placed
    for g in graph:
        for d in graph[g]:
            waiting[d] += 1
    ready = deque(g for g in graph if waiting[g] == 0)
    order = []
    while ready:
        g = ready.popleft()
        order.append(g)
        for d in graph[g]:
            waiting[d] -= 1
            if waiting[d] == 0:
                ready.append(d)
    return order if len(order) == len(graph) else None


def find_levels(gates):
    graph = build_graph(gates)
    order = topo_order(graph)
    if order is None:
        return None
    level = {g: 1 for g in graph}
    for g in order:                            # level[g] is final by the time g's turn comes
        for d in graph[g]:
            level[d] = max(level[d], level[g] + 1)
    return level


def fanout_cone(graph, gate):
    seen = set()
    stack = list(graph[gate])
    while stack:
        g = stack.pop()
        if g not in seen:
            seen.add(g)
            stack.extend(graph[g])
    return seen
