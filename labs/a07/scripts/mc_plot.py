#!/usr/bin/env python3
"""A07 lab: histogram of the Monte Carlo offsets saved by 'make check' in data/mc_<n>.txt.

  python3 scripts/mc_plot.py        saves data/mc_offset.png (needs matplotlib)
"""
import math, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NAMES = {"1": "input pair + mirror, W/L 20/1 and 10/1",
         "2": "input pair only",
         "3": "4x area"}

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
except ImportError:
    sys.exit("matplotlib is not installed: pip install matplotlib")

fig, ax = plt.subplots(figsize=(8, 4.5))
for k, name in NAMES.items():
    f = LAB / "data" / f"mc_{k}.txt"
    if not f.exists():
        sys.exit(f"{f} not found: run 'make check' first")
    v = [1e3 * float(x) for x in f.read_text().split()]
    mu = sum(v) / len(v)
    sd = math.sqrt(sum((x - mu) ** 2 for x in v) / len(v))
    ax.hist(v, bins=30, range=(-7, 7), histtype="step", linewidth=1.8,
            label=f"{name}: sigma = {sd:.2f} mV, N = {len(v)}")
ax.set_xlabel("input-referred offset (mV)")
ax.set_ylabel("runs")
ax.set_title("5T OTA offset, Monte Carlo, AVT = 5 mV um")
ax.legend(fontsize=8)
ax.grid(alpha=0.3)
fig.tight_layout()
out = LAB / "data" / "mc_offset.png"
fig.savefig(out, dpi=120)
print(f"saved {out}")
