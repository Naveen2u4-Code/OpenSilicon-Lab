"""plots: draws what waves.py and network.py work out, in plots.png. Finished: nothing to change."""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")           # draw into a file; no window is needed
import matplotlib.pyplot as plt
import numpy as np

from network import resistance, solve
from waves import crossings, delay_fit, load, rise_time

HERE = Path(__file__).resolve().parent
DATA = HERE if (HERE / "inverter.dat").exists() else HERE.parent       # the solution folder has no data of its own
VDD = 1.8

t, vin, vout = load(DATA / "inverter.dat")
cap, tphl, tplh = np.loadtxt(DATA / "delays.csv", delimiter=",", skiprows=1, unpack=True)

fall = crossings(t, vout, VDD / 2, rising=False)[0] - crossings(t, vin, VDD / 2)[0]
rise = crossings(t, vout, VDD / 2)[0] - crossings(t, vin, VDD / 2, rising=False)[0]
print(f"inverter: tpHL {fall * 1e12:.2f} ps, tpLH {rise * 1e12:.2f} ps, rise time {rise_time(t, vout, VDD) * 1e12:.2f} ps")

fig, (a, b) = plt.subplots(1, 2, figsize=(11, 4))
a.plot(t * 1e12, vin, "--", label="in")
a.plot(t * 1e12, vout, label="out")
a.axhline(VDD / 2, color="grey", linewidth=0.7)
a.set(xlabel="time (ps)", ylabel="voltage (V)", title="Inverter, 40 fF load")
a.legend()

for name, delay in (("tpHL", tphl), ("tpLH", tplh)):
    slope, base = delay_fit(cap, delay)
    print(f"{name} = {slope:.3f} ps/fF x load + {base:.2f} ps")
    dots = b.plot(cap, delay, "o", label=name)[0]
    x = np.array([0, cap.max()])
    b.plot(x, slope * x + base, color=dots.get_color(), linewidth=1)
b.set(xlabel="load (fF)", ylabel="delay (ps)", title="Delay against load")
b.legend()
fig.tight_layout()
fig.savefig(HERE / "plots.png", dpi=120)

# an R-2R ladder: the heart of a 4-bit digital-to-analogue converter. Nodes 1 to 4, LSB to MSB; ground is 0.
R = 10e3
ladder = [(1, 0, 2 * R), (1, 2, R), (2, 3, R), (3, 4, R)] + [(k, 0, 2 * R) for k in (1, 2, 3, 4)]
print(f"R-2R ladder: {resistance(4, ladder, 4, 0):.0f} ohms to ground at the output")
for k in (4, 3, 2, 1):          # a bit that is 1 connects its 2R to VDD: the same as VDD / 2R pushed into the node
    print(f"  bit {k - 1} alone gives {solve(4, ladder, {k: VDD / (2 * R)})[4]:.4f} V")
