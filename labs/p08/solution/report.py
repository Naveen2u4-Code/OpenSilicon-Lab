# P08 lab, part 3: reference solution.
from brackets import first_error
from jobs import JOBS, LICENCES
from scheduler import makespan, schedule

with open("fifo_ctrl.v") as f:
    err = first_error(f.read())
if err is None:
    print("fifo_ctrl.v: brackets OK")
else:
    line, col, message = err
    print(f"fifo_ctrl.v line {line} col {col}: {message}")

plan = schedule(JOBS, LICENCES)
print(f"{len(JOBS)} jobs on {LICENCES} licences:")
for name, lic, start, end in plan:
    print(f"  {name:12} licence {lic}  {start:3} to {end:3} min")
print(f"all done at {makespan(plan)} min")
