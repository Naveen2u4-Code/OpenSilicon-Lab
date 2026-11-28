# A06 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make mirror  interactive run of spice/mirror.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
mirror:
	$(NGSPICE) spice/mirror.spice
.PHONY: check mirror
