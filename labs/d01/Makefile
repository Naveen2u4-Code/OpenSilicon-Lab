# D01 lab: run with `make` (simulate), `make waves` (GTKWave), `make lint`, `make clean`.
RTL = rtl/adders.v rtl/mux_dec_cmp.v
TB  = tb/tb_d01.v

sim: d01.vvp
	vvp d01.vvp

d01.vvp: $(RTL) $(TB)
	iverilog -g2012 -Wall -o $@ $(TB) $(RTL)

waves: sim
	gtkwave d01.vcd &

# UNOPTFLAT is a Verilator performance note about the ripple-carry vector, not a bug.
lint:
	verilator --lint-only -Wall -Wno-DECLFILENAME -Wno-MULTITOP -Wno-UNOPTFLAT --timing $(RTL)

clean:
	rm -f d01.vvp d01.vcd

.PHONY: sim waves lint clean
