#!/usr/bin/env python3
"""D11 lab: summarise Verilator's code coverage (build/coverage.dat) for the DUT only.

Verilator writes one point per line block, branch, toggling bit and cover property.
This script keeps the points in the RTL files (rtl/), groups them by kind, prints the
percentage covered and lists every point that was never hit, so you can see *which*
code the tests did not exercise. Cover properties from tb/alu_sva.sv are listed too.

usage: python3 scripts/cov_report.py [build/coverage.dat]
"""
import re, sys
from collections import defaultdict

path = sys.argv[1] if len(sys.argv) > 1 else "build/coverage.dat"
points = []
for line in open(path, encoding="utf-8", errors="replace"):
    m = re.match(r"C '(.*)' (\d+)\s*$", line)
    if not m:
        continue
    f = dict(kv.split("\x02", 1) for kv in m.group(1).split("\x01") if "\x02" in kv)
    f["count"] = int(m.group(2))
    points.append(f)

def kind(p):                       # v_line/..., v_branch/..., v_toggle/..., v_user/...
    return p.get("page", "?").split("/")[0].replace("v_", "")

rtl = [p for p in points if p.get("f", "").startswith("rtl/")]
by = defaultdict(lambda: [0, 0])
for p in rtl:
    k = (p["f"], kind(p))
    by[k][1] += 1
    by[k][0] += p["count"] > 0
print("code coverage of the DUT          covered / points")
for (f, k), (hit, tot) in sorted(by.items()):
    print(f"  {f:18} {k:7} {hit:5} / {tot:<5} {100.0 * hit / tot:6.1f} %")
tot = sum(v[1] for v in by.values()); hit = sum(v[0] for v in by.values())
print(f"  {'all RTL':18} {'':7} {hit:5} / {tot:<5} {100.0 * hit / max(tot, 1):6.1f} %")

miss = [p for p in rtl if p["count"] == 0]
if miss:
    print("never hit:")
    for p in sorted(miss, key=lambda p: (p["f"], int(p.get("l", 0)))):
        what = p.get("o", "")
        print(f"  {p['f']}:{p.get('l', '?'):<4} {kind(p):7} {what}")

user = [p for p in points if kind(p) == "user" and "sva" in p.get("f", "")]
if user:
    print("cover properties (tb/alu_sva.sv)")
    for p in sorted(user, key=lambda p: int(p.get("l", 0))):
        print(f"  line {p.get('l', '?'):<4} {p.get('o', ''):28} {p['count']:6} hits")
