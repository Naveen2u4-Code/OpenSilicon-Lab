# D00 lab: one counter through the open-source front-end flow.
#   make sim      RTL simulation in Icarus Verilog (must print PASS)
#   make waves    open the waveform in GTKWave
#   make synth    synthesize with Yosys: cell report + gate-level netlist build/counter_net.v
#   make gls      gate-level simulation: the same testbench on the synthesized netlist
#                 (write_verilog prints Yosys's generic cells as plain expressions, so no cell library is needed)
#   make clean
IVERILOG ?= iverilog -g2012
YOSYS    ?= yosys
BUILD    := build

all: sim synth gls

$(BUILD):
	mkdir -p $(BUILD)

sim: | $(BUILD)
	$(IVERILOG) -o $(BUILD)/rtl.vvp counter.v tb_counter.v
	cd $(BUILD) && vvp -n rtl.vvp | tee rtl.log && grep -q '^PASS' rtl.log

waves: sim
	gtkwave $(BUILD)/counter.vcd &

synth: | $(BUILD)
	$(YOSYS) -q -p "read_verilog counter.v; synth -top counter; tee -o $(BUILD)/stat.txt stat; write_verilog -noattr $(BUILD)/counter_net.v"
	@grep -E 'Number of cells|^ +[$$]_' $(BUILD)/stat.txt
	@echo "netlist: $(BUILD)/counter_net.v ($$(wc -l < $(BUILD)/counter_net.v) lines)"

gls: synth
	$(IVERILOG) -o $(BUILD)/gls.vvp $(BUILD)/counter_net.v tb_counter.v
	cd $(BUILD) && vvp -n gls.vvp | tee gls.log && grep -q '^PASS' gls.log

clean:
	rm -rf $(BUILD)

.PHONY: all sim waves synth gls clean
