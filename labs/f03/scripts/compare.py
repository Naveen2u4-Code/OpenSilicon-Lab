#!/usr/bin/env python3
"""F03 lab: build every version of the design and put the results in one table."""
import glob, os, re, subprocess, sys

make = sys.argv[1].split()
CASES = [("MODE 0  one clock", 0, "3_cdc", ""), ("MODE 1  pipeline", 1, "3_cdc", ""), ("MODE 2  deeper pipeline", 2, "3_cdc", ""),
         ("MODE 3  multicycle, not declared", 3, "3_cdc", ""), ("MODE 3  multicycle, declared", 3, "4_multicycle", ""),
         ("MODE 4  spare registers", 4, "3_cdc", ""), ("MODE 4  with -retime", 4, "3_cdc", "-retime")]
env = {k: v for k, v in os.environ.items() if k not in ("MAKEFLAGS", "MFLAGS")}
print(f"{'':34s} {'LUTs':>5s} {'FFs':>5s} {'nextpnr Fmax':>13s} {'WNS':>8s} {'TNS':>9s}")
for name, mode, sdc, synth in CASES:
    out = subprocess.run(make + ["--no-print-directory", "sta", f"MODE={mode}", "NEG=1", f"SDC={sdc}", f"SYNTH={synth}"], capture_output=True, text=True, env=env).stdout
    fmax = re.search(r"([\d.]+) MHz", out).group(1)
    wns, tns = re.search(r"WNS (\S+) ns, TNS (\S+) ns", out).groups()
    log = open(f"build/m{mode}n1{synth.replace('-', '')}.log").read()
    stat = log[log.rindex("Number of cells"):]
    ff = sum(int(n) for n in re.findall(r"SB_DFF\w*\s+(\d+)", stat))
    print(f"{name:34s} {re.search(r'SB_LUT4 +([0-9]+)', stat).group(1):>5s} {ff:5d} {fmax + ' MHz':>13s} {wns:>8s} {tns:>9s}  {'met' if float(wns) >= 0 else ''}")
