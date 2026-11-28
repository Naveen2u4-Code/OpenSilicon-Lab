#!/usr/bin/env python3
"""A04 lab: run the netlists in ngspice and compare every result with hand analysis.

  python3 scripts/check.py [--ngspice PATH]
"""
import argparse, math, re, subprocess, sys
from pathlib import Path

LAB = Path(__file__).resolve().parent.parent
NETS = ["inv_vtc.spice", "switch.spice"]
VDD, VT = 1.8, 0.5
KN = KP = 400e-6                                 # the symmetric inverter
KSW = 2e-3                                       # switch transistors: k = 2 mA/V^2 each


def hand(sim):
    exp = {}
    # inverter, lambda = 0
    exp["vm_sym"] = (VDD / 2, 0.002, "VM = VDD/2 (symmetric)")
    r = math.sqrt(0.25)
    exp["vm_skew"] = ((VT + r * (VDD - VT)) / (1 + r), 0.002, "VM = (VTn + r(VDD - |VTp|))/(1 + r), r = sqrt(kp/kn)")
    exp["vil"] = ((3 * VDD + 2 * VT) / 8, 0.002, "VIL = (3 VDD + 2 VT)/8 (symmetric)")
    exp["vih"] = ((5 * VDD - 2 * VT) / 8, 0.002, "VIH = (5 VDD - 2 VT)/8 (symmetric)")
    # gain at VM with lambda = 0.1: -(gmn + gmp)/(gdsn + gdsp)
    lam, vm = 0.1, sim.get("vm_lam", 0.9)
    vovn, vovp = vm - VT, VDD - vm - VT
    gm = KN * vovn * (1 + lam * vm) + KP * vovp * (1 + lam * (VDD - vm))
    gds = lam * KN / 2 * vovn ** 2 + lam * KP / 2 * vovp ** 2
    exp["gain_lam"] = (-gm / gds, 0.005, "-(gmn + gmp)/(gdsn + gdsp) at VM")
    # switches: deep triode, Ron = 1/(k Vov); the 1 uA test current adds a tiny Vds/2Vov error
    for vs in ("0.2", "0.9", "1.1", "1.6"):
        v = float(vs)
        ovn, ovp = VDD - v - VT, v - VT
        rn = 1 / (KSW * ovn) if ovn > 0.05 else None
        rp = 1 / (KSW * ovp) if ovp > 0.05 else None
        if rn: exp["ron_n_" + vs] = (rn, 0.01, "1/(kn (VDD - VS - VTn))")
        if rp: exp["ron_p_" + vs] = (rp, 0.01, "1/(kp (VS - |VTp|))")
        par = [x for x in (rn, rp) if x]
        exp["ron_tg_" + vs] = (1 / sum(1 / x for x in par), 0.01, "Ron,n || Ron,p")
    return exp


def run(ngspice, net):
    out = subprocess.run([ngspice, "-b", str(LAB / "spice" / net)], capture_output=True, text=True, cwd=LAB)
    return {m.group(1): float(m.group(2)) for m in re.finditer(r"^RESULT\s+(\S+)\s+(\S+)\s*$", out.stdout, re.M)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ngspice", default="ngspice")
    a = ap.parse_args()
    sim = {}
    for n in NETS:
        r = run(a.ngspice, n)
        if not r:
            print(f"no RESULT lines from {n}: is ngspice installed?")
            return 2
        sim.update(r)
    exp = hand(sim)
    bad = 0
    print(f"{'check':14s} {'ngspice':>12s} {'hand':>12s} {'error':>8s}  formula")
    for name, (h, tol, text) in exp.items():
        s = sim.get(name)
        if s is None:
            print(f"{name:14s} {'missing':>12s}"); bad += 1; continue
        err = abs(s - h) / abs(h)
        ok = err <= tol
        bad += not ok
        print(f"{name:14s} {s:12.5g} {h:12.5g} {100 * err:7.2f}%  {text}{'' if ok else '   <-- FAIL'}")
    print(f"{len(exp) - bad} of {len(exp)} checks pass")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
