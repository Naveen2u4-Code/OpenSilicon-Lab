SIM = icarus
TOPLEVEL_LANG = verilog
VERILOG_SOURCES = $(abspath rtl/sync_fifo.sv)
COCOTB_TOPLEVEL = sync_fifo
COCOTB_TEST_MODULES = test_fifo
SEED ?= 7
N ?= 100
BUG ?= 0
SOLUTION ?= 0
ifeq ($(filter 0 1 2 3 4,$(BUG)),)
  $(error BUG must be 0, 1, 2, 3 or 4)
endif
ifneq ($(BUG),0)
  COMPILE_ARGS += -DBUG_$(BUG)
endif
SIM_BUILD = build/bug$(BUG)
COCOTB_RESULTS_FILE = $(SIM_BUILD)/results.xml
export SEED N SOLUTION COCOTB_RESULTS_FILE
include $(shell cocotb-config --makefiles)/Makefile.sim
