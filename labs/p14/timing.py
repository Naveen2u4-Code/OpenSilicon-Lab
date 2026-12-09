"""timing: read an OpenSTA timing report with regular expressions. P14 lab, part 1.

The report is timing.rpt. Look at it before you write anything.
Check:  python3 check_p14.py
"""
import re
from typing import NamedTuple


class Stage(NamedTuple):
    """One cell on a path. Finished."""
    delay: float        # in ns
    pin: str            # such as "_0616_/X"
    cell: str           # such as "sky130_fd_sc_hd__and2_0"


class Path(NamedTuple):
    """One path of the report. Finished."""
    start: str          # its startpoint, such as "a_q_reg[7]"
    end: str            # its endpoint
    kind: str           # its path type: "max" (a setup check) or "min" (a hold check)
    slack: float        # in ns; negative if the path fails
    stages: list        # of Stage objects, in order


def stage(line):
    """If the line describes a pin of a cell, with a delay and a time, as in
           0.499    0.499 ^ a_q_reg[7]/Q (sky130_fd_sc_hd__dfxtp_1)
    return Stage(0.499, "a_q_reg[7]/Q", "sky130_fd_sc_hd__dfxtp_1"). Otherwise return None. In particular, lines with
    one number only, and ports, such as "^ clear (in)", which have no "/" in their names, are not stages."""
    return None   # TODO: the letter v or the sign ^ stands before the pin. A delay may be negative.


def read_paths(lines):
    """A generator: yield a Path for each path in the report. lines is a list of lines, or an open file.
    A path begins at its Startpoint line and is complete at its slack line."""
    return iter([])   # TODO: go line by line, remember what you have seen, and yield at "slack (MET)" or "slack (VIOLATED)"


def failing(paths):
    """A list of the paths with a negative slack, the worst first."""
    return []   # TODO: no pattern is needed


def bus_names(paths):
    """A sorted list of the endpoints' names, without the bit number in square brackets at the end (if there is one),
    each name once. The endpoints acc_reg[0], acc_reg[18] and sat give ["acc_reg", "sat"]."""
    return []   # TODO: re.sub


def drive_strengths(path):
    """How many of the path's stages use each drive strength, as a dictionary. The drive strength is the number at the
    end of a sky130_fd_sc_hd__... cell's name: sky130_fd_sc_hd__a21oi_4 has 4. Leave out cells of any other name."""
    return {}   # TODO
