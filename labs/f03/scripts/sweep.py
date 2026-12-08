#!/usr/bin/env python3
"""F03 lab: place and route a design with ten seeds, and print the Fmax of clk48 for each."""
import re, subprocess, sys

pnr, design = sys.argv[1].split(), sys.argv[2]
res = []
for seed in range(1, 11):
    subprocess.run(pnr + ["--json", design, "--seed", str(seed), "-l", "build/sweep.log"], capture_output=True)
    f = re.findall(r"Max frequency for clock +'clk48': ([\d.]+)", open("build/sweep.log").read())
    res.append(float(f[-1]))
    print(f"  seed {seed:2d}: {res[-1]:6.2f} MHz  {'PASS' if res[-1] >= 48 else 'FAIL'}")
print(f"  {sum(r >= 48 for r in res)} of 10 pass; worst {min(res):.2f}, average {sum(res) / 10:.2f}, best {max(res):.2f} MHz")
