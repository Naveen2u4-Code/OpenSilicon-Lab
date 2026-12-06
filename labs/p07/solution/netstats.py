"""netstats: facts about a netlist held as a dictionary. P07 lab, reference solution."""
from collections import Counter


def count_types(cells):
    """Return a dict: cell type -> how many cells of that type the netlist has."""
    counts = {}
    for cell in cells.values():
        counts[cell["type"]] = counts.get(cell["type"], 0) + 1
    return counts


def fanout(cells):
    """Return a dict: net -> the number of input pins it is connected to (its loads).

    Only nets that feed at least one input appear. A net on two pins of the same cell counts twice.
    """
    loads = {}
    for cell in cells.values():
        for net in cell["in"]:
            loads[net] = loads.get(net, 0) + 1
    return loads


def busiest(cells):
    """Return (net, loads) for the net with the most loads. If several nets tie, the one first in alphabetical order."""
    loads = fanout(cells)
    net = min(loads, key=lambda n: (-loads[n], n))
    return net, loads[net]


def undriven(cells, inputs):
    """Return the set of nets that some cell reads but nothing drives: no cell's output, and not a primary input."""
    read = {net for cell in cells.values() for net in cell["in"]}
    driven = {cell["out"] for cell in cells.values()}
    return read - driven - inputs


def unused(cells, outputs):
    """Return the set of nets that a cell drives but nothing uses: no cell reads them, and they are not primary outputs."""
    read = {net for cell in cells.values() for net in cell["in"]}
    driven = {cell["out"] for cell in cells.values()}
    return driven - read - outputs


def multi_driven(cells):
    """Return the set of nets driven by more than one cell output (a short circuit in real hardware)."""
    drivers = Counter(cell["out"] for cell in cells.values())
    return {net for net, n in drivers.items() if n > 1}


def total_area(cells, area):
    """Return the total area of all the cells, looking each cell's type up in the dict area."""
    return sum(area[cell["type"]] for cell in cells.values())
