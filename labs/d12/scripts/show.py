#!/usr/bin/env python3
"""D12 lab: print the interesting lines of a simulation log and fail if a test failed.

usage: show.py build/ic/sim.log          (pyuvm: PASS/FAIL line from each test)
       show.py --sv build/vl.out         (SystemVerilog UVM: the report summary)
The complete log stays in the file.
"""
import re
import sys

sv = "--sv" in sys.argv
path = sys.argv[-1]
text = open(path, errors="replace").read()
keep = (r"^UVM_ERROR|UVM_FATAL|^UVM_INFO.*(\[SB\]|\[MON\]|RNTST)" if sv else
        r"\[uvm_test_top|^PASS|^FAIL|^ *(uvm_test_top|env|host|line_rx|line_tx|sb|cov|mon|seqr|drv) ")
for line in text.splitlines():
    if re.search(keep, line):
        line = re.sub(r"^ {50,56}", "  ", line)          # cocotb indents continuation lines
        # shorten "76075.00ns INFO ..path.py(61) [uvm_test_top.env.sb]: text"
        print(re.sub(r"^ *([\d.]+ns) (\w+) .*?\[(uvm_test_top[\w.]*)\]:", r"\1 \2 [\3]", line) if not sv else line)
if sv:
    m = re.search(r"^UVM_ERROR :\s+(\d+)\s+UVM_FATAL :\s+(\d+)", text, re.M)
    ok = bool(m) and m.group(1) == m.group(2) == "0"
    print("PASS" if ok else "FAIL", f"(full log: {path})")
else:
    res = re.findall(r"^(PASS|FAIL) ", text, re.M)
    ok = bool(res) and "FAIL" not in res
    if not res:
        print(text[-3000:])
    print(f"{res.count('PASS')} passed, {res.count('FAIL')} failed   (full log: {path})")
sys.exit(not ok)
