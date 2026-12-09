"""logstream: read a log of any size, one message at a time. P13 lab, reference solution."""
import gzip
import heapq
from collections import deque
from itertools import islice
from typing import NamedTuple

RANK = {"INFO": 0, "WARN": 1, "ERROR": 2}


class Message(NamedTuple):
    time: int
    level: str
    text: str


def read_lines(path):
    opener = gzip.open if str(path).endswith(".gz") else open
    with opener(path, "rt", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                yield line


def parse(lines):
    for line in lines:
        words = line.split(maxsplit=2)
        if len(words) == 3 and words[0].isdecimal() and words[1] in RANK:
            yield Message(int(words[0]), words[1], words[2])


def at_least(messages, level):
    return (m for m in messages if RANK[m.level] >= RANK[level])


def first(items, n):
    return list(islice(items, n))


def before_errors(messages, n):
    recent = deque(maxlen=n)
    for m in messages:
        if m.level == "ERROR":
            yield m, list(recent)
        recent.append(m)


def bursts(messages, gap):
    group = []
    for m in messages:
        if group and m.time - group[-1].time > gap:
            yield group
            group = []
        group.append(m)
    if group:
        yield group


def merge(*streams):
    return heapq.merge(*streams, key=lambda m: m.time)
