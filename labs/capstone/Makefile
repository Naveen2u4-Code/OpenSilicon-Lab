# Capstone: 8-bit 1 MS/s SAR ADC with a digital back end. Starter kit.
#
#   make check      everything below, checked against docs/spec.md (13 checks)
#   make model      the system model: one ideal chip
#   make mc         Monte Carlo: 500 chips, SIGMA=% unit mismatch, NOISE=LSB rms
#   make sweep      yield against unit-capacitor mismatch, with and without comparator noise
#   make spice      the StrongARM comparator in ngspice: decision time against input
#   make sim        mixed-signal simulation, then ENOB   (ARGS="+SIGMA=2 +NOISE=0.2 +OFFSET=1 +HOSTGAP=13 +SEED=3")
#   make spectrum   ENOB plus a spectrum plot in build/spectrum.png
#   make lint       Verilator -Wall
#   make synth      Yosys: cells by type, in build/synth_stat.txt
#   make wave       waveform of the first conversions in GTKWave
PY    ?= python3
ARGS  ?=
SIGMA ?= 2
NOISE ?= 0
RTL   := rtl/sync_fifo.sv rtl/sar_ctrl.sv rtl/adc_top.sv

.PHONY: check model mc sweep spice sim spectrum lint synth wave clean
check:
	@$(PY) scripts/check.py

model:
	@$(PY) model/sar_model.py

mc:
	@$(PY) model/sar_model.py --sigma $(SIGMA) --noise $(NOISE) --mc 500

sweep:
	@$(PY) model/sar_model.py --sweep

spice:
	@ngspice -b spice/comparator.spice 2>/dev/null | grep RESULT

build/tb_adc.vvp: $(RTL) tb/tb_adc.sv
	@mkdir -p build && iverilog -g2012 -o $@ $(RTL) tb/tb_adc.sv

sim: build/tb_adc.vvp
	@vvp -n build/tb_adc.vvp $(ARGS) | grep -v 'VCD info\|finish called'
	@$(PY) scripts/enob.py build/codes.txt

spectrum: sim
	@$(PY) scripts/enob.py build/codes.txt --plot build/spectrum.png | tail -1

lint:
	verilator --lint-only -Wall --top-module adc_top $(RTL)

synth:
	@mkdir -p build && yosys -q -p "read_verilog -sv $(RTL); synth -top adc_top -flatten; tee -o build/synth_stat.txt stat" >/dev/null && grep -A30 "Number of cells" build/synth_stat.txt

wave: build/tb_adc.vvp
	@vvp -n build/tb_adc.vvp +NS=16 +VCD >/dev/null; gtkwave build/tb_adc.vcd &

clean:
	rm -rf build model/__pycache__ scripts/__pycache__
