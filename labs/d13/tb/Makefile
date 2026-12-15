SIM = icarus
TOPLEVEL_LANG = verilog
COCOTB_TEST_MODULES = test_regs
COCOTB_TOPLEVEL = $(if $(filter axi,$(BUS)),axil_regs,apb_regs)
VERILOG_SOURCES = $(abspath ../rtl/$(COCOTB_TOPLEVEL).sv)
SIM_BUILD = ../build/$(BUS)-w$(WAITS)-b$(BUG)
COCOTB_RESULTS_FILE = $(SIM_BUILD)/results.xml
export COCOTB_RESULTS_FILE
ifeq ($(BUS),apb)
  COMPILE_ARGS += -Papb_regs.WAITS=$(WAITS)
else ifeq ($(BUG),1)
  COMPILE_ARGS += -DBUG_W_ORDER
endif
include $(shell cocotb-config --makefiles)/Makefile.sim
