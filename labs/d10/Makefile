# D10 lab: verifying the FIFO three ways.
#
#   make                  vectors, then tb_basic and the three tb_layered tests (all must PASS)
#   make vectors          write vectors/directed.vec and vectors/random.vec from the Python model
#   make basic            tb_basic: tasks, self-checking, vectors from a file   (VEC=vectors/random.vec)
#   make layered          tb_layered: generator/driver/monitor/scoreboard       (TEST= SEED= N= ARGS=)
#   make regress          tb_layered, random and biased, over SEEDS="1 2 ... 10"
#   make bugs             every test against each of the four bugs: which ones find which bug
#   make mutate           mutation testing: ~40 one-change copies of the DUT; do the tests notice?  (MIN_SCORE=95)
#   make ci               what the CI workflow runs on every push: lint, tests, regression, mutation score
#   make cocotb           the layered testbench in Python (needs cocotb: pip install cocotb)
#   make lint             Verilator lint of the DUT
#   make wave T=tb_layered   open a waveform in GTKWave
#
# Options for every simulation target:
#   SIM=icarus|verilator  (default icarus)   BUG=1..4  (compile the DUT with that bug)
#   e.g.  make layered TEST=directed BUG=3    make basic VEC=vectors/random.vec BUG=3
SIM   ?= icarus
BUG   ?=
TEST  ?= random
SEED  ?= 1
N     ?= 2000
VEC   ?= vectors/directed.vec
ARGS  ?=
SEEDS ?= 1 2 3 4 5 6 7 8 9 10
MIN_SCORE ?=
T     ?= tb_layered
PY    ?= python3

DEF := $(if $(BUG),-DBUG_$(BUG))
TAG := $(SIM)$(if $(BUG),_bug$(BUG))
B   := build/$(TAG)
RTL := rtl/sync_fifo.sv

# $(call sim,<testbench>,<plusargs>): compile and run one testbench, print its output
ifeq ($(SIM),verilator)
define sim
mkdir -p $(B) && verilator --binary --timing -Wno-fatal -Wno-lint -Wno-style $(DEF) -Mdir $(B)/vl_$(1) \
  --top-module $(1) $(RTL) tb/$(1).sv >$(B)/$(1).build.log 2>&1 || { tail $(B)/$(1).build.log; exit 1; }; \
$(B)/vl_$(1)/V$(1) $(2) | grep -v '^- '
endef
else
define sim
mkdir -p $(B) && iverilog -g2012 $(DEF) -o $(B)/$(1).vvp $(RTL) tb/$(1).sv && vvp -n $(B)/$(1).vvp $(2) | grep -v '^VCD info'
endef
endif

.PHONY: all vectors basic layered regress bugs mutate ci cocotb lint wave clean
all: vectors
	@$(MAKE) --no-print-directory basic
	@$(MAKE) --no-print-directory basic VEC=vectors/random.vec
	@for t in directed random biased; do $(MAKE) --no-print-directory layered TEST=$$t || exit 1; done

vectors:
	@$(PY) scripts/gen_vectors.py -o vectors/directed.vec
	@$(PY) scripts/gen_vectors.py --random 500 --seed 1 -o vectors/random.vec

basic:
	@echo "== tb_basic ($(SIM)$(if $(BUG), BUG_$(BUG))) $(VEC)"
	@$(call sim,tb_basic,+VEC=$(VEC) $(ARGS)) | tee $(B)/basic.out; grep -q '^PASS' $(B)/basic.out

layered:
	@echo "== tb_layered ($(SIM)$(if $(BUG), BUG_$(BUG))) TEST=$(TEST)"
	@$(call sim,tb_layered,+TEST=$(TEST) +SEED=$(SEED) +N=$(N) $(ARGS)) | tee $(B)/layered.out; grep -q '^PASS' $(B)/layered.out

regress:
	@mkdir -p $(B); pass=0; fail=0; \
	for t in random biased; do for s in $(SEEDS); do \
	  $(MAKE) --no-print-directory -s layered TEST=$$t SEED=$$s > $(B)/regress_$${t}_$$s.log 2>&1 \
	    && { pass=$$((pass+1)); r=PASS; } || { fail=$$((fail+1)); r=FAIL; }; \
	  printf '%-7s seed %-3s %s  %s\n' $$t $$s $$r "$$(grep -m1 -o 'first mismatch at cycle [0-9]*' $(B)/regress_$${t}_$$s.log)"; \
	done; done; echo "regression: $$pass passed, $$fail failed (logs in $(B)/regress_*.log)"; [ $$fail -eq 0 ]

bugs:
	@$(PY) scripts/bug_matrix.py --sim $(SIM)

mutate:
	@$(PY) scripts/mutate.py --json build/mutants.json $(if $(MIN_SCORE),--min-score $(MIN_SCORE))

# the same steps as .github/workflows/verify.yml, so a failure in CI can be reproduced locally
ci:
	@$(MAKE) --no-print-directory lint
	@$(MAKE) --no-print-directory all
	@$(MAKE) --no-print-directory regress
	@$(MAKE) --no-print-directory mutate MIN_SCORE=95
	@echo "CI: all steps passed"

cocotb:
	@$(MAKE) --no-print-directory -C tests $(if $(BUG),BUG=$(BUG)) SEED=$(SEED) N=$(N)

lint:
	verilator --lint-only -Wall $(RTL)

wave:
	@$(MAKE) --no-print-directory $(if $(filter tb_basic,$(T)),basic,layered ARGS=+VCD) SIM=icarus N=200 >/dev/null; gtkwave build/$(T).vcd &

clean:
	rm -rf build tests/__pycache__ tests/results.xml
