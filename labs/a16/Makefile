# A16 lab: PLLs, high-speed I/O and RF. ngspice for the VCO, PLL and CTLE; Python for the link and the inductor.
#   make check        run everything and compare 15 results with hand analysis (under a minute)
#   make models       print the Python models: PLL loop, serial link, spiral inductor
#   make vco          interactive run of spice/vco.spice (likewise pll ctle)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
models:
	$(PY) scripts/pll_models.py && $(PY) scripts/serdes.py && $(PY) scripts/spiral.py
vco pll ctle:
	$(NGSPICE) spice/$@.spice
clean:
	rm -f pll_phase.txt ctle_ac.txt
.PHONY: check models vco pll ctle clean
