# D04 lab: SystemVerilog for design, FSMs.
#   make              run all three self-checking testbenches with Verilator
#   make seq1011 | vending | traffic       run one of them
#   make waves-seq1011 | waves-vending | waves-traffic   open the VCD in GTKWave
#   make icarus       run seq1011 and traffic in Icarus too (second simulator)
#   make lint         Verilator -Wall lint of every RTL module (must be clean)
#   make synth        Yosys: cells, flip-flops and a latch check for each FSM
#   make encoding     Yosys: the same FSMs re-encoded as binary and one-hot
#   make bugs         Verilator / Yosys on the four deliberate mistakes in fsm_mistakes.sv
#   make clean
#
# Yosys 0.33's own SystemVerilog reader does not understand package types in ports,
# so files that import fsm_pkg are first converted to Verilog-2005 with sv2v
# (included in IIC-OSIC-TOOLS; https://github.com/zachjs/sv2v). Without sv2v,
# the targets fall back to "read_verilog -sv", which handles the files that do not
# use the package (seq1011_moore, seq1011_mealy, reset_sync, fsm_mistakes).
VERILATOR ?= verilator
IVERILOG  ?= iverilog -g2012
YOSYS     ?= yosys
SV2V      ?= sv2v
BUILD     := build
PKG       := rtl/fsm_pkg.sv

SRC_seq1011 := rtl/seq1011_moore.sv rtl/seq1011_mealy.sv
SRC_vending := rtl/vend_if.sv rtl/vending.sv
SRC_traffic := rtl/reset_sync.sv rtl/traffic.sv

TOPS := seq1011_moore seq1011_mealy vending traffic reset_sync

all: seq1011 vending traffic

$(BUILD):
	mkdir -p $(BUILD)

# ---------------------------------------------------------------- simulation
# Verilator 5 compiles design + testbench to C++ (--binary), runs delays and
# @(event) controls (--timing) and writes the VCD (--trace).
# The package is always compiled first.
seq1011 vending traffic: %: | $(BUILD)
	$(VERILATOR) --binary --timing --trace -Wno-fatal -Wno-lint -Wno-style -Wno-ZERODLY \
	  -Mdir $(BUILD)/vl_$* --top-module tb_$* $(PKG) $(SRC_$*) tb/tb_$*.sv >/dev/null
	cd $(BUILD) && ./vl_$*/Vtb_$* | grep -v '^- ' | tee $*.log && grep -q '^PASS' $*.log

waves-%: %
	gtkwave $(BUILD)/$*.vcd &

# Icarus 12 runs these two (it has no modport ports, so tb_vending needs Verilator).
# It prints "sorry: Case unique/unique0 qualities are ignored": harmless.
icarus: | $(BUILD)
	@for t in seq1011 traffic; do \
	  case $$t in seq1011) src="$(SRC_seq1011)";; traffic) src="$(SRC_traffic)";; esac; \
	  $(IVERILOG) -o $(BUILD)/iv_$$t.vvp $(PKG) $$src tb/tb_$$t.sv 2>&1 | grep -v 'unique0 qualities' ; \
	  (cd $(BUILD) && vvp -n iv_$$t.vvp | tee iv_$$t.log | grep -E '^(PASS|FAIL)'; grep -q '^PASS' iv_$$t.log) || exit 1; \
	done

# ---------------------------------------------------------------- lint
lint:
	@for top in $(TOPS); do \
	  case $$top in seq1011_*|reset_sync) src="rtl/$$top.sv";; *) src="$(PKG) rtl/$$top.sv";; esac; \
	  echo "== verilator --lint-only -Wall $$src"; \
	  $(VERILATOR) --lint-only -Wall --top-module $$top $$src || exit 1; \
	done
	@echo "lint: clean"

# ---------------------------------------------------------------- synthesis
# read_sv <top>: emit the Yosys read command for one top module
HAVE_SV2V := $(shell command -v $(SV2V) >/dev/null 2>&1 && echo yes)
ifeq ($(HAVE_SV2V),yes)
define to_v
$(SV2V) $(PKG) rtl/$(1).sv > $(BUILD)/$(1).v && echo "read_verilog $(BUILD)/$(1).v"
endef
else
define to_v
echo "read_verilog -sv rtl/$(1).sv"
endef
endif

synth: | $(BUILD)
	@[ "$(HAVE_SV2V)" = yes ] || echo "(sv2v not found: vending and traffic will fail to parse; see the comment at the top)"
	@printf "%-15s %6s %6s   %s\n" module cells flops latches
	@for top in $(TOPS); do \
	  rd=$$($(call to_v,$$top)) || exit 1; \
	  $(YOSYS) -q -l $(BUILD)/synth_$$top.log -p "$$rd; synth -top $$top; tee -o $(BUILD)/stat_$$top.txt stat" >/dev/null 2>&1 \
	    || { echo "$$top: Yosys failed, see $(BUILD)/synth_$$top.log"; continue; }; \
	  cells=$$(grep -m1 'Number of cells' $(BUILD)/stat_$$top.txt | awk '{print $$NF}'); \
	  flops=$$(grep -E '\$$_(S?DFF|ADFF)' $(BUILD)/stat_$$top.txt | awk '{s+=$$NF} END {print s+0}'); \
	  if grep -q '^Latch inferred' $(BUILD)/synth_$$top.log; then lat="LATCH!"; else lat="none"; fi; \
	  printf "%-15s %6s %6s   %s\n" $$top $$cells $$flops "$$lat"; \
	done

# Yosys finds the state register, then re-encodes it. setattr forces the encoding.
encoding: | $(BUILD)
	@printf "%-15s %-8s %6s %6s\n" module encoding cells flops
	@for top in seq1011_moore vending; do \
	  rd=$$($(call to_v,$$top)) || exit 1; \
	  for enc in binary one-hot; do \
	    $(YOSYS) -q -l $(BUILD)/enc_$${top}_$$enc.log -p "$$rd; proc; setattr -set fsm_encoding \"$$enc\" w:state; synth -top $$top; tee -o $(BUILD)/enc_$${top}_$$enc.txt stat" >/dev/null 2>&1 \
	      || { echo "$$top: Yosys failed, see $(BUILD)/enc_$${top}_$$enc.log"; break; }; \
	    cells=$$(grep -m1 'Number of cells' $(BUILD)/enc_$${top}_$$enc.txt | awk '{print $$NF}'); \
	    flops=$$(grep -E '\$$_(S?DFF|ADFF)' $(BUILD)/enc_$${top}_$$enc.txt | awk '{s+=$$NF} END {print s+0}'); \
	    printf "%-15s %-8s %6s %6s\n" $$top $$enc $$cells $$flops; \
	  done; \
	done
	@echo "State tables: grep -A8 'Recoding FSM' $(BUILD)/enc_*_one-hot.log"

# ---------------------------------------------------------------- deliberate mistakes
bugs:
	@for b in BUG1 BUG2 BUG3 BUG4; do \
	  echo "=================== $$b"; \
	  $(VERILATOR) --lint-only -Wall -D$$b rtl/fsm_mistakes.sv 2>&1 | grep -E '^%(Error|Warning)-' || echo "(verilator: no message)"; \
	done
	@echo "=================== BUG2 in Yosys"
	@$(YOSYS) -p "read_verilog -sv -DBUG2 rtl/fsm_mistakes.sv; proc" 2>&1 | grep -E '^ERROR' || true

clean:
	rm -rf $(BUILD)

.PHONY: all seq1011 vending traffic icarus lint synth encoding bugs clean
