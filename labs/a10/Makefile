# A10 lab: op-amp design, ngspice netlists checked against hand analysis.
#   make check      run every netlist in batch mode and compare with the formulas
#   make two_stage  interactive run of spice/two_stage.spice (likewise folded, telescopic_cmfb, mc_two_stage)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
two_stage folded telescopic_cmfb mc_two_stage:
	$(NGSPICE) spice/$@.spice
.PHONY: check two_stage folded telescopic_cmfb mc_two_stage
