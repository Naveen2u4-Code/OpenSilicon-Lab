# D12 lab: cocotb runner, called by the lab Makefile. (TEST= SEED= N= BUG= TOPOLOGY=)
SIM ?= icarus
TOPLEVEL_LANG = verilog
VERILOG_SOURCES = $(abspath ../rtl/uart.sv ../rtl/uart_dut.sv)
COCOTB_TOPLEVEL = uart_dut
COCOTB_TEST_MODULES = test_uart
SIM_BUILD = ../build/ic$(BUG)
COCOTB_RESULTS_FILE = $(SIM_BUILD)/results.xml
COCOTB_REDUCED_LOG_FMT = 1
ifneq ($(BUG),)
  COMPILE_ARGS += -DBUG_$(BUG)
endif
ifneq ($(TEST),)
  COCOTB_TEST_FILTER = $(TEST)$$
  export COCOTB_TEST_FILTER
endif
export SEED N TOPOLOGY WAVES COCOTB_RESULTS_FILE COCOTB_REDUCED_LOG_FMT

include $(shell cocotb-config --makefiles)/Makefile.sim
