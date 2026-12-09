"""tools: decorators and context managers for everyday use. P13 lab, reference solution."""
import functools
import os
import time
from contextlib import contextmanager


def timed(f):
    @functools.wraps(f)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return f(*args, **kwargs)
        finally:
            wrapper.calls += 1
            wrapper.seconds += time.perf_counter() - start
    wrapper.calls = 0
    wrapper.seconds = 0.0
    return wrapper


def retry(times, on=Exception):
    def decorate(f):
        @functools.wraps(f)
        def wrapper(*args, **kwargs):
            for attempt in range(1, times + 1):
                try:
                    return f(*args, **kwargs)
                except on:
                    if attempt == times:
                        raise
        return wrapper
    return decorate


def remember(f):
    known = {}

    @functools.wraps(f)
    def wrapper(*args):
        if args not in known:
            known[args] = f(*args)
        return known[args]
    wrapper.known = known
    return wrapper


class Stopwatch:
    def __enter__(self):
        self.seconds = None
        self._start = time.perf_counter()
        return self

    def __exit__(self, kind, error, traceback):
        self.seconds = time.perf_counter() - self._start
        return False


@contextmanager
def safe_write(path):
    draft = f"{path}.part"
    f = open(draft, "w", encoding="utf-8")
    try:
        yield f
    except BaseException:
        f.close()
        os.remove(draft)
        raise
    f.close()
    os.replace(draft, path)
