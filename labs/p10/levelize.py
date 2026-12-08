"""levelize: treat a gate netlist as a graph. P10 lab, part 1.

A netlist is a dictionary:  gate name -> (type, [input nets], output net)
A graph is a dictionary:    gate name -> list of the gates it drives
Check:  python3 check_p10.py
"""
from collections import deque


def build_graph(gates):
    """Return the graph of a netlist: every gate, and the list of gates that its output net goes into.
    A gate that drives nothing gets []. A gate that uses the same net on two pins is listed once.

    {"u1": ("INV", ["a"], "n"), "u2": ("NAND", ["n", "n"], "y")}  ->  {"u1": ["u2"], "u2": []}
    """
    pass   # TODO: first a dict from each output net to the gate that drives it, then look at every input of every gate


def topo_order(graph):
    """Return the gates in an order where each gate comes after every gate that drives it.
    If the graph has a loop there is no such order: return None. Do not use the graphlib module."""
    pass   # TODO: Kahn's algorithm: count the arrows into each gate, start a queue with the gates that have none,
           #       and lower the counts of the gates driven by each gate you take out


def find_levels(gates):
    """Return a dict of gate name -> level, for a whole netlist. A gate fed only by primary inputs is
    level 1; any other gate is one more than the highest level among the gates that drive it.
    If the netlist has a loop, return None."""
    pass   # TODO: use build_graph() and topo_order(), then go through the gates in that order


def fanout_cone(graph, gate):
    """Return the set of all gates that a change at this gate's output could reach, directly or through
    other gates. (The gate itself is in the set only if it is part of a loop.)"""
    pass   # TODO: depth-first search with a list as a stack (a chain of 20,000 gates is too deep for recursion)
