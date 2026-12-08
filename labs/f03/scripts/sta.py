#!/usr/bin/env python3
"""F03 lab: a small static timing analyser.

    sta.py routed.sdf routed.json constraints.sdc [-paths N] [-to PATTERN]

nextpnr places and routes the design and writes every delay to an SDF file; but it takes only one kind of
constraint, the clock frequency. This program reads the delays and a file of SDC constraints, and reports slack
as Vivado, Quartus or OpenSTA would. It understands these commands:

    create_clock            -name N -period T [get_ports p]          (no port: a virtual clock)
    create_generated_clock  -name N -source [..] -multiply_by M -divide_by D [get_nets n]
    set_input_delay         -clock N [-min|-max] T [get_ports p]     (and set_output_delay)
    set_clock_groups        -asynchronous -group {A} -group {B}
    set_false_path          [-from X] [-to X]                        X is [get_ports p], [get_clocks c]
    set_multicycle_path     N [-setup|-hold] [-from X] [-to X]         or [get_cells r]
    set_max_delay           T -datapath_only [-from X] [-to X]

A register is called by the signal it drives, with the top-level name if the signal goes to the top:
get_cells u_cdc.cap[*] is the registers u_cdc.cap[0] to [7], and get_cells x[*] the registers x[0] to x[7].
There is one set of delays (the slow corner), so treat the hold results as a guide. All times are in ns.
"""
import fnmatch, json, re, sys
from collections import defaultdict

PAD_IN, PAD_OUT = 1.5, 3.0      # pin to D_IN_0, D_OUT_0 to pin: not in the SDF file, so round numbers are assumed


# ---------------------------------------------------------------- the routed design
class Design:
    def __init__(self, sdf, netlist):
        self.out = defaultdict(list)            # pin -> [(pin, delay, kind)]
        self.checks = {}                        # (cell, data pin) -> (setup, hold)
        self.launch = {}                        # cell -> clock-to-output delay
        self.falling = set()                    # cells clocked on the falling edge
        self.ctype = {}
        cell = None
        for line in open(sdf):
            line = line.replace("\\", "").strip()
            num = [int(x) / 1000 for x in re.findall(r"\((-?\d+):", line)]
            if line.startswith("(CELLTYPE"):
                ctype = line.split('"')[1]
            elif line.startswith("(INSTANCE"):
                cell = line[len("(INSTANCE"):].rstrip(")").strip()
                self.ctype[cell] = ctype
            elif line.startswith("(INTERCONNECT"):
                _, a, b = line.split()[:3]
                self.out[a].append((b, num[0], "net"))
            elif line.startswith("(IOPATH"):
                _, a, b = line.split()[:3]
                if a == "CLK":
                    self.launch[cell] = num[0]
                else:
                    self.out[f"{cell}/{a}"].append((f"{cell}/{b}", num[0], "cell"))
            elif line.startswith("(SETUPHOLD"):
                pin = re.match(r"\(SETUPHOLD \(\w+ (\S+)\)", line).group(1)
                self.checks[cell, pin] = (num[0], num[1])
                if "(negedge CLK)" in line: self.falling.add(cell)
        mod = json.load(open(netlist))["modules"]["top"]
        bits = {}                               # netlist bit -> shortest name of the signal
        for name, n in mod["netnames"].items():
            for i, b in enumerate(n["bits"]):
                full = name if len(n["bits"]) == 1 else f"{name}[{i}]"
                rank = ("_SB_" in full, -full.count("."), len(full), full)    # yours before Yosys's; the block that owns it
                if b not in bits or rank < bits[b][0]:
                    bits[b] = (rank, full)
        self.name = {}                          # output pin -> signal
        for c, v in mod["cells"].items():
            for port, conn in v["connections"].items():
                if v.get("port_directions", {}).get(port) == "output" and conn:
                    self.name[f"{c}/{port}"] = bits.get(conn[0], ("", ""))[1]
        self.ports = {c[:-len("$sb_io")]: c for c in mod["cells"] if c.endswith("$sb_io")}

    def reg(self, cell):
        return self.name.get(f"{cell}/O", cell).replace("$SB_IO_OUT", "")


# ---------------------------------------------------------------- the constraints
def words(line):
    """Split a command into words, keeping [...] and {...} together."""
    return re.findall(r"\[[^\[\]]*(?:\[[^\]]*\][^\[\]]*)*\]|\{[^}]*\}|\S+", line)


class Constraints:
    def __init__(self, path, des):
        self.des = des
        self.clocks, self.roots = {}, {}        # name -> period; pin -> (clock, delay so far)
        self.io = {"in": defaultdict(dict), "out": defaultdict(dict)}     # port -> {(clock, "max"): t}
        self.exc, self.groups = [], []
        self.warn = []
        text = open(path).read().replace("\\\n", " ")
        for n, line in enumerate(text.splitlines(), 1):
            line = line.split("#")[0].strip()
            if line:
                cmd, *args = words(line)
                opt, pos = defaultdict(list), []
                flags = {"-min", "-max", "-setup", "-hold", "-asynchronous", "-datapath_only"}
                while args:
                    a = args.pop(0)
                    if a in flags:
                        opt[a].append(True)
                    elif re.match(r"-[a-z]", a):
                        opt[a].append(args.pop(0))
                    else:
                        pos.append(a)
                f = getattr(self, cmd, None)
                if f is None:
                    sys.exit(f"{path}: unknown command {cmd}")
                f(opt, pos)

    def obj(self, text):
        """[get_ports {a b*}] -> ("ports", ["a", "b*"]); complains if a pattern matches nothing."""
        m = re.match(r"\[get_(\w+)\s+(.*)\]$", text)
        if not m:
            sys.exit(f"expected [get_... name], found {text}")
        kind, pats = m.group(1), m.group(2).strip("{} ").split()
        pool = {"ports": self.des.ports, "clocks": self.clocks, "nets": set(self.des.name.values()),
                "cells": {self.des.reg(c) for c in self.des.launch}}[kind]
        for p in pats:
            if not match(p, pool) and not (kind == "ports" and p == "clk12"):   # clk12 goes straight into the PLL
                self.warn.append(f"no {kind} match '{p}': the constraint does nothing")
        return kind, pats

    def create_clock(self, o, pos):
        name = o["-name"][0]
        self.clocks[name] = float(o["-period"][0])
        for p in (self.obj(pos[0])[1] if pos else []):
            if p in self.des.ports:
                self.roots[self.des.ports[p] + "/D_IN_0"] = (name, PAD_IN)

    def create_generated_clock(self, o, pos):
        name, kind_src = o["-name"][0], self.obj(o["-source"][0])[1][0]
        master = o["-master_clock"][0] if o["-master_clock"] else None
        period = self.clocks.get(master or kind_src)
        if period is None:
            sys.exit(f"create_generated_clock {name}: no clock named {master or kind_src}")
        self.clocks[name] = period * int((o["-divide_by"] or [1])[0]) / int((o["-multiply_by"] or [1])[0])
        net = self.obj(pos[0])[1][0]
        for pin, sig in self.des.name.items():
            if sig == net:
                self.roots[pin] = (name, 0.0)   # the PLL's phase is the reference: time 0

    def _io(self, which, o, pos):
        t = float(pos[0])
        kinds = ["min"] if o["-min"] else ["max"] if o["-max"] else ["min", "max"]
        for pat in self.obj(pos[1])[1]:
            for p in match(pat, self.des.ports):
                for k in kinds:
                    self.io[which][p][o["-clock"][0], k] = t

    def set_input_delay(self, o, pos):  self._io("in", o, pos)
    def set_output_delay(self, o, pos): self._io("out", o, pos)

    def set_clock_groups(self, o, pos):
        self.groups.append([g.strip("{}").split() if g[0] != "[" else self.obj(g)[1] for g in o["-group"]])

    def _exc(self, kind, value, o):
        fr, to = ([self.obj(x)] if x else [] for x in ((o["-from"] or [None])[0], (o["-to"] or [None])[0]))
        self.exc.append((kind, value, fr, to))

    def set_false_path(self, o, pos):      self._exc("false", None, o)
    def set_max_delay(self, o, pos):       self._exc("max", float(pos[0]), o)
    def set_multicycle_path(self, o, pos):
        self._exc("mch" if o["-hold"] else "mcs", int(pos[0]), o)

    def unrelated(self, a, b):
        for g in self.groups:
            ga = [i for i, x in enumerate(g) if a in x]
            gb = [i for i, x in enumerate(g) if b in x]
            if ga and gb and ga != gb:
                return True
        return False

    def exceptions(self, start, end):
        """Those that apply to a path; start and end are (kind, name, clock)."""
        def hit(spec, point):
            for kind, pats in spec:
                if kind == "clocks" and point[2] in pats: return True
                if kind == point[0] and any(match(p, [point[1]]) for p in pats): return True
            return not spec
        return {k: v for k, v, fr, to in self.exc if hit(fr, start) and hit(to, end)}


def match(pattern, names):
    p = pattern.replace("[", "\0").replace("]", "[]]").replace("\0", "[[]")
    return [n for n in names if fnmatch.fnmatchcase(n, p)]


# ---------------------------------------------------------------- the analysis
def edges(pl, pc, shift):
    """Launch and capture periods -> the tightest setup and hold relations.
    shift is how much later in its period the launch edge is than the capture edge (a half period, if one is falling)."""
    if abs(pl - pc) < 1e-9:
        return (pc, 0.0) if abs(shift) < 1e-9 else (-shift % pc, -shift % pc - pc)
    setup, hold = 1e9, -1e9
    for i in range(1, 300):
        t = i * pl + shift
        k = int(t / pc + 1e-6) + 1              # the first capture edge after this launch edge
        setup = min(setup, k * pc - t)
        hold = max(hold, (k - 1) * pc - t)
    return setup, hold


def analyse(des, con):
    arrive = {}                                 # cell -> (clock, time its clock edge arrives)
    def spread(pin, clk, t):
        for q, d, _ in des.out[pin]:
            c, p = q.rsplit("/", 1)
            if p == "CLK": arrive[c] = (clk, t + d)
            elif p in ("USER_SIGNAL_TO_GLOBAL_BUFFER", "GLOBAL_BUFFER_OUTPUT"): spread(q, clk, t + d)
    for pin, (clk, t) in con.roots.items():
        spread(pin, clk, t)

    starts = []                                 # (kind, name, clock), pin, time at pin: max, min
    for c, tco in des.launch.items():
        if c in arrive:
            clk, t = arrive[c]
            starts.append((("cells", des.reg(c), clk), c + "/O", t + tco, t + tco, [("clock", clk, t), ("clk-to-Q", des.reg(c), tco)]))
    for p, d in con.io["in"].items():
        clk = next(iter(d))[0]
        mx, mn = d.get((clk, "max")), d.get((clk, "min"))
        starts.append((("ports", p, clk), des.ports[p] + "/D_IN_0", (mx or 0) + PAD_IN, (mn if mn is not None else mx) + PAD_IN,
                       [("input delay", p, mx or 0), ("pad", p, PAD_IN)]))
    for p in con.des.ports:                     # inputs that only have an exception
        pin = des.ports[p] + "/D_IN_0"
        if p not in con.io["in"] and des.out.get(pin) and pin not in con.roots:
            starts.append((("ports", p, None), pin, PAD_IN, PAD_IN, [("pad", p, PAD_IN)]))

    def fall(pin, period):
        return period / 2 if pin.rsplit("/", 1)[0] in des.falling else 0.0

    order = topo(des)
    paths, seen = [], {"ends": set(), "unc_in": set(), "unc_out": set(), "false": 0, "noclk": [des.reg(c) for c in des.launch if c not in arrive]}
    for start, pin, tmax, tmin, head in starts:
        mx, mn, back = {pin: tmax}, {pin: tmin}, {}
        for a in order[order.index(pin):] if pin in order else [pin]:
            if a in mx:
                for b, d, kind in des.out[a]:
                    if mx[a] + d > mx.get(b, -1e9): mx[b] = mx[a] + d; back[b] = (a, d, kind)
                    mn[b] = min(mn.get(b, 1e9), mn[a] + d)
        for e in mx:
            c, p = e.rsplit("/", 1)
            if (c, p) in des.checks and c in arrive:
                clk, ct = arrive[c]
                end = ("cells", des.reg(c), clk)
                su, ho = des.checks[c, p]
                setup_t, hold_t, what = su, ho, "setup"
            elif p.startswith("D_OUT") and c.endswith("$sb_io"):
                port = c[:-len("$sb_io")]
                d = con.io["out"].get(port)
                clk = next(iter(d))[0] if d else None
                end, ct, what = ("ports", port, clk), 0.0, "output delay"
                setup_t = (d or {}).get((clk, "max"), 0) + PAD_OUT
                hold_t = -(d or {}).get((clk, "min"), 0) - PAD_OUT
            else:
                continue
            ex = con.exceptions(start, end)
            if "false" in ex or (start[2] and clk and con.unrelated(start[2], clk)):
                seen["false"] += 1              # clock groups and false paths beat every other exception
                continue
            if "max" in ex:
                base = head[0][2] if head[0][0] == "clock" else 0
                paths.append(dict(start=start, end=end, kind="max_delay", req=ex["max"], arr=mx[e] - base, su=setup_t, ct=0.0,
                                  slack=ex["max"] - (mx[e] - base) - setup_t, hold=None, pin=e, back=back, head=head[1:] if base else head, what=what))
                continue
            if clk is None:  seen["unc_out"].add(end[1]); continue
            if start[2] is None: seen["unc_in"].add(start[1]); continue
            pc = con.clocks[clk]
            s, h = edges(con.clocks[start[2]], pc, fall(pin, con.clocks[start[2]]) - fall(e, pc))
            n = ex.get("mcs", 1)
            s += (n - 1) * pc
            h += (n - 1 - ex.get("mch", 0)) * pc
            seen["ends"].add((c, p))
            paths.append(dict(start=start, end=end, kind="clock", req=s, arr=mx[e], su=setup_t, ct=ct, slack=s + ct - setup_t - mx[e],
                              hold=mn[e] - (h + ct + hold_t), pin=e, back=back, head=head, what=what, mc=n))
    return paths, seen


