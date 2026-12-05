# P06 lab, part 2: a wafer report from the measured delays, using your stats.py.
#
# Print exactly these lines (the numbers come from DELAYS, through your functions):
#
#     24 dies measured
#     mean   1.017 ns                            3 decimals
#     median 1.014 ns
#     range  0.781 to 1.264 ns                   unpack the tuple from spread()
#     fastest: die 17 (0.781), die 19 (0.917), die 7 (0.952)
#     outliers: die 5 (1.264), die 17 (0.781)
#     0.90-0.95 | #                              4 bins of 0.05 ns from 0.90, one # per die
#     0.95-1.00 | ########
#     1.00-1.05 | ######
#     1.05-1.10 | ######
#
# The first two lines are written for you. Run:  python3 report.py      Check:  python3 check_p06.py

from measurements import DELAYS
from stats import fastest, histogram, mean, median, outliers, spread

print(f"{len(DELAYS)} dies measured")
print(f"mean   {mean(DELAYS):.3f} ns")
# TODO: median, range, fastest, outliers
#       ", ".join(list_of_strings) joins several strings with ", " between them;
#       a list comprehension can build the list of "die 17 (0.781)" pieces
# TODO: the histogram: enumerate() gives each bin's number k and its count together
