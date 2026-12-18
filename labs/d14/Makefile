# Keep formal targets independent of the Python environment.
.PHONY: all prove cover challenge sim
all: prove cover sim
prove cover challenge:
	sby -f fifo.sby $@
sim:
	$(MAKE) -C tb
