"""logstream: read a log of any size, one message at a time. P13 lab, part 1.

A line of the log has a time in ns, a level and a text:      340 ERROR fifo overflow
Every function here is lazy: it takes no more from its input than it needs. Never make a list of the whole input.
Check:  python3 check_p13.py
"""
import gzip
import heapq
from collections import deque
from itertools import islice
from typing import NamedTuple

RANK = {"INFO": 0, "WARN": 1, "ERROR": 2}


class Message(NamedTuple):
    """One line of the log: a tuple whose items have names, as in m.time. Finished."""
    time: int
    level: str
    text: str


def read_lines(path):
    """A generator: yield the lines of a file one by one, stripped of white space at both ends, without the blank ones.
    If the path ends in .gz the file is compressed, and gzip.open() reads it; otherwise use open().
    Both take the arguments (path, "rt", encoding="utf-8")."""
    return iter([])   # TODO: with ... as f, a loop, and yield


def parse(lines):
    """A generator: yield a Message for each line. Skip a line that is not a whole number, then a level that is in RANK,
    then some text."""
    return iter([])   # TODO: line.split(maxsplit=2) makes at most 3 pieces; "340".isdecimal() is True


def at_least(messages, level):
    """The messages whose level is this one or worse: at_least(messages, "WARN") gives the WARNs and the ERRORs."""
    return iter([])   # TODO: a generator expression is enough


def first(items, n):
    """A list of the first n items (or fewer, if there are not so many). Take n items from the iterator, not n + 1."""
    return []   # TODO: islice


def before_errors(messages, n):
    """A generator: for each ERROR, yield a tuple (the error, a list of the n messages just before it, oldest first).
    The list is shorter at the start of the log. It may hold earlier errors."""
    return iter([])   # TODO: keep the last n messages in a deque(maxlen=n), which drops the oldest by itself


def bursts(messages, gap):
    """A generator: yield lists of messages that came close together. A message belongs to the same list as the one
    before it if their times differ by gap or less. Yield each list as soon as you know it is complete."""
    return iter([])   # TODO: do not forget the last list


def merge(*streams):
    """One stream made of several, each already in order of time, so that the result is in order of time too."""
    return iter([])   # TODO: heapq.merge(*streams, key=...) is lazy; what should the key be?
