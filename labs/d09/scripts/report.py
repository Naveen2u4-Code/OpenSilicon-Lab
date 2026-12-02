#!/usr/bin/env python3
"""D09 lab (from F01): print utilisation and timing from a nextpnr --report JSON file.

    report.py build/report.json [build/pnr.log]     full report
    report.py --fmax build/report.json              one line: achieved vs target Fmax
"""
import json, re, sys

NAMES = {  # nextpnr bel type -> what it is
    "ICESTORM_LC":   "logic cells (LUT4 + flip-flop + carry)",
    "ICESTORM_RAM":  "block RAM (SB_RAM40_4K, 4 kbit)",
    "SB_IO":         "I/O pins",
    "SB_GB":         "global clock/reset buffers",
    "ICESTORM_DSP":  "DSP (SB_MAC16)",
    "ICESTORM_PLL":  "PLL",
    "ICESTORM_SPRAM": "single-port RAM (256 kbit)",
}

def fmax_line(rep):
    out = []
    for clk, v in rep.get("fmax", {}).items():
        ok = "PASS" if v["achieved"] >= v["constraint"] else "FAIL"
        out.append(f"{clk}: {v['achieved']:.1f} MHz achieved, {v['constraint']:.1f} MHz target  {ok}")
    return "; ".join(out) or "no clock found"

def main(argv):
    if argv[:1] == ["--fmax"]:
        print(fmax_line(json.load(open(argv[1]))))
        return 0
    rep = json.load(open(argv[0]))
    print("== utilisation (used / available)")
    for bel in NAMES:                  # in the order of the table above
        u = rep["utilization"].get(bel)
        if u:
            pct = 100.0 * u["used"] / u["available"] if u["available"] else 0
            print(f"  {u['used']:5d} / {u['available']:5d}  {pct:5.1f} %  {NAMES[bel]}")
    print("== timing")
    print("  " + fmax_line(rep))
    if len(argv) > 1:   # the critical path summary that nextpnr wrote to its log
        log = open(argv[1]).read()
        m = re.findall(r"Critical path report for clock '([^']+)'.*?\n((?:Info: .*\n)+?)Info: \d+\.\d+ ns logic, \d+\.\d+ ns routing", log, re.S)
        tot = re.findall(r"Info: (\d+\.\d+) ns logic, (\d+\.\d+) ns routing", log)
        if tot:
            lg, rt = map(float, tot[0])
            print(f"  critical path: {lg:.2f} ns in logic + {rt:.2f} ns in routing = {lg + rt:.2f} ns")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