def topo(des):
    deg, pins = defaultdict(int), set()
    for a in list(des.out):
        pins.add(a)
        for b, _, _ in des.out[a]:
            deg[b] += 1; pins.add(b)
    todo, order = sorted(p for p in pins if not deg[p]), []
    while todo:
        a = todo.pop()
        order.append(a)
        for b, _, _ in des.out.get(a, []):
            deg[b] -= 1
            if not deg[b]: todo.append(b)
    return order


# ---------------------------------------------------------------- the reports
def worst_per_end(paths, key):
    best = {}
    for p in paths:
        if p[key] is not None:
            k = (p["end"][:2], p["kind"])
            if k not in best or p[key] < best[k][key]: best[k] = p
    return sorted(best.values(), key=lambda p: p[key])


def show(des, p):
    mc = f", multicycle {p['mc']}" if p.get("mc", 1) > 1 else ""
    print(f"\n  from  {'port ' * (p['start'][0] == 'ports')}{p['start'][1]}  ({p['start'][2]})\n  to    {'port ' * (p['end'][0] == 'ports')}{p['end'][1]}  ({p['end'][2]}{mc})")
    chain, pin = [], p["pin"]
    while pin in p["back"]:
        a, d, kind = p["back"][pin]
        chain.append((kind, pin, d)); pin = a
    t = cell = net = 0.0
    for kind, name, d in p["head"]:
        t += d
        if kind in ("clk-to-Q", "pad"): cell += d
        print(f"    {d:7.2f} {t:7.2f}   {kind:12s} {name}")
    luts = 0
    carry = 0.0
    for kind, pin, d in reversed(chain):
        if pin.endswith(("COUT", "CIN")):                   # add up a whole carry chain
            carry += d; t += d; cell += d
            continue
        if carry:
            print(f"    {carry:7.2f} {t:7.2f}   carry chain")
            carry = 0.0
        t += d
        if kind == "net": net += d
        else: cell += d; luts += 1
        c, q = pin.rsplit("/", 1)
        sig = des.name.get(pin, "")
        what = "net" if kind == "net" else "global buffer" if "GLOBAL" in q else "LUT"
        print(f"    {d:7.2f} {t:7.2f}   {what:12s}" + (f" {sig[:40]}" if kind != "net" and len(sig) < 24 else ""))
    cell += p["su"]
    print(f"    arrival {t:.2f}   required {p['req']:.2f}" + (f" + clock {p['ct']:.2f}" if p["ct"] else "") + f" - {p['what']} {p['su']:.2f} = {p['req'] + p['ct'] - p['su']:.2f}")
    print(f"    slack {p['slack']:.2f}  {'MET' if p['slack'] >= 0 else 'VIOLATED'}    ({luts} logic levels; logic {cell:.1f} ns, routing {net:.1f} ns)")


