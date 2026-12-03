# D11 lab: constrained-random ALU test with classes, mailboxes, covergroups and assertions.
# Simulator: Verilator 5 (needs z3 for randomize() with constraints: apt install z3).
#
#   make                  the three tests (rand, corner, closure) on the clean DUT: all must PASS
#   make sim              one test                     (TEST=rand|corner|closure N=500 SEED=1)
#   make bugs             every test against each of the four bugs: who catches what
#   make codecov          line/branch/toggle coverage of the DUT plus cover properties
#   make seeds            the closure test over SEEDS: transactions needed for 100 % coverage
#   make wave             one test with a VCD (build/tb_top.vcd), opened in GTKWave
#   make lint             Verilator lint of the RTL
#
# Every target takes BUG=1..4 to compile the DUT with that bug.
TEST  ?= rand
N     ?= 500
SEED  ?= 1
BUG   ?=
SEEDS ?= 1 2 3 4 5 6 7 8 9 10
PY    ?= python3

SRC := rtl/alu8.v rtl/alu_pipe.sv tb/alu_if.sv tb/alu_pkg.sv tb/alu_sva.sv tb/tb_top.sv
DEF := $(if $(BUG),+define+BUG_$(BUG))
TAG := vl$(if $(BUG),_bug$(BUG))
VFLAGS := --binary --timing --assert -Wno-fatal -Wno-lint -Wno-style --top-module tb_top
RUN = (cd build && ./$(1)/Vtb_top +TEST=$(TEST) +N=$(N) +verilator+seed+$(SEED) $(2)) | grep -v '^- '

.PHONY: all sim bugs codecov seeds wave lint clean
all:
	@for t in rand corner closure; do $(MAKE) --no-print-directory sim TEST=$$t || exit 1; done

# one executable per bug setting, rebuilt only when a source changes
build/$(TAG)/Vtb_top: $(SRC)
	@mkdir -p build
	@echo "== verilator $(DEF) (first build takes a minute)"
	@verilator $(VFLAGS) --coverage-user $(DEF) -Mdir build/$(TAG) $(SRC) > build/$(TAG).log 2>&1 || { tail -20 build/$(TAG).log; exit 1; }

sim: build/$(TAG)/Vtb_top
	@echo "== tb_top TEST=$(TEST) N=$(N) SEED=$(SEED)$(if $(BUG), BUG_$(BUG))"
	@$(call RUN,$(TAG)) | tee build/sim.out; grep -q '^PASS' build/sim.out

bugs:
	@$(PY) scripts/bug_matrix.py

# code coverage needs its own build: --coverage-line/-toggle add counters to every block
build/vl_cov$(if $(BUG),_bug$(BUG))/Vtb_top: $(SRC)
	@mkdir -p build
	@verilator $(VFLAGS) --coverage-line --coverage-toggle --coverage-user $(DEF) -Mdir build/vl_cov$(if $(BUG),_bug$(BUG)) $(SRC) > build/vl_cov.log 2>&1 || { tail -20 build/vl_cov.log; exit 1; }

codecov: build/vl_cov$(if $(BUG),_bug$(BUG))/Vtb_top
	@rm -f build/coverage.dat
	@$(call RUN,vl_cov$(if $(BUG),_bug$(BUG))) | grep -E '^(test|  total|PASS|FAIL)'
	@$(PY) scripts/cov_report.py build/coverage.dat
	@verilator_coverage --annotate build/annotated build/coverage.dat > /dev/null 2>&1 && echo "annotated sources: build/annotated/ (lines marked %000000 were never hit)"

seeds: build/$(TAG)/Vtb_top
	@for s in $(SEEDS); do \
	  r=$$(cd build && ./$(TAG)/Vtb_top +TEST=closure +N=5000 +verilator+seed+$$s | grep -E '^(test|  total)' | tr '\n' ' '); \
	  echo "seed $$s: $$r" | sed -E 's/test closure: ([0-9]+) transactions generated.*total +([0-9.]+)/\1 transactions to reach \2 %/'; \
	done

wave:
	@mkdir -p build
	@verilator $(VFLAGS) --trace $(DEF) -Mdir build/vl_trace $(SRC) > build/vl_trace.log 2>&1 || { tail -20 build/vl_trace.log; exit 1; }
	@cd build && ./vl_trace/Vtb_top +TEST=$(TEST) +N=50 +verilator+seed+$(SEED) +VCD | grep -E '^(PASS|FAIL)'
	gtkwave build/tb_top.vcd &

lint:
	verilator --lint-only -Wall -Wno-UNUSEDSIGNAL rtl/alu8.v rtl/alu_pipe.sv --top-module alu_pipe

clean:
	rm -rf build
