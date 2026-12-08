# F03 lab: constraints and timing closure on an iCE40 UP5K (iCEBreaker board).
#
#   make sim                       simulate all versions of the design (each must print PASS)
#   make sta MODE=0 SDC=1_clocks   synthesise, place, route, and time one version
#   make compare                   all versions: cells, nextpnr's Fmax, and slack
#   make sweep MODE=2              ten seeds of the placer
#   make floorplan MODE=2          the same ten, with the arithmetic kept in one region of the chip
#   make bit MODE=2 NEG=1          the bitstream
#   make clean
#
# MODE: version of rtl/energy.sv, 0 to 4.  NEG=1: capture the ADC's data on the falling edge.
# SDC: a file in constraints/, without .sdc.  SYNTH: extra options for synth_ice40.
MODE     ?= 0
NEG      ?= 0
SDC      ?= 3_cdc
SEED     ?= 1
PATHS    ?= 1
SYNTH    ?=
YOSYS    ?= yosys
NEXTPNR  ?= nextpnr-ice40
ICEPACK  ?= icepack
IVERILOG ?= iverilog -g2012
PYTHON   ?= python3
PNR      := $(NEXTPNR) --up5k --package sg48 --top top --pcf constraints/icebreaker.pcf --freq 48 --timing-allow-fail -q
RTL      := rtl/cdc_sample.sv rtl/energy.sv rtl/top.sv
B        := build/m$(MODE)n$(NEG)$(subst -,,$(subst $() ,,$(SYNTH)))

all: sim sta

sim:
	@mkdir -p build
	@for m in 0 1 2 3 4; do for n in 0 1; do \
	  $(IVERILOG) -DSIM -Ptb_top.MODE=$$m -Ptb_top.NEG=$$n -o build/tb.vvp $(RTL) tb/tb_top.sv && \
	  (cd build && vvp -n tb.vvp > sim.log); grep -E '^(PASS|FAIL)' build/sim.log | sed "s/$$/, NEG $$n/"; grep -q '^PASS' build/sim.log || exit 1; done; done

$(B).json: $(RTL)
	@mkdir -p build
	@$(YOSYS) -q -l $(B).log -p "read_verilog -sv $(RTL); chparam -set MODE $(MODE) -set NEG $(NEG) top; synth_ice40 -top top $(SYNTH) -json $@; stat" > /dev/null

$(B)_$(SEED).sdf: $(B).json constraints/icebreaker.pcf
	@$(PNR) --json $< --seed $(SEED) --sdf $@ --write $(B)_$(SEED).json --asc $(B)_$(SEED).asc --report $(B)_$(SEED).rpt -l $(B)_$(SEED).log 2> /dev/null

sta: $(B)_$(SEED).sdf
	@grep "Max frequency.*clk48" $(B)_$(SEED).log | tail -n 1 | sed 's/^[A-Za-z]*: /nextpnr: /; s/  */ /g'
	@$(PYTHON) scripts/sta.py $< $(B)_$(SEED).json constraints/$(SDC).sdc -paths $(PATHS) || true

compare:
	@$(PYTHON) scripts/compare.py "$(MAKE)"

sweep: $(B).json
	@$(PYTHON) scripts/sweep.py "$(PNR)" $(B).json

floorplan: $(B).json
	@$(PYTHON) scripts/sweep.py "$(PNR) --pre-place scripts/floorplan.py" $(B).json

bit: $(B)_$(SEED).sdf
	@$(ICEPACK) $(B)_$(SEED).asc build/top.bin && ls -l build/top.bin | awk '{print "bitstream: " $$5 " bytes"}'

clean:
	rm -rf build

.PHONY: all sim sta compare sweep floorplan bit clean
