# D02 lab: inverter delay in ngspice + scripted regression.
#   make sim              interactive FO4 run with plots (SKY130 tt)
#   make regress          corners x VDD x fan-out regression -> build/results.csv
#   make regress-generic  same flow with built-in level-1 models (no PDK needed)
#   make summary          TCL summary of the results
#   make selftest         check the log parser without running ngspice
#   make tcl              Tcl lab: basics checks, timing-report parser, floorplan generator, Yosys sweep
NGSPICE ?= ngspice
PY      ?= python3
TCLSH   ?= tclsh
YOSYS   ?= yosys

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

tcl:
	mkdir -p build
	$(TCLSH) tcl/basics.tcl
	$(TCLSH) tcl/parse_timing.tcl tcl/sample_timing.rpt
	$(TCLSH) tcl/gen_floorplan.tcl 3600 0.55 > build/floorplan.tcl && cat build/floorplan.tcl
	$(YOSYS) -q -c tcl/yosys_sweep.tcl

clean:
	rm -rf build

.PHONY: sim regress regress-generic summary selftest tcl clean
