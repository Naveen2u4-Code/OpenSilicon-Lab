# A08 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make cs_freq  interactive run of spice/cs_freq.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
cs_freq:
	$(NGSPICE) spice/cs_freq.spice
.PHONY: check cs_freq
