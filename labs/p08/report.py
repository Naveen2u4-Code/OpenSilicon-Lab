# P08 lab, part 3: check a Verilog file's brackets, then plan tonight's licence queue, using your functions.
#
# Print exactly these lines:
#
#     fifo_ctrl.v line 29 col 35: ')' does not match '[' from line 29 col 28      (or "fifo_ctrl.v: brackets OK")
#     8 jobs on 2 licences:
#       synth_top    licence 1    0 to  45 min          name in 12 columns, start and end in 3
#       synth_dsp    licence 2    0 to  35 min
#       ...                                             one line per job, in the order they start
#     all done at 135 min
#
# The first part is written for you. Run:  python3 report.py      Check:  python3 check_p08.py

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

# TODO: plan = schedule(JOBS, LICENCES), then the heading, one line per job, and the last line
