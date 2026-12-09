"""network: the node voltages of a resistor network, by solving linear equations. P16 lab, reference solution."""
import numpy as np


def conductance(n, resistors):
    G = np.zeros((n + 1, n + 1))
    for a, b, r in resistors:
        G[a, a] += 1 / r
        G[b, b] += 1 / r
        G[a, b] -= 1 / r
        G[b, a] -= 1 / r
    return G


def solve(n, resistors, currents):
    I = np.zeros(n + 1)
    for node, amps in currents.items():
        I[node] = amps
    v = np.zeros(n + 1)
    v[1:] = np.linalg.solve(conductance(n, resistors)[1:, 1:], I[1:])
    return v


def resistance(n, resistors, a, b):
    v = solve(n, resistors, {a: 1.0, b: -1.0})
    return float(v[a] - v[b])


def power(resistors, v):
    r = np.array(resistors)
    a, b = r[:, 0].astype(int), r[:, 1].astype(int)
    return (v[a] - v[b]) ** 2 / r[:, 2]
