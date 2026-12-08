"""report: use results.py on a results file. Finished: nothing to change.

Use:  python3 report.py [FILE]      (FILE is results.csv if you leave it out)
"""
import sys

from results import read_results, save_json, summarise


def main(path):
    try:
        good, problems = read_results(path)
    except FileNotFoundError:
        print(f"report: {path}: file not found", file=sys.stderr)
        return 1
    summary = summarise(good)
    print(f"{summary['tests']} tests, {summary['passed']} passed, {len(summary['failed'])} failed")
    for name in summary["failed"]:
        print(f"  FAIL  {name}")
    print(f"total {summary['total_ms'] / 1000:.2f} s, slowest {summary['slowest']}")
    for p in problems:
        print(f"  skipped {path}, {p}")
    save_json(summary, "summary.json")
    print("wrote summary.json")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "results.csv"))
