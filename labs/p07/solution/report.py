# P07 lab, part 2: reference solution.
from netlist import AREA, CELLS, INPUTS, OUTPUTS
from netstats import busiest, count_types, fanout, multi_driven, total_area, undriven, unused


def names(nets):
    """The nets in alphabetical order, joined with ", "; or "none" for an empty set."""
    return ", ".join(sorted(nets)) or "none"


print(f"{len(CELLS)} cells, {total_area(CELLS, AREA):.2f} um2")
counts = count_types(CELLS)
print("by type:", ", ".join(f"{t} {counts[t]}" for t in sorted(counts)))
net, n = busiest(CELLS)
print(f"busiest net: {net} ({n} loads)")
loads = fanout(CELLS)
print("fan-out:", ", ".join(f"{net} {loads[net]}" for net in sorted(loads, key=lambda k: (-loads[k], k))))
print("undriven:", names(undriven(CELLS, INPUTS)))
print("unused:", names(unused(CELLS, OUTPUTS)))
print("multiply driven:", names(multi_driven(CELLS)))
