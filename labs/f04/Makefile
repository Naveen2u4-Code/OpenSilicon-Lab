# F04 lab: board bring-up and on-chip debug on an iCE40 UP5K (iCEBreaker board).
#
# Without a board:
#   make sim                     testbench: JTAG, logic analyzer, three button presses (DEBOUNCE=1)
#   make sim DEBOUNCE=0          the same with the first version of the design: watch it fail
#   make waves                   the testbench's capture as a VCD for GTKWave / PulseView
#   make decode                  sigrok-cli decodes the UART and JTAG pins of the testbench
#   make openocd                 real OpenOCD debugs the board simulated by Verilator
#   make bit / make blink        bitstreams for the full design / for bring-up stage 1
#   make report                  the bring-up test report, from everything above
# With a board (not run by the author: no board was connected):
#   make prog-blink / make prog  write the bitstream to the board's flash with openFPGALoader
#   make hw-debug                OpenOCD through an FT2232H cable on PMOD1A (openocd/icebreaker.cfg)
DEBOUNCE ?= 1
YOSYS    ?= yosys
NEXTPNR  ?= nextpnr-ice40
ICEPACK  ?= icepack
IVERILOG ?= iverilog -g2012
VERILATOR ?= verilator
OPENOCD  ?= openocd
LOADER   ?= openFPGALoader
SIGROK   ?= sigrok-cli
PYTHON   ?= python3
RTL      := rtl/uart_tx.sv rtl/jtag_tap.sv rtl/ila.sv rtl/top.sv
PNR      := $(NEXTPNR) --up5k --package sg48 --pcf constraints/icebreaker.pcf --freq 12 -q
SR       := -I vcd:downsample=1000 -i build/pins.vcd

all: sim waves decode openocd bit report

build:
	@mkdir -p build

sim: | build
	@$(IVERILOG) -Ptb_top.DEBOUNCE=$(DEBOUNCE) -o build/tb.vvp $(RTL) tb/tb_top.sv
	@cd build && vvp -n tb.vvp +VCD | grep -v '^VCD info' | tee sim_$(DEBOUNCE).log

waves: | build
	@test -f build/ila_capture.txt || $(MAKE) --no-print-directory sim
	@$(PYTHON) scripts/ila2vcd.py build/ila_capture.txt build/ila.vcd

decode: | build
	@test -f build/tb_top.vcd || $(MAKE) --no-print-directory sim
	@$(PYTHON) scripts/vcd4sigrok.py build/tb_top.vcd build/pins.vcd
	@$(SIGROK) $(SR) -P uart:rx=tx:baudrate=1500000:format=ascii -A uart=rx-data | sed 's/^uart-1: //' | tr -d '\n' | sed 's/\[0D\]//g; s/\[0A\]/\n/g' | tee build/decode_uart.txt
	@$(SIGROK) $(SR) -P jtag:tdi=tdi:tdo=tdo:tck=tck:tms=tms -A jtag=bitstring-tdi:bitstring-tdo | sed 's/^jtag-1: //' > build/decode_jtag.txt
	@head -n 14 build/decode_jtag.txt; echo "... $$(wc -l < build/decode_jtag.txt) lines in build/decode_jtag.txt"

build/vl$(DEBOUNCE)/board: $(RTL) sim/rbb_main.cpp | build
	$(VERILATOR) --cc --exe --build -j 4 -Wno-fatal -Wno-lint -Wno-style --top-module top \
	  -GDEBOUNCE=$(DEBOUNCE) -GPOR_BITS=8 -GDB_CYCLES=2000 -Mdir build/vl$(DEBOUNCE) -o board \
	  $(RTL) sim/rbb_main.cpp > build/verilator.log

openocd: build/vl$(DEBOUNCE)/board
	@build/vl$(DEBOUNCE)/board > build/board.log & sleep 1; \
	  $(OPENOCD) -f openocd/sim.cfg -f openocd/debug.tcl > build/openocd.log 2>&1; wait
	@grep -E '^(Info : JTAG tap|Error|ila:)' build/openocd.log; cat build/board.log
	@$(PYTHON) scripts/ila2vcd.py build/ila_openocd.txt build/ila_openocd.vcd

build/top.json: $(RTL) | build
	@$(YOSYS) -q -l build/top_yosys.log -p "read_verilog -sv $(RTL); chparam -set DEBOUNCE $(DEBOUNCE) top; \
	  synth_ice40 -top top -json $@; stat" > /dev/null
build/blink.json: rtl/blink.sv | build
	@$(YOSYS) -q -l build/blink_yosys.log -p "read_verilog -sv rtl/blink.sv; synth_ice40 -top blink -json $@; stat" > /dev/null

build/%.bin: build/%.json constraints/icebreaker.pcf
	@$(PNR) --json $< --asc build/$*.asc -l build/$*_pnr.log
	@$(ICEPACK) build/$*.asc $@
	@grep 'Max frequency' build/$*_pnr.log | sed 's/^Info: //; s/\$$SB_IO_IN_\$$glb_clk//' | awk '{last[$$5] = $$0} END {for (c in last) print last[c]}' | sort
	@ls -l $@ | awk '{print "bitstream: " $$5 " bytes"}'

bit: build/top.bin
blink: build/blink.bin

prog-blink: build/blink.bin
	$(LOADER) -b ice40_generic build/blink.bin
prog: build/top.bin
	$(LOADER) -b ice40_generic build/top.bin
hw-debug:
	$(OPENOCD) -f openocd/icebreaker.cfg -f openocd/debug.tcl

report: | build
	@$(PYTHON) scripts/report.py build > build/bringup_report.md && cat build/bringup_report.md

clean:
	rm -rf build

.PHONY: all sim waves decode openocd bit blink prog-blink prog hw-debug report clean
