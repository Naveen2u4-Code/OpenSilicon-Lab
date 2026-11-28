# A04 lab: the inverter and MOS switches in ngspice, and a Python sweep.
#   make check    run the netlists in batch mode and compare with the hand formulas
#   make sweep    Python: 10 generated netlists (kp/kn x VDD), CSV, comparison with the VM formula
#   make plot     the same with a plot in build/sweep.png (needs matplotlib)
#   make vtc      interactive: plot the three inverter VTCs
#   make switch   interactive run of the switch netlist
#   make clean
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
sweep:
	$(PY) scripts/sweep.py --ngspice $(NGSPICE)
plot:
	$(PY) scripts/sweep.py --ngspice $(NGSPICE) --plot
vtc:
	$(NGSPICE) spice/inv_vtc.spice
switch:
	$(NGSPICE) spice/switch.spice
clean:
	rm -rf build

.PHONY: check sweep plot vtc switch clean
