#!/usr/bin/env python3
"""D02 lab: inverter-delay regression.

For every combination of process corner x supply voltage x fan-out this script
  1. writes a SPICE netlist from a template,
  2. runs `ngspice -b` on it (several runs in parallel),
  3. parses the .meas results out of the log,
  4. checks them against a spec,
and writes build/results.csv plus a summary table.

The exit status is 0 only when every run passes, so `make regress` (or a CI job)
fails loudly when something breaks.

Examples
  python3 regress/run_regress.py                         # SKY130, 3 corners x 3 VDD x 3 fan-outs
  python3 regress/run_regress.py --corners tt --vdd 1.8  # one point
  python3 regress/run_regress.py --pdk generic           # level-1 models, no PDK needed
  python3 regress/run_regress.py --dry-run               # write netlists only
  python3 regress/run_regress.py --selftest              # test the log parser
"""
import argparse
import csv
import itertools
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE.parent / "build"

# ---------------------------------------------------------------- netlists
SKY130 = """\
* {name}: FO{fo} inverter delay, SKY130 {corner}, VDD={vdd} V, {temp} C
.lib {lib} {corner}
.temp {temp}
.subckt inv in out vdd vss
XMP out in vdd vdd sky130_fd_pr__pfet_01v8 W={wp} L=0.15
XMN out in vss vss sky130_fd_pr__nfet_01v8 W={wn} L=0.15
.ends
"""

GENERIC = """\
* {name}: FO{fo} inverter delay, generic level-1 models ({corner}), VDD={vdd} V
.temp {temp}
.model nch nmos level=1 vto={vtn} kp={kpn} lambda=0.12 tox=4n cgso=0.25n cgdo=0.25n
.model pch pmos level=1 vto=-{vtp} kp={kpp} lambda=0.15 tox=4n cgso=0.25n cgdo=0.25n
.subckt inv in out vdd vss
MP out in vdd vdd pch W={wp}u L=0.15u
MN out in vss vss nch W={wn}u L=0.15u
.ends
"""

BENCH = """\
Vdd vdd 0 {vdd}
Vin in 0 PULSE(0 {vdd} 100p 30p 30p {half}p {period}p)
Xshape in a vdd 0 inv
Xdut a y vdd 0 inv
{loads}
.tran 1p {tstop}p
.meas tran tplh TRIG v(a) VAL={v50} FALL=1 TARG v(y) VAL={v50} RISE=1
.meas tran tphl TRIG v(a) VAL={v50} RISE=1 TARG v(y) VAL={v50} FALL=1
.meas tran trise TRIG v(y) VAL={v10} RISE=1 TARG v(y) VAL={v90} RISE=1
.meas tran tfall TRIG v(y) VAL={v90} FALL=1 TARG v(y) VAL={v10} FALL=1
.meas tran iavg AVG i(Vdd) FROM=0 TO={period}p
.end
"""

# generic-model corners: (NMOS Vt, NMOS kp, PMOS |Vt|, PMOS kp)
GENERIC_CORNERS = {
    "tt": (0.45, "260u", 0.45, "85u"),
    "ff": (0.40, "300u", 0.40, "98u"),
    "ss": (0.50, "220u", 0.50, "72u"),
    "fs": (0.40, "300u", 0.50, "72u"),
    "sf": (0.50, "220u", 0.40, "98u"),
}

WANTED = ("tplh", "tphl", "trise", "tfall", "iavg")


def netlist(pdk, lib, corner, vdd, fo, temp, wn, wp):
    name = f"{corner}_{vdd:.2f}V_fo{fo}"
    period = 2000
    fields = dict(name=name, corner=corner, vdd=vdd, fo=fo, temp=temp, wn=wn, wp=wp, lib=lib)
    if pdk == "sky130":
        head = SKY130.format(**fields)
    else:
        vtn, kpn, vtp, kpp = GENERIC_CORNERS[corner]
        head = GENERIC.format(vtn=vtn, kpn=kpn, vtp=vtp, kpp=kpp, **fields)
    loads = "\n".join(f"Xl{i} y l{i} vdd 0 inv" for i in range(1, fo + 1)) or "* no load gates (FO0)"
    bench = BENCH.format(vdd=vdd, half=period // 2, period=period, tstop=period + 200, loads=loads,
                         v50=round(vdd * 0.5, 4), v10=round(vdd * 0.1, 4), v90=round(vdd * 0.9, 4))
    return name, head + bench


