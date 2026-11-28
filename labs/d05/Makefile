# D05 lab: datapath and arithmetic.
#   make              run the three self-checking testbenches with Verilator
#   make adders | mul | mac          run one of them
#   make waves-mac    open the MAC waveform in GTKWave
#   make icarus       the same testbenches in Icarus (fewer random vectors: Icarus is slower)
#   make lint         Verilator -Wall lint of every RTL module
#   make compare      Yosys area (cells) and delay (logic depth) of the adders, multipliers and MACs
#   make retime       Yosys retiming of retime_demo.sv, then simulate the retimed netlist against the RTL
#   make clean
#
# "depth" is the longest path in gates between flip-flops or ports after Yosys maps
# to its generic gate library (ltp -noff): a technology-independent stand-in for delay.
# D15 repeats the comparison with real SKY130 cells and static timing analysis.
VERILATOR ?= verilator
IVERILOG  ?= iverilog -g2012
YOSYS     ?= yosys
BUILD     := build

SRC_adders := rtl/rca.sv rtl/cla.sv rtl/ks.sv
SRC_mul    := rtl/ks.sv rtl/booth_wallace.sv
SRC_mac    := rtl/ks.sv rtl/booth_wallace.sv rtl/mac.sv
N_ICARUS_adders := +N=20000
N_ICARUS_mul    := +N=5000

all: adders mul mac

$(BUILD):
	mkdir -p $(BUILD)

# ---------------------------------------------------------------- simulation
adders mul mac: %: | $(BUILD)
	$(VERILATOR) --binary --timing --trace -Wno-fatal -Wno-lint -Wno-style -Wno-ZERODLY \
	  -Mdir $(BUILD)/vl_$* --top-module tb_$* $(SRC_$*) tb/tb_$*.sv >/dev/null
	cd $(BUILD) && ./vl_$*/Vtb_$* | grep -v '^- ' | tee $*.log && grep -q '^PASS' $*.log

waves-mac: mac
	gtkwave $(BUILD)/mac.vcd &

icarus: | $(BUILD)
	@for t in adders mul mac; do \
	  case $$t in adders) src="$(SRC_adders)"; n="$(N_ICARUS_adders)";; mul) src="$(SRC_mul)"; n="$(N_ICARUS_mul)";; mac) src="$(SRC_mac)"; n="";; esac; \
	  $(IVERILOG) -o $(BUILD)/iv_$$t.vvp $$src tb/tb_$$t.sv 2>&1 | grep -v -e 'unique0 qualities' -e 'constant selects' ; \
	  (cd $(BUILD) && vvp -n iv_$$t.vvp $$n | tee iv_$$t.log | grep -E '^(PASS|FAIL)'; grep -q '^PASS' iv_$$t.log) || exit 1; \
	done

# ---------------------------------------------------------------- lint
lint:
	@for top in rca cla ks plus booth_wallace mul_star mac retime_demo; do \
	  case $$top in booth_wallace) src="rtl/ks.sv rtl/$$top.sv";; mac) src="$(SRC_mac)";; *) src="rtl/$$top.sv";; esac; \
	  echo "== verilator --lint-only -Wall $$top"; \
	  $(VERILATOR) --lint-only -Wall --top-module $$top $$src || exit 1; \
	done
	@echo "lint: clean"

# ---------------------------------------------------------------- area / delay
# measure <label> <yosys commands>: print cells, flip-flops and logic depth
define measure
$(YOSYS) -q -p "$(2); tee -q -o $(BUILD)/st.txt stat; tee -q -o $(BUILD)/ltp.txt ltp -noff" >$(BUILD)/yosys.log 2>&1 || { echo "$(1): Yosys failed, see $(BUILD)/yosys.log"; exit 1; }; \
printf "%-28s %7s %6s %6s\n" "$(1)" \
  $$(grep -m1 'Number of cells' $(BUILD)/st.txt | awk '{print $$NF}') \
  $$(grep -E 'DFF' $(BUILD)/st.txt | awk '{s+=$$NF} END {print s+0}') \
  $$(grep -oE 'length=[0-9]+' $(BUILD)/ltp.txt | grep -oE '[0-9]+')
endef

compare: | $(BUILD)
	@printf "%-28s %7s %6s %6s\n" design cells flops depth
	@echo "---- adders"
	@for w in 16 32 64; do for m in rca cla ks plus; do \
	  $(call measure,$$m W=$$w,read_verilog -sv rtl/$$m.sv; chparam -set W $$w $$m; synth -flatten -top $$m); \
	done; done
	@echo "---- 16x16 signed multipliers"
	@$(call measure,mul_star ('*'),read_verilog -sv rtl/mul_star.sv; synth -flatten -top mul_star)
	@$(call measure,booth_wallace FAST=0 ('+'),read_verilog -sv rtl/ks.sv rtl/booth_wallace.sv; chparam -set FAST 0 booth_wallace; synth -flatten -top booth_wallace)
	@$(call measure,booth_wallace FAST=1 (KS),read_verilog -sv rtl/ks.sv rtl/booth_wallace.sv; synth -flatten -top booth_wallace)
	@echo "---- MAC"
	@for p in 0 1; do for b in 0 1; do \
	  $(call measure,mac PIPE=$$p BOOTH=$$b,read_verilog -sv $(SRC_mac); chparam -set PIPE $$p -set BOOTH $$b mac; synth -flatten -top mac); \
	done; done

# ---------------------------------------------------------------- retiming
# abc -dff passes the flip-flops to ABC, which may move them through the logic.
retime: | $(BUILD)
	@printf "%-28s %7s %6s %6s\n" design cells flops depth
	@$(call measure,retime_demo (as written),read_verilog -sv rtl/retime_demo.sv; synth -top retime_demo)
	@$(call measure,retime_demo (abc -dff),read_verilog -sv rtl/retime_demo.sv; synth -top retime_demo; abc -dff -D 1; opt_clean)
	@$(YOSYS) -q -p "read_verilog -sv rtl/retime_demo.sv; synth -top retime_demo; abc -dff -D 1; opt_clean; \
	  rename retime_demo retime_demo_rt; write_verilog -noattr $(BUILD)/retime_demo_rt.v" >/dev/null
	@$(IVERILOG) -o $(BUILD)/retime.vvp rtl/retime_demo.sv $(BUILD)/retime_demo_rt.v tb/tb_retime.sv
	@cd $(BUILD) && vvp -n retime.vvp | tee retime.log | grep -E '^(PASS|FAIL)' && grep -q '^PASS' retime.log

clean:
	rm -rf $(BUILD)

.PHONY: all adders mul mac waves-mac icarus lint compare retime clean
