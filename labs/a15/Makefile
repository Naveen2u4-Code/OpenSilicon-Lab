# A15 lab: oversampling converters. Sigma-delta modulators in ngspice, a decimation filter in Verilog, models in Python.
#   make check        run everything and compare with hand analysis (well under a minute)
#   make quick        the same without the long ngspice run
#   make rtl          only the Verilog decimation filter
#   make synth        optional: synthesise the filter with Yosys and count the cells
#   make sdm1         interactive run of spice/sdm1.spice (likewise sdm2)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
quick:
	$(PY) scripts/check.py --ngspice $(NGSPICE) --quick
rtl:
	iverilog -g2012 -o cic_tb.vvp rtl/cic3.v rtl/tb_cic.v && vvp cic_tb.vvp
synth:
	yosys -q -p "read_verilog rtl/cic3.v; synth -top cic3; tee -o /dev/stdout stat"
sdm1 sdm2:
	$(NGSPICE) spice/$@.spice
clean:
	rm -f cic_tb.vvp sdm*_bits.txt
.PHONY: check quick rtl synth sdm1 sdm2 clean
