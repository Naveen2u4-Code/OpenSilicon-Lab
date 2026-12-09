# D12 lab: a UVM environment for a UART, in Python (pyuvm) and in SystemVerilog.
#
#   make                  the five pyuvm tests on the clean UART (all must PASS)
#   make TEST=ErrorTest   one test          SEED=7  N=100  BUG=1..5  WAVES=1 (build/icN/uart_dut.fst)
#   make topology         print the component tree
#   make bugs             every test against each of the five bugs
#   make sv               the SystemVerilog UVM version in Verilator (first build: minutes)
#   make sv SVTEST=error_test BUG=2   (ARGS=+UVM_VERBOSITY=UVM_HIGH for more messages)
#   make uvm              fetch the UVM library that "make sv" needs (once)
#   make lint             Verilator lint of the RTL
#
# Needs: pip install pyuvm (it brings cocotb) and Icarus Verilog; Verilator 5.050 + z3 for sv.
TEST   ?=
SEED   ?= 1
N      ?= 40
BUG    ?=
SVTEST ?= rand_test
UVM    ?= uvm
PY     ?= python3
RTL    := rtl/uart.sv rtl/uart_dut.sv
B      := build/ic$(BUG)
VL     := build/vl$(BUG)
DEF    := $(if $(BUG),-DBUG_$(BUG))

.PHONY: all bugs topology sv uvm lint clean
all:
	@mkdir -p $(B)
	@$(MAKE) --no-print-directory -C tb TEST=$(TEST) SEED=$(SEED) N=$(N) BUG=$(BUG) TOPOLOGY=$(TOPOLOGY) WAVES=$(WAVES) > $(B)/sim.log 2>&1; \
	  $(PY) scripts/show.py $(B)/sim.log

topology:
	@$(MAKE) --no-print-directory all TEST=SmokeTest TOPOLOGY=1

bugs:
	@$(PY) scripts/bug_matrix.py

uvm:
	git clone --depth 1 https://github.com/chipsalliance/uvm-verilator $(UVM)

SVSRC := sv/uart_if.sv sv/uart_pkg.sv sv/tb_top.sv
$(VL)/Vtb_top: $(RTL) $(SVSRC)
	@test -f $(UVM)/src/uvm_pkg.sv || { echo "no UVM library in $(UVM)/: run 'make uvm' first"; exit 1; }
	@mkdir -p build; echo "== verilator $(DEF) (the UVM library is large: the first build takes 2 to 5 minutes)"
	@verilator --binary --timing -j 0 -Wno-fatal -Wno-lint -Wno-style +define+UVM_NO_DPI $(DEF) +incdir+$(UVM)/src \
	  --top-module tb_top -Mdir $(VL) $(UVM)/src/uvm_pkg.sv $(RTL) $(SVSRC) > $(VL).log 2>&1 || { tail -20 $(VL).log; exit 1; }

sv: $(VL)/Vtb_top
	@$(VL)/Vtb_top +UVM_TESTNAME=$(SVTEST) +UVM_NO_RELNOTES +verilator+seed+$(SEED) $(ARGS) > $(VL).out 2>&1; \
	  $(PY) scripts/show.py --sv $(VL).out

lint:
	verilator --lint-only -Wall -Wno-DECLFILENAME -Wno-WIDTHEXPAND $(RTL) --top-module uart_dut

clean:
	rm -rf build tb/__pycache__
