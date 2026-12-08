# A13 lab: comparators and switched capacitors, ngspice netlists checked against hand analysis.
#   make check        run every netlist in batch mode and compare with the formulas (under a minute)
#   make quick        the same without the Monte Carlo
#   make strongarm    interactive run of spice/strongarm.spice (likewise mc_offset sampler ktc sc)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
quick:
	$(PY) scripts/check.py --ngspice $(NGSPICE) --quick
strongarm mc_offset sampler ktc sc:
	$(NGSPICE) spice/$@.spice
.PHONY: check quick strongarm mc_offset sampler ktc sc
