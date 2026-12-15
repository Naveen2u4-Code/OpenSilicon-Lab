# D13 | Run from this folder with the Python virtual environment active.
BUS ?= axi
SEED ?= 7
WAITS ?= 2
BUG ?= 0
export BUS SEED WAITS BUG
.PHONY: all regress
all:
	@test "$(BUS)" = axi -o "$(BUS)" = apb
	@test "$(WAITS)" -ge 0 -a "$(WAITS)" -le 15
	@test "$(BUG)" = 0 -o "$(BUG):$(BUS)" = 1:axi
	$(MAKE) --no-print-directory -C tb sim

regress:
	python3 regress.py
