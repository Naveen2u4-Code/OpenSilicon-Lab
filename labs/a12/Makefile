# A12 lab: power management, ngspice netlists checked against hand analysis.
#   make check      run every netlist in batch mode and compare with the formulas
#   make ldo        interactive run of spice/ldo.spice (likewise buck)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
ldo buck:
	$(NGSPICE) spice/$@.spice
.PHONY: check ldo buck
