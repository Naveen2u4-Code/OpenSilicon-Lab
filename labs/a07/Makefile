# A07 lab: ngspice netlists checked against hand analysis.
#   make check     run every netlist in batch mode and compare with the formulas
#   make diffpair  interactive run of spice/diffpair.spice
#   make ota5t     interactive run of spice/ota5t.spice
#   make mcplot    histogram of the Monte Carlo offsets (after make check; needs matplotlib)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
diffpair:
	$(NGSPICE) spice/diffpair.spice
ota5t:
	$(NGSPICE) spice/ota5t.spice
mcplot:
	$(PY) scripts/mc_plot.py
.PHONY: check diffpair ota5t mcplot
