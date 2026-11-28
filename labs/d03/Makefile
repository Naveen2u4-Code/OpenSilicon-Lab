# D03 lab: Verilog for RTL.
#   make            run all three self-checking testbenches (Icarus Verilog)
#   make alu | counter | shift      run one of them
#   make waves-alu | waves-counter | waves-shift   open the VCD in GTKWave
#   make lint       Verilator lint of all RTL (must be clean)
#   make verilator  run the same three testbenches with Verilator (--binary --timing)
#   make verible    Verible lint + format check (skipped if Verible is not installed)
#   make synth      Yosys: cell count per design, and a latch check
#   make latch      lint + synthesize the deliberately broken decoder (step 4)
#   make clean
IVERILOG ?= iverilog -g2012 -Wall
VERILATOR ?= verilator
YOSYS    ?= yosys
BUILD    := build

RTL := rtl/alu8.v rtl/updown_counter.v rtl/shift_reg.v

all: alu counter shift

$(BUILD):
	mkdir -p $(BUILD)

# ---------------------------------------------------------------- simulation
$(BUILD)/alu8.vvp: rtl/alu8.v tb/tb_alu8.v | $(BUILD)
	$(IVERILOG) -o $@ $^
$(BUILD)/counter.vvp: rtl/updown_counter.v tb/tb_counter.v | $(BUILD)
	$(IVERILOG) -o $@ $^
$(BUILD)/shift_reg.vvp: rtl/shift_reg.v tb/tb_shift_reg.v | $(BUILD)
	$(IVERILOG) -o $@ $^

# vvp exits 0 even when a test fails, so grep for the PASS line to fail loudly
alu: $(BUILD)/alu8.vvp
	cd $(BUILD) && vvp -n alu8.vvp | tee alu8.log && grep -q '^PASS' alu8.log
counter: $(BUILD)/counter.vvp
	cd $(BUILD) && vvp -n counter.vvp | tee counter.log && grep -q '^PASS' counter.log
shift: $(BUILD)/shift_reg.vvp
	cd $(BUILD) && vvp -n shift_reg.vvp | tee shift_reg.log && grep -q '^PASS' shift_reg.log

waves-alu: alu
	gtkwave $(BUILD)/alu8.vcd &
waves-counter: counter
	gtkwave $(BUILD)/counter.vcd &
waves-shift: shift
	gtkwave $(BUILD)/shift_reg.vcd &

# ---------------------------------------------------------------- lint
lint:
	@for f in $(RTL); do \
	  echo "== verilator --lint-only -Wall $$f"; \
	  $(VERILATOR) --lint-only -Wall $$f || exit 1; \
	done
	@echo "lint: clean"

verible:
	@if command -v verible-verilog-lint >/dev/null 2>&1; then \
	  verible-verilog-lint $(RTL) && echo "verible lint: clean"; \
	  verible-verilog-format --verify $(RTL) || echo "(format differs: run verible-verilog-format --inplace <file> to apply)"; \
	else echo "Verible not installed: see the Setup page (optional extras)"; fi

# Verilator 5 can run the same timing-based testbenches (--binary --timing).
# A second simulator is a cheap way to expose races that one simulator happens to hide.
SRC_alu8      = rtl/alu8.v
SRC_counter   = rtl/updown_counter.v
SRC_shift_reg = rtl/shift_reg.v
verilator: vl-alu8 vl-counter vl-shift_reg
vl-%: | $(BUILD)
	$(VERILATOR) --binary --timing -Wno-fatal -Wno-WIDTH -Wno-lint -Mdir $(BUILD)/vl_$* 	  --top-module tb_$* $(SRC_$*) tb/tb_$*.v >/dev/null
	cd $(BUILD) && ./vl_$*/Vtb_$* | tee vl_$*.log && grep -q '^PASS' vl_$*.log

# ---------------------------------------------------------------- synthesis
synth: | $(BUILD)
	@for top in alu8 updown_counter shift_reg; do \
	  f=rtl/$$top.v; \
	  $(YOSYS) -q -l $(BUILD)/synth_$$top.log -p "read_verilog $$f; synth -top $$top; tee -o $(BUILD)/stat_$$top.txt stat" >/dev/null || exit 1; \
	  cells=$$(grep -m1 'Number of cells' $(BUILD)/stat_$$top.txt | awk '{print $$NF}'); \
	  if grep -q '^Latch inferred' $(BUILD)/synth_$$top.log; then lat="LATCH!"; else lat="no latches"; fi; \
	  printf "%-16s %6s cells   %s\n" $$top $$cells "$$lat"; \
	done

latch: | $(BUILD)
	-$(VERILATOR) --lint-only -Wall rtl/latch_bug.v
	$(YOSYS) -p "read_verilog rtl/latch_bug.v; proc; opt; stat" 2>&1 | tee $(BUILD)/latch.log | grep -iE "latch|\\\$$dlatch" || true

clean:
	rm -rf $(BUILD)

.PHONY: all alu counter shift waves-alu waves-counter waves-shift lint verible verilator synth latch clean