def main(argv):
    if len(argv) < 3: sys.exit(__doc__)
    npaths = int(argv[argv.index("-paths") + 1]) if "-paths" in argv else 1
    only = argv[argv.index("-to") + 1] if "-to" in argv else None
    des = Design(argv[0], argv[1])
    con = Constraints(argv[2], des)
    paths, seen = analyse(des, con)
    for w in con.warn: print("WARNING:", w)
    if only: paths = [p for p in paths if match(only, [p["end"][1]])]

    print("clocks: " + ", ".join(f"{n} {t:.3f} ns ({1000 / t:.1f} MHz)" for n, t in con.clocks.items()))
    print(f"\n{'from clock':>10s}  {'to clock':10s} {'requirement':>11s} {'WNS':>8s} {'TNS':>9s} {'failing':>8s} / {'endpoints':9s} {'WHS':>6s}")
    groups = defaultdict(list)
    for p in paths:
        groups[p["start"][2] or "-", p["end"][2] or "-", p["kind"]].append(p)
    for (a, b, k), ps in sorted(groups.items()):
        w = worst_per_end(ps, "slack")
        h = worst_per_end(ps, "hold")
        bad = [p["slack"] for p in w if p["slack"] < 0]
        req = {round(p["req"], 2) for p in ps}
        print(f"{a:>10s}  {b:10s} {'max ' if k == 'max_delay' else ''}{min(req):7.2f}{'+' if len(req) > 1 else ' '}{'' if k == 'max_delay' else '   '} {w[0]['slack']:8.2f} {sum(bad):9.2f} {len(bad):8d} / {len(w):<9d} "
              + (f"{h[0]['hold']:6.2f}" if h else "     -"))
    todo = [f"{len(seen['unc_in'])} inputs without an input delay: {' '.join(sorted(seen['unc_in']))}" if seen["unc_in"] else "",
            f"{len(seen['unc_out'])} outputs without an output delay: {' '.join(sorted(seen['unc_out']))}" if seen["unc_out"] else "",
            f"{len(seen['noclk'])} registers without a clock: {' '.join(sorted(seen['noclk']))}" if seen["noclk"] else ""]
    for t in filter(None, todo): print("UNCONSTRAINED:", t)

    w = worst_per_end(paths, "slack")
    for p in w[:npaths]: show(des, p)
    hold_bad = [p for p in worst_per_end(paths, "hold") if p["hold"] < 0]
    for p in hold_bad[:npaths]: print(f"\n  HOLD slack {p['hold']:.2f}  VIOLATED: {p['start'][1]} -> {p['end'][1]}")
    bad = [p for p in w if p["slack"] < 0]
    print(f"\n{'TIMING NOT MET' if bad or hold_bad else 'TIMING MET'}: WNS {w[0]['slack']:.2f} ns, TNS {sum(p['slack'] for p in bad):.2f} ns, {len(bad)} failing endpoints; hold: {len(hold_bad)} failing")
    return 1 if bad or hold_bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
