"""results: read a regression's results from CSV and summarise them as JSON. P11 lab, reference solution."""
import csv
import json
import os


class BadRow(ValueError):
    """A row of the results file that makes no sense."""


def parse_row(row):
    if len(row) != 3:
        raise BadRow(f"expected 3 columns, got {len(row)}")
    name, status, ms = row
    if status not in ("PASS", "FAIL"):
        raise BadRow(f"unknown status {status!r}")
    try:
        ms = float(ms)
    except ValueError:
        raise BadRow(f"bad time {ms!r}") from None
    if ms < 0:
        raise BadRow(f"negative time {ms}")
    return {"test": name, "status": status, "ms": ms}


def read_results(path):
    good, problems = [], []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader, None)
        for row in reader:
            try:
                good.append(parse_row(row))
            except BadRow as e:
                problems.append(f"line {reader.line_num}: {e}")
    return good, problems


def summarise(good):
    slowest = max(good, key=lambda r: r["ms"], default=None)
    return {
        "tests": len(good),
        "passed": sum(r["status"] == "PASS" for r in good),
        "failed": sorted(r["test"] for r in good if r["status"] == "FAIL"),
        "total_ms": sum(r["ms"] for r in good),
        "slowest": slowest["test"] if slowest else None,
    }


def save_json(data, path):
    text = json.dumps(data, indent=2)
    temp = str(path) + ".tmp"
    with open(temp, "w", encoding="utf-8") as f:
        f.write(text + "\n")
    os.replace(temp, path)
