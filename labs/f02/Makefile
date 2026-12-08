# F02 lab: VHDL from testbench to bitstream, with GHDL, Yosys (ghdl plugin), nextpnr and icestorm.
#
#   make            both VHDL testbenches, the mixed simulation, then the bitstream and its report
#   make sim        GHDL: uart_rx, then the whole design (with a VHDL model of uart_tx)
#   make break      plant each of the four bugs in uart_rx; the testbench must catch every one
#   make mixed      VHDL -> Verilog with GHDL, then simulate with the real uart_tx.sv in Icarus
#   make demo       the small examples: signals and variables, drivers and arithmetic
#   make errors     two files that are wrong on purpose: type errors, and a latch
#   make bit        Yosys + ghdl plugin, nextpnr, icepack -> build/top.bin
#   make report     utilisation and Fmax
#   make prog       program the board;   make waves   open the waveform;   make clean
GHDL     ?= ghdl
YOSYS    ?= yosys -m ghdl
IVERILOG ?= iverilog -g2012
NEXTPNR  ?= nextpnr-ice40
ICEPACK  ?= icepack
PYTHON   ?= python3
SEED     ?= 1
BUILD    := build
STD      := --std=08
PCF      := constraints/icebreaker.pcf
VHDL     := rtl/uart_pkg.vhd rtl/uart_rx.vhd rtl/led_cmd.vhd rtl/top.vhd
SIM      := $(STD) --workdir=$(BUILD)/sim
SYN      := $(STD) --workdir=$(BUILD)/synth
DEM      := $(STD) --workdir=$(BUILD)/demo
# GHDL puts file:line:column:@time:(severity): before every message: keep the time and the text
TIDY     := sed -E 's/^[^@]*@([0-9a-z]+):\((report|assertion) ([a-z]+)\): /[\1] /'

all: sim mixed bit report

$(BUILD):
	mkdir -p $(BUILD)/sim $(BUILD)/synth $(BUILD)/demo

analyse: | $(BUILD)
	@$(GHDL) -a $(SIM) rtl/uart_pkg.vhd rtl/uart_rx.vhd rtl/led_cmd.vhd tb/uart_tx_model.vhd rtl/top.vhd tb/tb_uart_rx.vhd tb/tb_top.vhd

sim: analyse
	@for t in tb_uart_rx tb_top; do \
	  $(GHDL) -e $(SIM) $$t && \
	  $(GHDL) -r $(SIM) $$t --wave=$(BUILD)/$$t.ghw 2>&1 | $(TIDY) | tee $(BUILD)/$$t.log; \
	  grep -q '] PASS' $(BUILD)/$$t.log || exit 1; \
	done

break: analyse
	@$(GHDL) -e $(SIM) tb_uart_rx
	@for b in 1 2 3 4; do \
	  $(GHDL) -r $(SIM) tb_uart_rx -gBUG=$$b > $(BUILD)/bug.log 2>&1; \
	  if grep -q 'PASS' $(BUILD)/bug.log; then echo "BUG $$b: NOT CAUGHT"; exit 1; \
	  else echo "BUG $$b caught: $$(grep -m1 'FAIL' $(BUILD)/bug.log | sed 's/.*FAIL: //')"; fi; \
	done

mixed: | $(BUILD)
	@$(GHDL) -a $(SYN) $(VHDL)
	@$(GHDL) --synth $(SYN) --out=verilog top > $(BUILD)/top_vhdl.v
	@$(IVERILOG) -o $(BUILD)/mixed.vvp $(BUILD)/top_vhdl.v rtl/uart_tx.sv tb/tb_mixed.sv
	@cd $(BUILD) && vvp -n mixed.vvp | grep -v VCD | tee mixed.log && grep -q '^PASS' mixed.log

demo: | $(BUILD)
	@for t in sig_var tb_sig_var resolve; do $(GHDL) -a $(DEM) demo/$$t.vhd; done
	@for t in tb_sig_var resolve; do $(GHDL) -e $(DEM) $$t && $(GHDL) -r $(DEM) $$t 2>&1 | $(TIDY); done

errors: | $(BUILD)
	-$(GHDL) -a $(DEM) demo/mismatch.vhd
	-$(GHDL) --synth $(DEM) demo/latch.vhd -e latch > /dev/null

bit: $(BUILD)/top.bin
$(BUILD)/top.json: $(VHDL) rtl/uart_tx.sv | $(BUILD)
	$(YOSYS) -q -l $(BUILD)/synth.log -p "ghdl $(STD) $(VHDL) -e top; read_verilog -sv rtl/uart_tx.sv; synth_ice40 -top top -json $@; stat"
$(BUILD)/top.asc: $(BUILD)/top.json $(PCF)
	$(NEXTPNR) --up5k --package sg48 --json $< --pcf $(PCF) --freq 12 --seed $(SEED) --asc $@ --report $(BUILD)/report.json -q -l $(BUILD)/pnr.log
$(BUILD)/top.bin: $(BUILD)/top.asc
	$(ICEPACK) $< $@
	@ls -l $@ | awk '{print "bitstream: " $$5 " bytes"}'

report: $(BUILD)/top.asc
	@$(PYTHON) scripts/report.py $(BUILD)/report.json $(BUILD)/pnr.log

prog: $(BUILD)/top.bin
	iceprog $< || openFPGALoader -b ice40_generic $<
waves:
	gtkwave $(BUILD)/tb_uart_rx.ghw &
clean:
	rm -rf $(BUILD)

.PHONY: all analyse sim break mixed demo errors bit report prog waves clean
