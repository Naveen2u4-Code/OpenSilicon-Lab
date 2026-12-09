"""demo: a summary of timing.rpt, and an instance of the module in mac.v. Finished: nothing to change."""
from pathlib import Path

from timing import bus_names, drive_strengths, failing, read_paths
from vports import read_module

HERE = Path(__file__).resolve().parent
HERE = HERE if (HERE / "mac.v").exists() else HERE.parent       # the solution folder has no data of its own

with open(HERE / "timing.rpt") as f:
    paths = list(read_paths(f))
print(f"{len(paths)} paths, {len(failing(paths))} failing; endpoints: {', '.join(bus_names(paths))}")
for p in failing(paths):
    slow = max(p.stages, key=lambda s: s.delay)
    print(f"  {p.slack:7.3f} ns  {p.start:<11} to {p.end:<12} {len(p.stages)} pins, slowest {slow.pin} with {slow.delay} ns")
print("  drive strengths on the worst one:", dict(sorted(drive_strengths(failing(paths)[0]).items())))

name, params, ports = read_module((HERE / "mac.v").read_text())
print()
for p in ports:
    if p.direction == "input":
        print(f"reg  {f'[{p.bits - 1}:0]' if p.bits > 1 else '':<7} {p.name};")
    else:
        print(f"wire {f'[{p.bits - 1}:0]' if p.bits > 1 else '':<7} {p.name};")
print(f"\n{name} #({', '.join(f'.{k}({v})' for k, v in params.items())}) dut (")
print(",\n".join(f"    .{p.name}({p.name})" for p in ports))
print(");")
