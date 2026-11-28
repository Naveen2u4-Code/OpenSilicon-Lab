# A09 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make feedback  interactive run of spice/feedback.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
feedback:
	$(NGSPICE) spice/feedback.spice
.PHONY: check feedback
