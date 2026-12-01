# A11 lab: references, ngspice netlists checked against hand analysis.
#   make check      run every netlist in batch mode and compare with the formulas
#   make bandgap    interactive run of spice/bandgap.spice (likewise ptat_ctat)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
ptat_ctat bandgap:
	$(NGSPICE) spice/$@.spice
.PHONY: check ptat_ctat bandgap
