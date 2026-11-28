# A02 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make rectifier  interactive run of spice/rectifier.spice
#   make mos_iv  interactive run of spice/mos_iv.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
rectifier:
	$(NGSPICE) spice/rectifier.spice
mos_iv:
	$(NGSPICE) spice/mos_iv.spice
.PHONY: check rectifier mos_iv
