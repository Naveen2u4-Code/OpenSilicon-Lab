#!/usr/bin/env python3
"""F04 lab: write the bring-up test report from the files in build/.

    python3 scripts/report.py build > build/bringup_report.md

A test report says, for each check: what was expected, what was measured, and with what;
and it says just as clearly what was NOT tested. Every number below is read from a log, so
the report can be made again after each change, and kept in Git next to the design.
"""
import os
import re
import sys

B = sys.argv[1] if len(sys.argv) > 1 else "build"
rows, issues = [], []


def read(name):
    p = os.path.join(B, name)
    return open(p, errors="replace").read() if os.path.exists(p) else None


def row(area, check, expected, measured, result):
    rows.append((area, check, expected, measured, result))


def fmax(log, clock):
    m = re.findall(r"Max frequency for clock '%s[^']*': ([\d.]+) MHz" % clock, log or "")
    return float(m[-1]) if m else None


# ---------------------------------------------------------------- build
for name, clocks in (("blink", [("clk", 12)]), ("top", [("clk", 12), ("tck", 10)])):
    log = read(f"{name}_pnr.log")
    size = os.path.getsize(os.path.join(B, f"{name}.bin")) if os.path.exists(os.path.join(B, f"{name}.bin")) else None
    row("build", f"{name}.bin is made", "a bitstream", f"{size} bytes" if size else "missing", "PASS" if size else "NOT RUN")
    for clk, need in clocks:
        f = fmax(log, clk)
        row("build", f"{name}: Fmax of {clk}", f">= {need} MHz", f"{f:.1f} MHz" if f else "-",
            "NOT RUN" if f is None else "PASS" if f >= need else "FAIL")
    if log:
        m = re.search(r"ICESTORM_LC:\s+(\d+)/\s*(\d+)", log)
        r = re.search(r"ICESTORM_RAM:\s+(\d+)/\s*(\d+)", log)
        if m:
            row("build", f"{name}: resources", "fits", f"{m.group(1)}/{m.group(2)} LCs, {r.group(1) if r else 0} RAM", "PASS")

# ---------------------------------------------------------------- simulation
for deb in (1, 0):
    log = read(f"sim_{deb}.log")
    if log is None:
        continue
    m = re.search(r"count 3 presses, the design counted (\d+)", log)
    counted = int(m.group(1)) if m else None
    ok = "PASS:" in log
    row("simulation", f"testbench, DEBOUNCE={deb}", "PASS, 3 presses = 3",
        f"{'PASS' if ok else 'FAIL'}, counted {counted}", "PASS" if ok else "FAIL")
    if not ok and counted is not None:
        issues.append(f"DEBOUNCE={deb}: three presses were counted as {counted}. The pin bounces, and every "
                      "bounce is a falling edge. The logic analyzer capture shows several edges of btn_n within "
                      "a few microseconds. Repair: synchronise and debounce (DEBOUNCE=1).")

# ---------------------------------------------------------------- the logic analyzer, as a protocol analyzer sees it
jt = read("decode_jtag.txt")
if jt is not None:
    ids = re.findall(r"DR TDO: [01]{32} \((0x[0-9a-f]+)\)", jt)
    row("JTAG (sigrok)", "IDCODE on TDO", "0x1f04cf03", ids[0] if ids else "-", "PASS" if ids and ids[0] == "0x1f04cf03" else "FAIL")
    by = re.search(r"DR TDI: [01]+ \(0xa5\), 8 bits\nDR TDO: [01]+ \((0x[0-9a-f]+)\)", jt)
    row("JTAG (sigrok)", "BYPASS delays by one bit", "0xa5 in, 0x4a out", by.group(1) + " out" if by else "-",
        "PASS" if by and by.group(1) == "0x4a" else "FAIL")
ua = read("decode_uart.txt")
if ua is not None:
    first = ua.splitlines()[0] if ua.strip() else "-"
    row("UART (sigrok)", "first line on tx", '"F04 ready"', f'"{first}"', "PASS" if first == "F04 ready" else "FAIL")

# ---------------------------------------------------------------- OpenOCD on the simulated board
oc, bd = read("openocd.log"), read("board.log")
if oc is not None:
    m = re.search(r"tap/device found: (0x[0-9a-f]+)", oc)
    row("OpenOCD", "finds the TAP", "0x1f04cf03", m.group(1) if m else "-", "PASS" if m and m.group(1) == "0x1f04cf03" else "FAIL")
    m = re.search(r"ila: state (\d) after (\d+) polls", oc)
    row("OpenOCD", "logic analyzer triggers", "state 4 (done)", f"state {m.group(1)}, {m.group(2)} polls" if m else "-",
        "PASS" if m and m.group(1) == "4" else "FAIL")
    cap = read("ila_openocd.txt")
    if cap:
        s = [int(x, 16) for x in re.findall(r"^SAMPLE \d+ ([0-9a-f]+)", cap, re.M)]
        edges = sum(1 for a, b in zip(s, s[1:]) if (a ^ b) & 0x80)
        row("OpenOCD", "capture of the press", "256 samples", f"{len(s)} samples, btn_n changes {edges} times",
            "PASS" if len(s) == 256 else "FAIL")
if bd is not None:
    lines = re.findall(r'uart  "presses ([0-9A-F]{2})"', bd)
    last = int(lines[-1], 16) if lines else 0
    row("OpenOCD", "simulated board: 3 presses", "presses 03", f"presses {last:02X}", "PASS" if last == 3 else "FAIL")
    if last != 3 and not any("three presses were counted" in i for i in issues):
        issues.append(f"Simulated board: three presses were reported as {last}.")

# ---------------------------------------------------------------- the bench
for check, how in (("green LED blinks", "1 Hz, by eye against a watch over 60 s"),
                   ("tp frequency", "1.000 kHz on an oscilloscope (= 12.000 MHz clock)"),
                   ("UART on the second USB serial port", '"F04 ready" at 115200 8N1'),
                   ("3.3 V and 1.2 V rails", "within 5 %, measured with a multimeter")):
    row("bench", check, how, "-", "NOT RUN")

# ---------------------------------------------------------------- write it
n = {k: sum(1 for r in rows if r[4] == k) for k in ("PASS", "FAIL", "NOT RUN")}
print("# F04 bring-up test report\n")
print("Design: `top` (rtl/top.sv), iCE40 UP5K on an iCEBreaker. Built and checked with the commands of the Makefile; "
      "the numbers come from the files in build/.\n")
print(f"**{n['PASS']} passed, {n['FAIL']} failed, {n['NOT RUN']} not run.**\n")
print("| Area | Check | Expected | Measured | Result |\n|---|---|---|---|---|")
for r in rows:
    print("| " + " | ".join(r) + " |")
print("\n## Issues\n")
print("\n".join(f"{i + 1}. {t}" for i, t in enumerate(issues)) if issues else "None found.")
print("\n## Not tested\n")
print("No board was connected: the bench rows above are the checks to make first when one is. "
      "The OpenOCD rows ran against a Verilator model of the board, not against hardware.")
