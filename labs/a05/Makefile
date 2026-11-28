# A05 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make cs_stages  interactive run of spice/cs_stages.spice
#   make gmid  interactive run of spice/gmid.spice
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
cs_stages:
	$(NGSPICE) spice/cs_stages.spice
gmid:
	$(NGSPICE) spice/gmid.spice
.PHONY: check cs_stages gmid
