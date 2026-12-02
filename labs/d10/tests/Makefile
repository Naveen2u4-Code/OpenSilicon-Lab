# D10 lab: cocotb runner for tests/test_fifo.py (called by the lab Makefile: make cocotb)
#   make            all tests against the clean FIFO, in Icarus Verilog
#   make BUG=3      the same tests against bug 3 of rtl/sync_fifo.sv
#   make SEED=7 N=5000
SIM ?= icarus
TOPLEVEL_LANG = verilog
VERILOG_SOURCES = $(abspath ../rtl/sync_fifo.sv)
COCOTB_TOPLEVEL = sync_fifo
COCOTB_TEST_MODULES = test_fifo
SIM_BUILD = ../build/cocotb$(if $(BUG),_bug$(BUG))
ifneq ($(BUG),)
  COMPILE_ARGS += -DBUG_$(BUG)
endif
COCOTB_RESULTS_FILE = $(SIM_BUILD)/results.xml
export SEED N COCOTB_RESULTS_FILE

include $(shell cocotb-config --makefiles)/Makefile.sim
