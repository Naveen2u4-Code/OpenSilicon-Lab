"""network: the node voltages of a resistor network, by solving linear equations. P16 lab, part 1.

A network has nodes 0, 1, ... n. Node 0 is ground. A resistor is a tuple (node, node, ohms).
Check:  python3 check_p16.py
"""
import numpy as np


def conductance(n, resistors):
    """The conductance matrix, an array of n + 1 rows and n + 1 columns. Begin with zeros. A resistor of r ohms between
    nodes a and b adds 1/r at [a, a] and at [b, b], and takes away 1/r at [a, b] and at [b, a]. Two resistors may join
    the same two nodes."""
    return np.zeros((n + 1, n + 1))   # TODO: a loop over the resistors is fine here


def solve(n, resistors, currents):
    """The node voltages, an array of n + 1 numbers, of which the first is 0. currents is a dictionary: currents[2] is the
    current, in amperes, that a source pushes into node 2. (Ground takes care of itself: leave its row and column out
    of the equations.)"""
    return np.zeros(n + 1)   # TODO: np.linalg.solve with G[1:, 1:] and I[1:]


def resistance(n, resistors, a, b):
    """The resistance of the whole network between nodes a and b, as a float. Push 1 A into a, take 1 A out of b, and
    look at the voltage between them. Either may be ground."""
    return 0.0   # TODO


def power(resistors, v):
    """An array with the power, in watts, that each resistor turns into heat when the node voltages are v. No loop:
    make an array of the resistors, and take its columns. (Indices must be integers: use .astype(int).)"""
    return np.zeros(len(resistors))   # TODO
