#!/usr/bin/env python3
"""F01 lab: synthesise each block of rtl/infer.sv for the iCE40 and count its cells.

Run from the lab directory:  python3 scripts/map.py [yosys-command]
"""
import re, subprocess, sys

YOSYS = sys.argv[1] if len(sys.argv) > 1 else "yosys"
CASES = [  # (label, top module, parameters, extra synth_ice40 options)
    ("cnt N=8",            "cnt",       {"N": 8},  ""),
    ("cnt N=16",           "cnt",       {"N": 16}, ""),
    ("cnt N=32",           "cnt",       {"N": 32}, ""),
    ("wide_and N=4",       "wide_and",  {"N": 4},  ""),
    ("wide_and N=16",      "wide_and",  {"N": 16}, ""),
    ("wide_and N=64",      "wide_and",  {"N": 64}, ""),
    ("parity N=16",        "parity",    {"N": 16}, ""),
    ("ram_sync 512x8",     "ram_sync",  {},        ""),
    ("ram_async 512x8",    "ram_async", {},        ""),
    ("mac16, no DSP",      "mac16",     {},        ""),
    ("mac16 -dsp",         "mac16",     {},        "-dsp"),
]
KINDS = ["SB_LUT4", "SB_CARRY", "SB_DFF*", "SB_RAM40_4K", "SB_MAC16"]

def run(top, params, opts):
    chp = " ".join(f"chparam -set {k} {v} {top};" for k, v in params.items())
    script = f"read_verilog -sv rtl/infer.sv; {chp} synth_ice40 -top {top} {opts}; stat"
    out = subprocess.run([YOSYS, "-q", "-p", script, "-p", "tee -o /dev/stdout stat"],
                         capture_output=True, text=True).stdout
    cells = {}
    for name, n in re.findall(r"^\s+(SB_\w+)\s+(\d+)\s*$", out, re.M):
        cells[name] = int(n)              # the last stat wins (both are the same design)
    return cells

print(f"{'block':18s} {'LUT4':>6s} {'CARRY':>6s} {'DFF':>6s} {'BRAM':>5s} {'DSP':>4s}")
for label, top, params, opts in CASES:
    c = run(top, params, opts)
    dff = sum(v for k, v in c.items() if k.startswith("SB_DFF"))
    print(f"{label:18s} {c.get('SB_LUT4', 0):6d} {c.get('SB_CARRY', 0):6d} {dff:6d} "
          f"{c.get('SB_RAM40_4K', 0):5d} {c.get('SB_MAC16', 0):4d}")
