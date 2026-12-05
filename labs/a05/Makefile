# A05 lab: ngspice netlists checked against hand analysis.
#   make check    run every netlist in batch mode and compare with the formulas
#   make cs_stages  interactive run of spice/cs_stages.spice
#   make gmid     interactive run of spice/gmid.spice
#   make sweep    technology sweep of the BSIM4 NMOS into data/
#   make table    print the gm/ID sizing tables
#   make size GM=1m GMID=15 L=0.5u   size a transistor and check it in ngspice
#   make plot     save data/gmid_curves.png (needs matplotlib)
NGSPICE ?= ngspice
PY      ?= python3
GM      ?= 1m
GMID    ?= 15
L       ?= 0.5u

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
cs_stages:
	$(NGSPICE) spice/cs_stages.spice
gmid:
	$(NGSPICE) spice/gmid.spice
sweep:
	mkdir -p data
	$(NGSPICE) -b spice/techsweep.spice
table: sweep
	$(PY) scripts/gmid.py table
size: sweep
	$(PY) scripts/gmid.py size --gm $(GM) --gmid $(GMID) --L $(L) --write
	$(NGSPICE) -b spice/sized.spice | grep RESULT
plot: sweep
	$(PY) scripts/gmid.py plot
.PHONY: check cs_stages gmid sweep table size plot
