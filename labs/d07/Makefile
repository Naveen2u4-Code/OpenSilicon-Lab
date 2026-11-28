# D07 lab: a single-cycle RV32I core, checked instruction by instruction against QEMU.
#
#   make              build all programs, run each on the core and on QEMU, compare traces
#   make run P=sort   one program: core output, QEMU output, trace comparison
#   make break        rebuild the core with an SRA bug and watch the comparison catch it
#   make synth        Yosys: size of the core (generic gates)
#   make dis P=hello  disassembly of a program
#   make clean
# Tools: riscv64-unknown-elf-gcc (Ubuntu: gcc-riscv64-unknown-elf), qemu-riscv32
# (qemu-user), Icarus Verilog, Yosys, Python 3.
SHELL    := /bin/bash
RVPREFIX ?= riscv64-unknown-elf-
QEMU     ?= qemu-riscv32
IVERILOG ?= iverilog -g2012
YOSYS    ?= yosys
PYTHON   ?= python3
PROGS    := isa_test hello sort primes
P        ?= hello

CFLAGS  := -march=rv32i -mabi=ilp32 -O2 -ffreestanding -nostdlib -static -T sw/link.ld
RTL     := rtl/rv32i_core.sv rtl/mem.sv

all: $(addprefix check-,$(PROGS))
	@echo "== all programs match QEMU"

build:
	mkdir -p build

# ---------------------------------------------------------------- software
build/isa_test.elf: sw/isa_test.S sw/link.ld | build
	$(RVPREFIX)gcc $(CFLAGS) -o $@ sw/isa_test.S
build/%.elf: sw/%.c sw/crt0.S sw/link.ld | build
	$(RVPREFIX)gcc $(CFLAGS) -o $@ sw/crt0.S $< -lgcc
build/%.bin: build/%.elf
	$(RVPREFIX)objcopy -O binary $< $@
build/%.hex: build/%.bin
	$(PYTHON) scripts/bin2hex.py $< $@
build/%.dis: build/%.elf
	$(RVPREFIX)objdump -d -M no-aliases,numeric $< > $@

# ---------------------------------------------------------------- core
CORE ?= build/core.vvp
build/core.vvp: $(RTL) tb/tb_core.sv | build
	$(IVERILOG) -o $@ $(RTL) tb/tb_core.sv
build/core_bug.vvp: $(RTL) tb/tb_core.sv | build
	$(IVERILOG) -DBUG_SRA -o $@ $(RTL) tb/tb_core.sv

# run one program on both, then compare
check-%: build/%.hex build/%.dis build/%.elf $(CORE)
	@echo "== $*"
	@vvp -n $(CORE) +HEX=build/$*.hex +TRACE=build/$*.trace | grep -v VCD | sed 's/^/  core: /'
	@$(QEMU) -one-insn-per-tb -d cpu,nochain -D build/$*.qemu.log build/$*.elf | sed 's/^/  qemu: /'; 	  echo "  qemu: exit code $${PIPESTATUS[0]}"
	@$(PYTHON) scripts/compare.py build/$*.trace build/$*.qemu.log build/$*.dis | sed 's/^/  /'

run: check-$(P)

# the same core with SRA shifting in zeros: the self-check and the trace comparison
# must both catch it
break:
	@$(MAKE) -s CORE=build/core_bug.vvp check-isa_test || true

dis: build/$(P).dis
	@cat $<

synth:
	@$(YOSYS) -q -p "read_verilog -sv rtl/rv32i_core.sv; synth -top rv32i_core; tee -o build/synth.txt stat" >/dev/null; \
	  grep -E "Number of cells|DFF|_MUX_|_AND_|_OR_|_XOR_|_NOT_" build/synth.txt

clean:
	rm -rf build

.PHONY: all run break dis synth clean
.SECONDARY:
