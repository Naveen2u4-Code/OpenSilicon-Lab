# P07 lab, part 2: a netlist report, the first thing a lint tool prints, using your netstats.py.
#
# Print exactly these lines (everything comes from netlist.py, through your functions):
#
#     12 cells, 83.82 um2                                     total area, 2 decimals
#     by type: AND2 2, DFF 1, INV 4, MUX2 1, NAND2 1, NOR2 1, XOR2 2      types in alphabetical order
#     busiest net: p (4 loads)                                unpack the tuple from busiest()
#     fan-out: p 4, a 2, b 2, cin 2, g 2, clk 1, cout_n 1, en 1, m 1, q 1, s0 1, sel 1, seln 1, t 1
#                                                             most loads first; a tie in alphabetical order
#     undriven: en, seln                                      sets have no order: sort them to print them
#     unused: pn, sel_n
#     multiply driven: t                                      an empty set prints as: none
#
# The first two lines are written for you. Run:  python3 report.py      Check:  python3 check_p07.py

from netlist import AREA, CELLS, INPUTS, OUTPUTS
from netstats import busiest, count_types, fanout, multi_driven, total_area, undriven, unused


def names(nets):
    """The nets in alphabetical order, joined with ", "; or "none" for an empty set."""
    return ", ".join(sorted(nets)) or "none"


print(f"{len(CELLS)} cells, {total_area(CELLS, AREA):.2f} um2")
counts = count_types(CELLS)
print("by type:", ", ".join(f"{t} {counts[t]}" for t in sorted(counts)))
# TODO: busiest net
# TODO: fan-out: sorted(loads, key=...) gives the nets in the right order; the key can be a tuple (-loads[k], k)
# TODO: undriven, unused and multiply driven, each with names()