# ---------------------------------------------------------------- log parsing
MEAS_RE = re.compile(r"^\s*([A-Za-z_]\w*)\s*=\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)", re.M)
FAILED_RE = re.compile(r"^\s*([A-Za-z_]\w*)\s*=\s*failed", re.M | re.I)
ERROR_RE = re.compile(r"^\s*(?:Error|ERROR)\b.*$", re.M)


def parse_log(text):
    """Return ({name: float}, [failed measure names], [error lines])."""
    meas = {}
    for name, value in MEAS_RE.findall(text):
        if name.lower() in WANTED:
            meas[name.lower()] = float(value)
    failed = sorted({n.lower() for n in FAILED_RE.findall(text)})
    errors = [e.strip() for e in ERROR_RE.findall(text)]
    return meas, failed, errors


def evaluate(run, meas, failed, errors, max_tp_ps):
    row = dict(run)
    missing = [w for w in WANTED if w not in meas]
    for k in ("tphl", "tplh", "trise", "tfall"):
        row[k + "_ps"] = round(meas[k] * 1e12, 2) if k in meas else ""
    if "tphl" in meas and "tplh" in meas:
        row["tp_ps"] = round((meas["tphl"] + meas["tplh"]) / 2 * 1e12, 2)
    else:
        row["tp_ps"] = ""
    row["power_uw"] = round(-meas["iavg"] * run["vdd"] * 1e6, 3) if "iavg" in meas else ""
    reasons = []
    if missing:
        reasons.append("missing " + ",".join(missing))
    if failed:
        reasons.append("failed " + ",".join(failed))
    if errors:
        reasons.append(errors[0][:60])
    if row["tp_ps"] != "" and row["tp_ps"] > max_tp_ps:
        reasons.append(f"tp {row['tp_ps']} ps > spec {max_tp_ps} ps")
    row["status"] = "FAIL" if reasons else "PASS"
    row["reason"] = "; ".join(reasons)
    return row


