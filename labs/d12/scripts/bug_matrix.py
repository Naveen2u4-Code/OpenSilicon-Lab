#!/usr/bin/env python3
"""D12 lab: run all five tests against the clean UART and each bug. Run it with: make bugs"""
import re
import subprocess

TESTS = ["SmokeTest", "RandTest", "ErrorTest", "SkewTest", "DuplexTest"]
BUGS = {"": "no bug (must all pass)", "1": "no stop bit transmitted", "2": "bad stop bit not reported",
        "3": "glitch starts a frame", "4": "receiver waits out the stop bit", "5": "tx corrupts rx"}

print("errors found by the scoreboard; '.' = the test passed")
print(f"{'':38}" + "".join(f"{t:>12}" for t in TESTS))
for bug, what in BUGS.items():
    out = subprocess.run(["make", "--no-print-directory", "all", f"BUG={bug}"], capture_output=True, text=True).stdout
    got = dict(re.findall(r"^(?:PASS|FAIL) (\w+) errors=(\d+)", out, re.M))
    cells = "".join(f"{'.' if got.get(t) == '0' else got.get(t, 'no result'):>12}" for t in TESTS)
    print(f"{('BUG_' + bug + ' ' if bug else '') + what:38}{cells}", flush=True)
