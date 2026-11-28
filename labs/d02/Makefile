# D02 lab: inverter delay in ngspice + scripted regression.
#   make sim              interactive FO4 run with plots (SKY130 tt)
#   make regress          corners x VDD x fan-out regression -> build/results.csv
#   make regress-generic  same flow with built-in level-1 models (no PDK needed)
#   make summary          TCL summary of the results
#   make selftest         check the log parser without running ngspice
NGSPICE ?= ngspice
PY      ?= python3

sim:
	$(NGSPICE) spice/inv_fo4.spice

regress:
	$(PY) regress/run_regress.py

regress-generic:
	$(PY) regress/run_regress.py --pdk generic

summary: build/results.csv
	tclsh regress/summarize.tcl build/results.csv

selftest:
	$(PY) regress/run_regress.py --selftest

clean:
	rm -rf build

.PHONY: sim regress regress-generic summary selftest clean
