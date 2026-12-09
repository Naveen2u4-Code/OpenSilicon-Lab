"""tools: decorators and context managers for everyday use. P13 lab, part 2.

Check:  python3 check_p13.py
"""
import functools
import os
import time
from contextlib import contextmanager


def timed(f):
    """A decorator that measures a function. The decorated function has two attributes: calls, how often it has been
    called, and seconds, the time spent in it altogether. A call that raises an exception counts too, and the exception
    still reaches the caller. (Use time.perf_counter().)"""
    return f   # TODO: a wrapper with functools.wraps, and try / finally inside it


def retry(times, on=Exception):
    """A decorator with arguments. With @retry(3, on=OSError), a call that raises OSError is made again, up to 3 calls in
    all. If the last one fails as well, its exception reaches the caller. Other kinds of exception do so at once."""
    def decorate(f):
        return f   # TODO: a wrapper again
    return decorate


def remember(f):
    """A decorator that remembers results: the second time the function is called with the same arguments, it does not
    run. The decorated function has an attribute known, a dictionary of argument tuples and results.
    Positional arguments are enough. Write it yourself, without functools.cache."""
    return f   # TODO


class Stopwatch:
    """A context manager:   with Stopwatch() as w: ...   and afterwards w.seconds is the time that the block took.
    Inside the block, w.seconds is None. It is set even if the block raises an exception, which is not swallowed."""
    # TODO: __enter__ and __exit__


@contextmanager
def safe_write(path):
    """A context manager that writes a text file all or nothing:   with safe_write("report.rpt") as f: f.write(...)
    The text goes to a file called report.rpt.part. If the block ends well, that file is closed and renamed to
    report.rpt, replacing any old one (os.replace). If the block raises, it is closed and deleted (os.remove), the old
    report.rpt is left as it was, and the exception reaches the caller. Use encoding="utf-8"."""
    yield open(os.devnull, "w")   # TODO: try, yield, except, and what follows
