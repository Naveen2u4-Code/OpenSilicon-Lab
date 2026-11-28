# D08 lab: AXI4-Lite register block, AHB-Lite to APB bridge, round-robin arbiter.
#
#   make                 run the three self-checking tests (Verilator)
#   make SIM=icarus      the same tests on Icarus Verilog
#   make axil N=2000     one test, with more random operations
#   make break           the same tests on three deliberately broken designs
#   make synth           Yosys: cells and flip-flops of each block
#   make wave            dump the bridge test to build/ahb2apb.vcd and open GTKWave
#   make clean

SIM  ?= verilator
DEFS ?=
TAG  ?=
N    ?=
ARGS  = $(if $(N),+N=$(N),)

RTL_axil    = rtl/axil_regs.sv
RTL_ahb2apb = rtl/ahb2apb.sv rtl/apb_regs.sv
RTL_arb     = rtl/rr_arbiter.sv

VFLAGS = --binary --timing -j 0 -Wno-fatal -Wno-lint -Wno-style

.PHONY: all axil ahb2apb arb break synth wave clean
all: axil ahb2apb arb

axil ahb2apb arb:
	@mkdir -p build
	@echo "== $@ ($(SIM)$(if $(DEFS), $(DEFS),))"
ifeq ($(SIM),icarus)
	@iverilog -g2012 $(DEFS) -o build/$@$(TAG).vvp $(RTL_$@) tb/tb_$@.sv
	@vvp -n build/$@$(TAG).vvp $(ARGS) | grep -v -e '^VCD info' -e 'finish called'
else
	@verilator $(VFLAGS) $(DEFS) --top-module tb_$@ -Mdir build/obj_$@$(TAG) -o sim \
	    $(RTL_$@) tb/tb_$@.sv > build/$@$(TAG).build.log 2>&1 || (cat build/$@$(TAG).build.log; false)
	@build/obj_$@$(TAG)/sim $(ARGS) | grep -v -e '^- ' -e 'finish'
endif

break:
	@$(MAKE) --no-print-directory axil    DEFS=-DBUG_W_ORDER    TAG=_bug
	@$(MAKE) --no-print-directory ahb2apb DEFS=-DBUG_NO_SETUP   TAG=_bug N=40
	@$(MAKE) --no-print-directory arb     DEFS=-DBUG_FIXED_PRIO TAG=_bug

synth:
	@mkdir -p build
	@for m in axil_regs apb_regs ahb2apb rr_arbiter; do \
	  yosys -q -p "read_verilog -sv rtl/$$m.sv; synth -flatten -top $$m; tee -q -o build/$$m.stat stat" || exit 1; \
	  printf '== %-11s ' $$m; \
	  awk '/Number of cells/ {c=$$4} /DFF/ {f+=$$2} END {printf "%5d cells, %4d flip-flops\n", c, f}' build/$$m.stat; \
	done

wave:
	@$(MAKE) --no-print-directory ahb2apb SIM=icarus DEFS=-DWAVES N=30
	gtkwave build/ahb2apb.vcd &

clean:
	rm -rf build
