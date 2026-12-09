"""timing: read an OpenSTA timing report with regular expressions. P14 lab, reference solution."""
import re
from typing import NamedTuple


class Stage(NamedTuple):
    delay: float
    pin: str
    cell: str


class Path(NamedTuple):
    start: str
    end: str
    kind: str
    slack: float
    stages: list


STAGE = re.compile(r"^\s*(?P<delay>-?\d+\.\d+)\s+-?\d+\.\d+\s+[v^]\s+(?P<pin>\S+/\w+)\s+\((?P<cell>\w+)\)\s*$")
SLACK = re.compile(r"^\s*(-?\d+\.\d+)\s+slack \((?:MET|VIOLATED)\)")
FIELD = re.compile(r"^(Startpoint|Endpoint|Path Type):\s+(\S+)")


def stage(line):
    m = STAGE.search(line)
    return Stage(float(m["delay"]), m["pin"], m["cell"]) if m else None


def read_paths(lines):
    fields, stages = {}, []
    for line in lines:
        if m := FIELD.search(line):
            if m[1] == "Startpoint":
                fields, stages = {}, []
            fields[m[1]] = m[2]
        elif s := stage(line):
            stages.append(s)
        elif m := SLACK.search(line):
            yield Path(fields["Startpoint"], fields["Endpoint"], fields["Path Type"], float(m[1]), stages)


def failing(paths):
    return sorted((p for p in paths if p.slack < 0), key=lambda p: p.slack)


def bus_names(paths):
    return sorted({re.sub(r"\[\d+\]$", "", p.end) for p in paths})


def drive_strengths(path):
    count = {}
    for s in path.stages:
        m = re.fullmatch(r"sky130_fd_sc_hd__\w+_(\d+)", s.cell)
        if m:
            count[int(m[1])] = count.get(int(m[1]), 0) + 1
    return count
