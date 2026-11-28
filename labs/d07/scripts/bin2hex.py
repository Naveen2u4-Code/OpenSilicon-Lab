#!/usr/bin/env python3
"""D07 lab: raw binary (objcopy -O binary, loaded at 0x10000) -> one 32-bit hex word
per line, little-endian, for $readmemh in rtl/mem.sv."""
import sys
data = open(sys.argv[1], "rb").read()
data += b"\0" * (-len(data) % 4)
WORDS = 16384                       # rtl/mem.sv holds 64 KiB: pad so $readmemh fills it
assert len(data) <= 4 * WORDS, "program larger than 64 KiB"
data += bytes(4 * WORDS - len(data))
with open(sys.argv[2], "w") as f:
    for i in range(0, len(data), 4):
        f.write("%08x\n" % int.from_bytes(data[i:i + 4], "little"))