# ---------------------------------------------------------------- running
def run_one(ngspice, rundir, name, text, timeout):
    rundir.mkdir(parents=True, exist_ok=True)
    cir, log = rundir / f"{name}.spice", rundir / f"{name}.log"
    cir.write_text(text)
    t0 = time.time()
    try:
        proc = subprocess.run([ngspice, "-b", "-o", str(log), str(cir)], cwd=rundir,
                              capture_output=True, text=True, timeout=timeout)
        out = (log.read_text(errors="replace") if log.exists() else "") + proc.stdout + proc.stderr
    except subprocess.TimeoutExpired:
        out = f"Error: timeout after {timeout} s"
    return out, time.time() - t0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pdk", choices=["sky130", "generic"], default="sky130")
    ap.add_argument("--corners", nargs="+", default=["tt", "ff", "ss"], choices=list(GENERIC_CORNERS))
    ap.add_argument("--vdd", nargs="+", type=float, default=[1.62, 1.80, 1.98])
    ap.add_argument("--fanout", nargs="+", type=int, default=[1, 4, 8])
    ap.add_argument("--temp", type=float, default=27)
    ap.add_argument("--wn", type=float, default=1.0, help="NMOS width in um")
    ap.add_argument("--wp", type=float, default=2.0, help="PMOS width in um")
    ap.add_argument("--max-tp", type=float, default=150.0, help="spec: max average delay in ps")
    ap.add_argument("--jobs", type=int, default=os.cpu_count() or 2)
    ap.add_argument("--timeout", type=int, default=120)
    ap.add_argument("--ngspice", default=shutil.which("ngspice") or "ngspice")
    ap.add_argument("--dry-run", action="store_true", help="write netlists, do not simulate")
    ap.add_argument("--selftest", action="store_true", help="check the log parser and exit")
    a = ap.parse_args(argv)

    if a.selftest:
        return selftest()

    lib = Path(os.environ.get("PDK_ROOT", "/foss/pdks")) / "sky130A/libs.tech/ngspice/sky130.lib.spice"
    if a.pdk == "sky130" and not a.dry_run and not lib.exists():
        sys.exit(f"SKY130 model library not found: {lib}\nSet PDK_ROOT, run inside IIC-OSIC-TOOLS, or use --pdk generic.")
    if not a.dry_run and not shutil.which(a.ngspice):
        sys.exit(f"ngspice not found ('{a.ngspice}'). Install it or pass --ngspice /path/to/ngspice.")

    rundir = BUILD / "runs"
    runs = []
    for corner, vdd, fo in itertools.product(a.corners, a.vdd, a.fanout):
        name, text = netlist(a.pdk, lib, corner, vdd, fo, a.temp, a.wn, a.wp)
        runs.append((dict(name=name, corner=corner, vdd=vdd, fanout=fo), text))

    if a.dry_run:
        rundir.mkdir(parents=True, exist_ok=True)
        for run, text in runs:
            (rundir / f"{run['name']}.spice").write_text(text)
        print(f"wrote {len(runs)} netlists to {rundir}")
        return 0

    print(f"Running {len(runs)} simulations with {a.jobs} parallel jobs ...")
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        futures = [pool.submit(run_one, a.ngspice, rundir, r["name"], text, a.timeout) for r, text in runs]
        results = []
        for (run, _), fut in zip(runs, futures):
            out, secs = fut.result()
            meas, failed, errors = parse_log(out)
            row = evaluate(run, meas, failed, errors, a.max_tp)
            row["seconds"] = round(secs, 2)
            results.append(row)

    cols = ["name", "corner", "vdd", "fanout", "tphl_ps", "tplh_ps", "tp_ps", "trise_ps", "tfall_ps",
            "power_uw", "status", "reason", "seconds"]
    BUILD.mkdir(exist_ok=True)
    with open(BUILD / "results.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(results)

    print_table(results, ["name", "tphl_ps", "tplh_ps", "tp_ps", "power_uw", "status"])
    npass = sum(r["status"] == "PASS" for r in results)
    print(f"\n{npass}/{len(results)} passed in {time.time() - t0:.1f} s  ->  {BUILD / 'results.csv'}")
    for r in results:
        if r["status"] != "PASS":
            print(f"  FAIL {r['name']}: {r['reason']}  (log: build/runs/{r['name']}.log)")
    return 0 if npass == len(results) else 1


def print_table(rows, cols):
    widths = [max(len(c), *(len(str(r[c])) for r in rows)) for c in cols]
    print("  ".join(c.ljust(w) for c, w in zip(cols, widths)))
    print("  ".join("-" * w for w in widths))
    for r in rows:
        print("  ".join(str(r[c]).ljust(w) for c, w in zip(cols, widths)))


def selftest():
    sample = """\
Circuit: * tt_1.80V_fo4: FO4 inverter delay
Doing analysis at TEMP = 27.000000 and TNOM = 27.000000
tplh                =  4.655000e-11 targ=  1.815500e-10 trig=  1.350000e-10
tphl                =  3.912000e-11 targ=  1.227100e-09 trig=  1.188000e-09
trise               =  5.100000e-11 targ=  2.0e-10 trig=  1.5e-10
tfall               =  4.200000e-11 targ=  1.3e-09 trig=  1.2e-09
iavg                = -2.104000e-05 from=  0.000000e+00 to=  2.000000e-09
"""
    meas, failed, errors = parse_log(sample)
    assert set(meas) == set(WANTED), meas
    assert abs(meas["tphl"] - 3.912e-11) < 1e-20 and not failed and not errors
    row = evaluate(dict(name="t", corner="tt", vdd=1.8, fanout=4), meas, failed, errors, 150)
    assert row["status"] == "PASS" and abs(row["tp_ps"] - 42.84) < 0.011 and abs(row["power_uw"] - 37.872) < 1e-6, row

    bad = sample.replace("tplh                =  4.655000e-11", "tplh                = failed") + \
        "Error: measure  tplh  tran  : failed\n"
    meas, failed, errors = parse_log(bad)
    row = evaluate(dict(name="t", corner="tt", vdd=1.8, fanout=4), meas, failed, errors, 150)
    assert row["status"] == "FAIL" and failed == ["tplh"] and errors, row

    slow = evaluate(dict(name="t", corner="ss", vdd=1.62, fanout=8), {"tphl": 2e-10, "tplh": 2e-10, "trise": 1e-10,
                    "tfall": 1e-10, "iavg": -1e-5}, [], [], 150)
    assert slow["status"] == "FAIL" and "spec" in slow["reason"], slow

    for pdk in ("sky130", "generic"):
        name, text = netlist(pdk, "/foss/pdks/sky130A/libs.tech/ngspice/sky130.lib.spice", "ss", 1.62, 4, 27, 1.0, 2.0)
        assert name == "ss_1.62V_fo4" and text.count("Xl") == 4 and "VAL=0.81" in text and ".end\n" in text, text
    print("selftest: parser, spec check and netlist generation OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
