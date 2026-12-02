# D09 lab: UART + SPI + GPIO/timer on APB, driven by a boot-ROM sequencer, built for an
# iCE40 UP5K (iCEBreaker board) with the open-source flow.
#
#   make            all four testbenches in Icarus, then the bitstream and its report
#   make sim        tb_uart, tb_spi, tb_gpio, tb_soc (each must print PASS)
#   make SIM=verilator sim     the same testbenches in Verilator (--timing)
#   make asm        assemble boot.s -> build/boot.hex (FPGA) and build/boot_sim.hex (-D SIM)
#   make synth      Yosys synth_ice40     -> build/top.json, build/synth.log
#   make pnr        nextpnr-ice40         -> build/top.asc, build/report.json
#   make bit        icepack               -> build/top.bin
#   make report     utilisation and Fmax
#   make prog       program the iCEBreaker (openFPGALoader; iceprog also works)
#   make term       open the board's serial port at 115200 baud (picocom)
#   make openocd-dry  OpenOCD without hardware: parses openocd/dry-run.cfg, starts the GDB server
#   make wave T=tb_soc   simulate one testbench with a VCD and open GTKWave
#   make clean
SIM      ?= icarus
IVERILOG ?= iverilog -g2012
VERILATOR?= verilator
YOSYS    ?= yosys
NEXTPNR  ?= nextpnr-ice40
ICEPACK  ?= icepack
PYTHON   ?= python3
LOADER   ?= openFPGALoader
OPENOCD  ?= openocd
TTY      ?= /dev/ttyUSB1
DEVICE   := --up5k --package sg48
PCF      := constraints/icebreaker.pcf
FREQ     ?= 12
BUILD    := build
RTL      := rtl/uart.sv rtl/apb_uart.sv rtl/apb_spi.sv rtl/apb_gpio_timer.sv rtl/apb_soc.sv rtl/seq_master.sv rtl/soc.sv
TBS      := tb_uart tb_spi tb_gpio tb_soc

all: sim bit report

$(BUILD):
	mkdir -p $(BUILD)

asm: $(BUILD)/boot.hex $(BUILD)/boot_sim.hex
$(BUILD)/boot.hex: boot.s scripts/asm.py | $(BUILD)
	$(PYTHON) scripts/asm.py boot.s -o $@
$(BUILD)/boot_sim.hex: boot.s scripts/asm.py | $(BUILD)
	$(PYTHON) scripts/asm.py boot.s -o $@ -D SIM

sim: $(BUILD)/boot_sim.hex
	@for t in $(TBS); do echo "== $$t ($(SIM))"; $(MAKE) -s run T=$$t || exit 1; done

run: | $(BUILD)
ifeq ($(SIM),verilator)
	@$(VERILATOR) --binary --timing -Wno-fatal -Wno-lint -Wno-style --timescale 1ns/1ps -Itb \
	  --top-module $(T) -o $(T) --Mdir $(BUILD)/obj_$(T) $(RTL) tb/$(T).sv > $(BUILD)/$(T).build.log 2>&1 \
	  || (tail -20 $(BUILD)/$(T).build.log; exit 1)
	@$(BUILD)/obj_$(T)/$(T) $(ARGS) | tee $(BUILD)/$(T).log; grep -q '^PASS' $(BUILD)/$(T).log
else
	@$(IVERILOG) -Itb -o $(BUILD)/$(T).vvp $(RTL) tb/$(T).sv
	@vvp -n $(BUILD)/$(T).vvp $(ARGS) | grep -v VCD | tee $(BUILD)/$(T).log; grep -q '^PASS' $(BUILD)/$(T).log
endif

wave: $(BUILD)/boot_sim.hex
	$(MAKE) run T=$(T) SIM=icarus ARGS=+vcd
	gtkwave $(T).vcd &

synth: $(BUILD)/top.json
$(BUILD)/top.json: $(RTL) $(BUILD)/boot.hex
	$(YOSYS) -q -l $(BUILD)/synth.log -p "read_verilog -sv $(RTL); synth_ice40 -top top -json $@; stat"

pnr: $(BUILD)/top.asc
$(BUILD)/top.asc: $(BUILD)/top.json $(PCF)
	$(NEXTPNR) $(DEVICE) --json $< --pcf $(PCF) --freq $(FREQ) --asc $@ --report $(BUILD)/report.json -q -l $(BUILD)/pnr.log

bit: $(BUILD)/top.bin
$(BUILD)/top.bin: $(BUILD)/top.asc
	$(ICEPACK) $< $@
	@ls -l $@ | awk '{print "bitstream: " $$5 " bytes"}'

report: $(BUILD)/top.asc
	@$(PYTHON) scripts/report.py $(BUILD)/report.json $(BUILD)/pnr.log

prog: $(BUILD)/top.bin
	$(LOADER) -b ice40_generic $<

term:
	picocom -b 115200 $(TTY)

openocd-dry:
	-timeout 20 $(OPENOCD) -f openocd/dry-run.cfg -c "init; shutdown"

clean:
	rm -rf $(BUILD) *.vcd

.PHONY: all asm sim run wave synth pnr bit report prog term openocd-dry clean
