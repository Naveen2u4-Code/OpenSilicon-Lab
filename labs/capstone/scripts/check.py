#!/usr/bin/env python3
"""Capstone: run every part of the starter kit and check it against docs/spec.md.

  1. comparator (ngspice): decides 1 LSB, both polarities, well inside half a clock period;
     the decision time grows by the same step per decade of input (one regeneration tau)
  2. system model: an ideal chip reaches ~8 bits; Monte Carlo at 1 % unit mismatch meets spec
  3. mixed-signal simulation (Icarus): ideal front end exact; ENOB agrees with the model;
     comparator noise costs what the model predicts; a slow host raises overflow
  4. lint (Verilator -Wall) and synthesis (Yosys, no latches)

usage (from the project folder): python3 scripts/check.py      or simply: make check
"""
import re, subprocess, sys

ok = fail = 0


def run(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True).stdout


def results(text):
    return {m.group(1): float(m.group(2)) for m in re.finditer(r"RESULT (\S+) (\S+)", text)}


def check(name, cond, detail):
    global ok, fail
    ok += bool(cond); fail += (not cond)
    print(f"{'PASS' if cond else 'FAIL'}  {name:46} {detail}")


def tb(args=""):
    out = run(f"vvp -n build/tb_adc.vvp {args}")
    r = results(run("python3 scripts/enob.py build/codes.txt"))
    return out, r


def main():
    run("mkdir -p build")
    # 1. comparator
    s = results(run("ngspice -b spice/comparator.spice 2>/dev/null"))
    t1, t2, t3 = s.get("tdec_1lsb", 1), s.get("tdec_0p1lsb", 1), s.get("tdec_0p01lsb", 1)
    check("comparator decides +1 LSB (outp high)", s.get("vout_1lsb", 0) > 1.7, f"outp - outn = {s.get('vout_1lsb', 0):.2f} V")
    check("comparator decides -1 LSB (outp low)", s.get("vout_minus1lsb", 0) < -1.7, f"outp - outn = {s.get('vout_minus1lsb', 0):.2f} V")
    check("decision at 1/100 LSB within 50 ns", t3 < 50e-9, f"{t3 * 1e12:.0f} ps (1 LSB: {t1 * 1e12:.0f} ps)")
    tau1, tau2 = (t2 - t1) / 2.3026, (t3 - t2) / 2.3026
    check("same step per decade (one regeneration tau)", abs(tau1 - tau2) < 0.2 * tau1, f"tau = {tau1 * 1e12:.1f} ps and {tau2 * 1e12:.1f} ps")

    # 2. system model
    m0 = results(run("python3 model/sar_model.py"))
    check("model: ideal chip", m0.get("enob", 0) > 7.9 and m0.get("meets_spec") == 1, f"ENOB {m0.get('enob', 0):.3f}")
    mc = results(run("python3 model/sar_model.py --sigma 1 --mc 200"))
    check("model: 200 chips at 1 % unit mismatch meet spec", mc.get("yield_pct", 0) >= 99, f"yield {mc.get('yield_pct', 0):.1f} %, worst ENOB {mc.get('enob_min', 0):.2f}")
    mn = results(run("python3 model/sar_model.py --noise 0.5"))

    # 3. mixed-signal simulation
    c = run("iverilog -g2012 -o build/tb_adc.vvp rtl/sync_fifo.sv rtl/sar_ctrl.sv rtl/adc_top.sv tb/tb_adc.sv 2>&1")
    check("RTL and testbench compile", "error" not in c.lower(), c.strip()[:60])
    out, r = tb()
    check("ideal front end: every code exact", "PASS tb_adc" in out and "0 of" in out, re.search(r"codes different.*", out).group(0) if "codes different" in out else "")
    check("ideal ENOB matches the model", abs(r.get("enob", 0) - m0.get("enob", 0)) < 0.05, f"simulation {r.get('enob', 0):.3f}, model {m0.get('enob', 0):.3f}")
    out, rn = tb("+NOISE=0.5")
    check("0.5 LSB noise costs what the model predicts", abs(rn.get("enob", 0) - mn.get("enob", 0)) < 0.15, f"simulation {rn.get('enob', 0):.3f}, model {mn.get('enob', 0):.3f}")
    out, _ = tb("+HOSTGAP=13")
    check("slow host: overflow raised, kept codes in order", "PASS tb_adc (host too slow" in out, re.search(r"\d+ codes lost", out).group(0) if "codes lost" in out else "")

    # 4. lint and synthesis
    lint = subprocess.run("verilator --lint-only -Wall --top-module adc_top rtl/sync_fifo.sv rtl/sar_ctrl.sv rtl/adc_top.sv",
                          shell=True, capture_output=True, text=True)
    check("Verilator -Wall lint clean", lint.returncode == 0 and "%Warning" not in lint.stderr, "0 warnings" if lint.returncode == 0 else lint.stderr[:60])
    sy = subprocess.run("yosys -q -p 'read_verilog -sv rtl/sync_fifo.sv rtl/sar_ctrl.sv rtl/adc_top.sv; synth -top adc_top -flatten; "
                        "select -assert-none t:$dlatch* t:$_DLATCH*; tee -q -o build/synth_stat.txt stat'", shell=True, capture_output=True, text=True)
    cells = re.search(r"Number of cells:\s+(\d+)", open("build/synth_stat.txt").read()) if sy.returncode == 0 else None
    check("Yosys synthesis, no latches", sy.returncode == 0, f"{cells.group(1)} cells" if cells else sy.stderr[:60])

    print(f"\n{ok} passed, {fail} failed")
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
