"""netstats: facts about a netlist held as a dictionary.

P07 lab, part 1. count_types() is finished, as an example of the counting pattern. Write the other
functions so that each one RETURNS its answer (none of them should print anything) and NONE of them
changes the dictionaries or sets it is given.
`cells` is a dict like CELLS in netlist.py: instance name -> {"type": ..., "in": [nets], "out": net}.
Check:  python3 check_p07.py
"""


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
    pass   # TODO: the same counting pattern as count_types, over every net in every cell's "in" list


def busiest(cells):
    """Return (net, loads) for the net with the most loads. If several nets tie, the one first in alphabetical order."""
    pass   # TODO: use fanout(); a key= function can return a tuple: compare by loads first, then by name


def undriven(cells, inputs):
    """Return the set of nets that some cell reads but nothing drives: no cell's output, and not a primary input."""
    pass   # TODO: a set of every net read, a set of every net driven, then set difference


def unused(cells, outputs):
    """Return the set of nets that a cell drives but nothing uses: no cell reads them, and they are not primary outputs."""
    pass   # TODO: the mirror image of undriven()


def multi_driven(cells):
    """Return the set of nets driven by more than one cell output (a short circuit in real hardware)."""
    pass   # TODO: count how many cells drive each net, then keep the nets with a count above 1


def total_area(cells, area):
    """Return the total area of all the cells, looking each cell's type up in the dict area."""
    pass   # TODO: one line with sum()
