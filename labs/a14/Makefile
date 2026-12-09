# A14 lab: Nyquist-rate data converters. ngspice DACs, a SAR controller in Verilog, ADC models in Python.
#   make check        run everything and compare 15 results with hand analysis (a few seconds)
#   make rtl          only the Verilog SAR controller against all 256 codes
#   make synth        optional: synthesise the controller with Yosys and count the cells
#   make r2r          interactive run of spice/r2r.spice (likewise steer capdac sar)
NGSPICE ?= ngspice
PY      ?= python3

check:
	$(PY) scripts/check.py --ngspice $(NGSPICE)
rtl:
	iverilog -g2012 -o sar_tb.vvp rtl/sar_logic.v rtl/tb_sar.v && vvp sar_tb.vvp
synth:
	yosys -q -p "read_verilog rtl/sar_logic.v; synth -top sar_logic; tee -o /dev/stdout stat"
r2r steer capdac sar:
	$(NGSPICE) spice/$@.spice
clean:
	rm -f sar_tb.vvp
.PHONY: check rtl synth r2r steer capdac sar clean
