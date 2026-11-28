# A01 lab: circuit analysis in ngspice, checked against hand analysis.
#   make rc / rl / rlc / dc   interactive run of one netlist (plots open)
#   make check                run all netlists in batch and compare with the formulas
#   make plots                check + Bode plots in build/*.png (needs matplotlib)
#   make selftest             check the formulas and the parser, no ngspice needed
NGSPICE ?= ngspice
PY      ?= python3

rc:
	$(NGSPICE) spice/rc.spice
rl:
	$(NGSPICE) spice/rl.spice
rlc:
	$(NGSPICE) spice/rlc.spice
dc:
	$(NGSPICE) spice/dcnet.spice

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)

plots:
	$(PY) scripts/check.py --ngspice $(NGSPICE) --plot

selftest:
	$(PY) scripts/check.py --selftest

clean:
	rm -rf build

.PHONY: rc rl rlc dc check plots selftest clean
