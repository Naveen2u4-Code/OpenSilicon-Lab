# D06 lab: memories, FIFOs and clock-domain crossing.
#
#   make              all four testbenches in Verilator (each must print PASS)
#   make async        the async FIFO at five clock ratios, with metastability injection
#   make break        the async FIFO with BINARY pointers: without injection, then with it
#   make cdc ARGS=+GAP=3   pass plusargs to a testbench (async_fifo: +WPER= +RPER=)
#   make icarus       the same testbenches in Icarus Verilog
#   make lint         Verilator -Wall lint of every RTL module
#   make compare      Yosys size of register files, SRAM models and FIFOs
#   make waves-async  open the async FIFO waveform in GTKWave (also waves-cdc, waves-sync)
#   make clean
VERILATOR ?= verilator
IVERILOG  ?= iverilog -g2012
YOSYS     ?= yosys
BUILD     := build

SRC_sync_fifo  := rtl/sync_fifo.sv
SRC_mem        := rtl/regfile.sv rtl/sram_sp.sv
SRC_async_fifo := rtl/sync_2ff.sv rtl/async_fifo.sv
SRC_cdc        := rtl/sync_2ff.sv rtl/pulse_sync.sv rtl/hs_sync.sv

# write-clock / read-clock periods in ns for "make async": equal-ish, both ways round,
# and far apart in both directions
RATIOS := 10:13 13:10 10:10.3 3.1:17 17:3.1

VL := $(VERILATOR) --binary --timing --trace -Wno-fatal -Wno-lint -Wno-style -Wno-ZERODLY

all: sync_fifo mem async_fifo cdc

$(BUILD):
	mkdir -p $(BUILD)

# ---------------------------------------------------------------- simulation
# $(call vrun,<name>,<top>,<sources>,<defines>,<plusargs>)
define vrun
$(VL) $(4) -Mdir $(BUILD)/vl_$(1) --top-module $(2) $(3) tb/$(2).sv >/dev/null && \
cd $(BUILD) && ./vl_$(1)/V$(2) $(5) | grep -v '^- ' | tee $(1).log && grep -q '^PASS' $(1).log
endef

sync_fifo mem: %: | $(BUILD)
	@$(call vrun,$*,tb_$*,$(SRC_$*),,)

# the CDC testbenches always run with metastability injection (see rtl/sync_2ff.sv)
async_fifo cdc: %: | $(BUILD)
	@$(call vrun,$*,tb_$*,$(SRC_$*),+define+META_INJECT,$(ARGS))

async: | $(BUILD)
	@$(VL) +define+META_INJECT -Mdir $(BUILD)/vl_async --top-module tb_async_fifo $(SRC_async_fifo) tb/tb_async_fifo.sv >/dev/null
	@for r in $(RATIOS); do \
	  w=$${r%%:*}; rr=$${r##*:}; \
	  (cd $(BUILD) && ./vl_async/Vtb_async_fifo +WPER=$$w +RPER=$$rr | grep -v '^- ' | tee async_$$w-$$rr.log; grep -q '^PASS' async_$$w-$$rr.log) || exit 1; \
	done

break: | $(BUILD)
	@echo "== binary pointers, plain RTL simulation (every flop samples cleanly)"
	@$(VL) +define+BINARY_PTR -Mdir $(BUILD)/vl_bin --top-module tb_async_fifo $(SRC_async_fifo) tb/tb_async_fifo.sv >/dev/null
	@cd $(BUILD) && ./vl_bin/Vtb_async_fifo | grep -v '^- ' | tail -4
	@echo "== binary pointers, metastability injected"
	@$(VL) +define+BINARY_PTR +define+META_INJECT -Mdir $(BUILD)/vl_binm --top-module tb_async_fifo $(SRC_async_fifo) tb/tb_async_fifo.sv >/dev/null
	@cd $(BUILD) && ./vl_binm/Vtb_async_fifo | grep -v '^- ' > break.log; 	  grep -m4 '^FAIL t' break.log; echo "  ..."; grep -E '^(wclk|  |FAIL:)' break.log

waves-sync: sync_fifo
	gtkwave $(BUILD)/sync_fifo.vcd &
waves-async: async_fifo
	gtkwave $(BUILD)/async_fifo.vcd &
waves-cdc: cdc
	gtkwave $(BUILD)/cdc.vcd &

icarus: | $(BUILD)
	@for t in sync_fifo mem async_fifo cdc; do \
	  case $$t in sync_fifo) src="$(SRC_sync_fifo)"; d="";; mem) src="$(SRC_mem)"; d="";; \
	              async_fifo) src="$(SRC_async_fifo)"; d="-DMETA_INJECT";; cdc) src="$(SRC_cdc)"; d="-DMETA_INJECT";; esac; \
	  $(IVERILOG) $$d -o $(BUILD)/iv_$$t.vvp $$src tb/tb_$$t.sv || exit 1; \
	  (cd $(BUILD) && vvp -n iv_$$t.vvp +N=5000 | tee iv_$$t.log | grep -E '^(PASS|FAIL)'; grep -q '^PASS' iv_$$t.log) || exit 1; \
	done

# ---------------------------------------------------------------- lint
lint:
	@for top in sync_2ff sync_fifo async_fifo regfile sram_sp pulse_sync hs_sync; do \
	  case $$top in async_fifo|pulse_sync|hs_sync) src="rtl/sync_2ff.sv rtl/$$top.sv";; *) src="rtl/$$top.sv";; esac; \
	  echo "== verilator --lint-only -Wall $$top"; \
	  $(VERILATOR) --lint-only -Wall --top-module $$top $$src || exit 1; \
	done
	@echo "lint: clean"

# ---------------------------------------------------------------- size
# measure <label> <yosys commands>: print cells and flip-flops after synthesis
define measure
$(YOSYS) -q -p "$(2); tee -q -o $(BUILD)/st.txt stat" >$(BUILD)/yosys.log 2>&1 || { echo "$(1): Yosys failed, see $(BUILD)/yosys.log"; exit 1; }; \
printf "%-34s %7s %7s\n" "$(1)" \
  $$(grep -m1 'Number of cells' $(BUILD)/st.txt | awk '{print $$NF}') \
  $$(grep -E 'DFF' $(BUILD)/st.txt | awk '{s+=$$NF} END {print s+0}')
endef

compare: | $(BUILD)
	@printf "%-34s %7s %7s\n" design cells flops
	@echo "---- register files, 32 bits wide, 2 read ports"
	@for a in 3 4 5 6; do \
	  $(call measure,regfile $$((1<<a)) x 32,read_verilog -sv rtl/regfile.sv; chparam -set AW $$a regfile; synth -flatten -top regfile); \
	done
	@echo "---- single-port SRAM model built from flip-flops (no macro)"
	@for a in 6 8; do \
	  $(call measure,sram_sp $$((1<<a)) x 32,read_verilog -sv rtl/sram_sp.sv; chparam -set AW $$a sram_sp; synth -flatten -top sram_sp); \
	done
	@echo "---- FIFOs, 8 bits wide"
	@$(call measure,sync_fifo 8 deep,read_verilog -sv rtl/sync_fifo.sv; synth -flatten -top sync_fifo)
	@$(call measure,async_fifo 16 deep,read_verilog -sv rtl/sync_2ff.sv rtl/async_fifo.sv; synth -flatten -top async_fifo)

clean:
	rm -rf $(BUILD)

.PHONY: all sync_fifo mem async_fifo cdc async break icarus lint compare waves-sync waves-async waves-cdc clean
