# F01 lab: the open-source FPGA flow on an iCE40 UP5K (iCEBreaker board).
#
#   make            simulate top.sv in Icarus (must print PASS), then build the bitstream
#   make sim        Icarus simulation with a UART receiver model
#   make synth      Yosys synth_ice40          -> build/top.json, build/synth.log
#   make pnr        nextpnr-ice40 place & route -> build/top.asc,  build/pnr.log, build/report.json
#   make bit        icepack                     -> build/top.bin (the bitstream)
#   make report     utilisation and Fmax from build/report.json
#   make timing     icetime static timing on the routed design
#   make map        how each block in rtl/infer.sv maps onto LUTs, carries, BRAM and DSP
#   make xilinx     the same design synthesised for a Xilinx Artix-7 (6-input LUTs) by Yosys
#   make sweep      place & route at several target clocks and seeds
#   make prog       program the board over USB (iceprog or openFPGALoader)
#   make waves      open the simulation waveform in GTKWave
#   make clean
IVERILOG ?= iverilog -g2012
YOSYS    ?= yosys
NEXTPNR  ?= nextpnr-ice40
ICEPACK  ?= icepack
ICETIME  ?= icetime
PYTHON   ?= python3
DEVICE   := --up5k --package sg48
PCF      := constraints/icebreaker.pcf
FREQ     ?= 12
SEED     ?= 1
BUILD    := build
RTL      := rtl/uart_tx.sv rtl/top.sv

all: sim bit report

$(BUILD):
	mkdir -p $(BUILD)

sim: | $(BUILD)
	@$(IVERILOG) -o $(BUILD)/tb_top.vvp $(RTL) tb/tb_top.sv
	@cd $(BUILD) && vvp -n tb_top.vvp | grep -v VCD | tee sim.log && grep -q '^PASS' sim.log

synth: $(BUILD)/top.json
$(BUILD)/top.json: $(RTL) | $(BUILD)
	$(YOSYS) -q -l $(BUILD)/synth.log -p "read_verilog -sv $(RTL); synth_ice40 -top top -json $@; stat"

pnr: $(BUILD)/top.asc
$(BUILD)/top.asc: $(BUILD)/top.json $(PCF)
	$(NEXTPNR) $(DEVICE) --json $< --pcf $(PCF) --freq $(FREQ) --seed $(SEED) \
	  --asc $@ --report $(BUILD)/report.json -q -l $(BUILD)/pnr.log

bit: $(BUILD)/top.bin
$(BUILD)/top.bin: $(BUILD)/top.asc
	$(ICEPACK) $< $@
	@ls -l $@ | awk '{print "bitstream: " $$5 " bytes"}'

report: $(BUILD)/top.asc
	@$(PYTHON) scripts/report.py $(BUILD)/report.json $(BUILD)/pnr.log

timing: $(BUILD)/top.asc
	$(ICETIME) -d up5k -P sg48 -p $(PCF) -c $(FREQ) -t $< | tail -n 25

map: | $(BUILD)
	@$(PYTHON) scripts/map.py "$(YOSYS)"

sweep: $(BUILD)/top.json
	@for f in 12 50 100 150; do for s in 1 2 3; do \
	  $(NEXTPNR) $(DEVICE) --json $(BUILD)/top.json --pcf $(PCF) --freq $$f --seed $$s \
	    --report $(BUILD)/sw.json -q -l $(BUILD)/sw.log >/dev/null 2>&1; \
	  printf "target %3s MHz seed %s: " $$f $$s; $(PYTHON) scripts/report.py --fmax $(BUILD)/sw.json; \
	done; done

xilinx: | $(BUILD)
	@$(YOSYS) -q -l $(BUILD)/xilinx.log -p "read_verilog -sv $(RTL) rtl/arty_top.sv; synth_xilinx -flatten -top arty_top -family xc7; tee -o $(BUILD)/xilinx_stat.txt stat" >/dev/null
	@grep -E '^ +(LUT|FD|CARRY|BUFG|IBUF|OBUF)' $(BUILD)/xilinx_stat.txt

prog: $(BUILD)/top.bin
	iceprog $< || openFPGALoader -b ice40_generic $<

waves:
	gtkwave $(BUILD)/top.vcd &

clean:
	rm -rf $(BUILD)

.PHONY: all sim synth pnr bit report timing map xilinx sweep prog waves clean
