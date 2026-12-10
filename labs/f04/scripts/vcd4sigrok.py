#!/usr/bin/env python3
"""F04 lab: make an Icarus Verilog VCD file readable by sigrok 0.5 (sigrok-cli, PulseView).

    python3 scripts/vcd4sigrok.py build/tb_top.vcd build/pins.vcd

sigrok's VCD reader stops without a word at two things Icarus writes: an empty "$dumpall $end"
section (after the parameter comment), and buses or integers. This keeps the one-bit signals
and drops the rest. A small example of the kind of tool every debug lab ends up with.
"""
import re
import sys


def clean(src, dst):
    text = open(src).read()
    head, sep, body = text.partition("$enddefinitions $end")
    if not sep:
        sys.exit(f"{src}: not a VCD file")
    keep = set()
    lines = []
    for m in re.finditer(r"\$var\s+(\w+)\s+(\d+)\s+(\S+)\s+(.*?)\s*\$end", head):
        if m.group(2) == "1" and m.group(1) in ("wire", "reg"):
            keep.add(m.group(3))
    out = [re.search(r"\$timescale.*?\$end", head, re.S).group(0).replace("\n", " ").replace("\t", "")]
    for m in re.finditer(r"\$(scope|upscope|var)\b.*?\$end", head, re.S):
        s = m.group(0)
        if s.startswith("$var") and s.split()[3] not in keep:
            continue
        out.append(" ".join(s.split()))
    out.append("$enddefinitions $end")
    for line in body.splitlines():
        line = line.strip()
        if not line or line.startswith(("$comment", "$dumpall", "$dumpvars", "$end")):
            continue
        if line[0] == "#":
            lines.append(line)
        elif line[0] in "01xzXZ" and line[1:] in keep:
            lines.append(("0" if line[0] in "xzXZ" else line[0]) + line[1:])   # unknown counts as 0
    with open(dst, "w") as f:
        f.write("\n".join(out + lines) + "\n")
    return len(keep)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    n = clean(sys.argv[1], sys.argv[2])
    print(f"wrote {sys.argv[2]}: {n} one-bit signals")
