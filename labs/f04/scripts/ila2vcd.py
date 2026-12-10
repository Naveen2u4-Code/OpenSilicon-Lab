#!/usr/bin/env python3
"""F04 lab: turn a logic-analyzer capture into a VCD file for GTKWave or PulseView.

    python3 scripts/ila2vcd.py build/ila_capture.txt build/ila.vcd

The capture has lines "SAMPLE i hh" (written by the testbench or by OpenOCD's ila_read) and a
header that gives the trigger index and the clocks per sample. Each probe becomes a one-bit
signal: sigrok's VCD reader (PulseView, sigrok-cli 0.5) stops at the first bus in a file.
A "trigger" signal is high on the trigger sample, so you can find it in the viewer.
"""
import re
import sys

NAMES = ["presses0", "presses1", "presses2", "presses3", "press", "btn_use", "btn_s", "btn_n"]
CLK_NS = 1e3 / 12.0                     # 12 MHz


def read_capture(path):
    pre, every, samples = 0, 1, []
    for line in open(path):
        m = re.search(r"trigger at (\d+); one sample every (\d+) clocks", line)
        if m:
            pre, every = int(m.group(1)), int(m.group(2))
        m = re.match(r"SAMPLE (\d+) ([0-9a-fA-F]+)", line)
        if m:
            if int(m.group(1)) != len(samples):
                sys.exit(f"{path}: sample {m.group(1)} is out of order")
            samples.append(int(m.group(2), 16))
    if not samples:
        sys.exit(f"{path}: no samples")
    return pre, every, samples


def write_vcd(path, pre, every, samples):
    ids = {n: chr(33 + i) for i, n in enumerate(NAMES)}
    ids["trigger"] = chr(33 + len(NAMES))
    with open(path, "w") as f:
        f.write("$comment F04 logic analyzer capture, %d samples, one every %d clocks of 12 MHz $end\n"
                % (len(samples), every))
        f.write("$timescale 1ns $end\n$scope module ila $end\n")
        for n in reversed(NAMES):
            f.write(f"$var wire 1 {ids[n]} {n} $end\n")
        f.write(f"$var wire 1 {ids['trigger']} trigger $end\n")
        f.write("$upscope $end\n$enddefinitions $end\n")
        last = None
        for i, s in enumerate(samples):
            t = round(i * every * CLK_NS)
            out = []
            for b, n in enumerate(NAMES):
                v = (s >> b) & 1
                if last is None or v != (last >> b) & 1:
                    out.append(f"{v}{ids[n]}")
            if i in (0, pre, pre + 1):
                out.append(f"{int(i == pre)}{ids['trigger']}")
            if out:
                f.write(f"#{t}\n" + "\n".join(out) + "\n")
            last = s
        f.write(f"#{round(len(samples) * every * CLK_NS)}\n")


def summary(pre, every, samples):
    """What a person would look for first: how many times each signal changed."""
    us = every * CLK_NS / 1000
    print(f"{len(samples)} samples, {us:.2f} us apart ({len(samples) * us:.0f} us in all); trigger at sample {pre}")
    for b in range(7, 3, -1):
        bits = [(s >> b) & 1 for s in samples]
        edges = sum(1 for a, c in zip(bits, bits[1:]) if a != c)
        print(f"  {NAMES[b]:8s} {edges:3d} changes")
    counts = sorted({s & 15 for s in samples})
    print(f"  presses  takes the values {', '.join(str(c) for c in counts)}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    pre, every, samples = read_capture(sys.argv[1])
    write_vcd(sys.argv[2], pre, every, samples)
    summary(pre, every, samples)
    print(f"wrote {sys.argv[2]}")
