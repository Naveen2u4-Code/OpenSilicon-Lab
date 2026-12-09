"""report: prints what lot.py finds, and draws it in report.png. Finished: nothing to change."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")           # draw into a file; no window is needed
import matplotlib.pyplot as plt
import pandas as pd

import lot

HERE = Path(__file__).resolve().parent
DATA = HERE if (HERE / "lot.csv").exists() else HERE.parent       # the solution folder has no data of its own

df = lot.bins(lot.load(DATA / "lot.csv"), pd.read_csv(DATA / "limits.csv"))
df["zone"] = lot.zones(df, 5)
by_wafer = lot.yield_by(df, "wafer")
worst = by_wafer.index[0]

print(f"{len(df)} dies, yield {100 * (df['bin'] == 1).mean():.1f} %\n")
print(lot.summary(df).join(lot.bin_counts(df)).to_string(), "\n")
print(lot.yield_by(df, "site").to_string(), "\n")
print(lot.yield_by(df, "zone").to_string())

fig, (a, b, c) = plt.subplots(1, 3, figsize=(13, 4), layout="constrained")
a.barh(by_wafer.index, by_wafer, height=0.7)
a.invert_yaxis()                # the worst at the top
a.set(xlabel="yield (%)", xlim=(0, 100), title="Yield of each wafer")

place = (100 * (df["bin"] == 1)).groupby([df["y"], df["x"]]).mean().unstack()
box = [-6.5, 6.5, -6.5, 6.5]
pic = b.imshow(place, origin="lower", extent=box, cmap="Blues", vmin=0, vmax=100)
fig.colorbar(pic, ax=b, shrink=0.8, label="yield (%)")
b.set(xlabel="x", ylabel="y", title="Yield of each place, all wafers")

one = df[df["wafer"] == worst]
for number, name, colour, mark in [(1, "pass", "#d5dbe6", "s"), (2, "idd", "#d1495b", "X"), (3, "vth", "#2a78d6", "^"), (4, "fmax", "#c98500", "v"), (9, "no data", "#444444", "x")]:
    d = one[one["bin"] == number]
    c.scatter(d["x"], d["y"], c=colour, marker=mark, s=70, label=f"{number}: {name}")
c.set(xlabel="x", ylabel="y", title=f"Wafer {worst}, the worst", aspect="equal")
c.legend(loc="center left", bbox_to_anchor=(1, 0.5))
fig.savefig(HERE / "report.png", dpi=110)
