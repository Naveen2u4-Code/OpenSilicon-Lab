#!/usr/bin/env python3
"""D07 lab: compare the core's trace with QEMU's, instruction by instruction.

  compare.py build/prog.trace build/prog.qemu.log build/prog.dis

core trace: one line per retired instruction, "pc rd value" or "pc - -".
QEMU log  : qemu-riscv32 -one-insn-per-tb -d cpu: the full register file BEFORE each
            instruction ("pc" line followed by x0..x31).
The script rebuilds the core's register file from its writes (starting from QEMU's
initial state, so the stack pointer the kernel set up matches) and checks, after every
instruction, that the pc and all 32 registers equal QEMU's. It stops at the first
difference and prints the instruction (from the objdump listing) and the registers.
"""
import re, sys

ABI = ["zero", "ra", "sp", "gp", "tp", "t0", "t1", "t2", "s0", "s1", "a0", "a1", "a2", "a3", "a4", "a5",
       "a6", "a7", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10", "s11", "t3", "t4", "t5", "t6"]

def qemu_states(path):
    txt = open(path).read()
    out = []
    for blk in re.split(r"^ pc\s+", txt, flags=re.M)[1:]:
        pc = int(blk.split()[0], 16)
        regs = [0] * 32
        for n, v in re.findall(r"x(\d+)/\w+\s+([0-9a-f]{8})", blk):
            regs[int(n)] = int(v, 16)
        out.append((pc, regs))
    return out

def listing(path):
    d = {}
    for line in open(path):
        m = re.match(r"\s*([0-9a-f]+):\s+[0-9a-f]{8}\s+(.*)", line)
        if m: d[int(m.group(1), 16)] = m.group(2).split("#")[0].strip()
    return d

def main(trace, qlog, dis):
    core = [l.split() for l in open(trace) if l.strip()]
    q = qemu_states(qlog)
    asm = listing(dis)
    regs = list(q[0][1])
    n = min(len(core), len(q) - 1)
    for i in range(n):
        pc = int(core[i][0], 16)
        if pc != q[i][0]:
            print(f"DIFF at instruction {i}: core pc {pc:08x}, QEMU pc {q[i][0]:08x}")
            return 1
        if core[i][1] != "-":
            regs[int(core[i][1])] = int(core[i][2], 16)
        want = q[i + 1][1]
        bad = [r for r in range(1, 32) if regs[r] != want[r]]
        if bad:
            print(f"DIFF after instruction {i}: pc {pc:08x}  {asm.get(pc, '?')}")
            for r in bad:
                print(f"  x{r}/{ABI[r]}: core {regs[r]:08x}  QEMU {want[r]:08x}")
            return 1
    print(f"MATCH: {n} instructions, pc and all 32 registers identical after each one"
          f" (+ the final exit ECALL)")
    if len(core) != len(q):
        print(f"  (instruction counts differ: core {len(core)}, QEMU {len(q)})")
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:4]))
