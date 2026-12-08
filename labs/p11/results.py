"""results: read a regression's results from CSV and summarise them as JSON. P11 lab, part 2.

A results file has a header line and then one row per test:  test,status,ms
Check:  python3 check_p11.py
"""
import csv
import json
import os


class BadRow(ValueError):
    """A row of the results file that makes no sense."""


def parse_row(row):
    """Turn one CSV row, a list of strings, into a dictionary:

    ["uart_tx", "PASS", "41.5"]  ->  {"test": "uart_tx", "status": "PASS", "ms": 41.5}

    If the row is wrong, raise BadRow with one of these messages (test for them in this order):
      expected 3 columns, got 2
      unknown status 'MAYBE'         the status is not PASS or FAIL
      bad time 'fast'                float() cannot read the time
      negative time -3.0
    """
    pass   # TODO (an f-string such as f"unknown status {status!r}" puts the quotes in for you)


def read_results(path):
    """Read a results file. Return two lists: the dictionaries of the good rows, in order, and a list of
    messages about the bad ones, such as  "line 4: unknown status 'MAYBE'". Skip the header line.
    If the file does not exist, let FileNotFoundError through: the caller decides what to do about it."""
    pass   # TODO: csv.reader, parse_row in a try, and reader.line_num for the line number


def summarise(good):
    """Summarise a list of good rows as a dictionary with these keys:
      "tests"     how many rows          "passed"   how many PASS
      "failed"    the sorted names of the tests that FAILed
      "total_ms"  the sum of the times   "slowest"  the name of the slowest test, or None if good is empty
    """
    pass   # TODO


def save_json(data, path):
    """Save data in a JSON file, with indent=2 and a newline at the end, so that an error half-way can
    never leave a damaged file: make the text first with json.dumps(), write it to a temporary file called
    path + ".tmp", and then put that in place with os.replace(temp, path)."""
    pass   # TODO
