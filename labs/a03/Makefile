# A03 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make opamp  interactive run of spice/opamp.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
opamp:
	$(NGSPICE) spice/opamp.spice
.PHONY: check opamp
