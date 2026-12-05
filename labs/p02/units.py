# P02 lab, part 1: a clock calculator.
#
# Ask for a clock frequency in MHz and print four facts about it. For 250 it must print:
#
#   Period: 4.0 ns
#   Half period: 2.0 ns
#   Cycles in 1 ms: 250000
#   Data rate at 32 bits per cycle: 8.0 Gbit/s
#
# Rules: round the period, half period and data rate to 3 decimal places with round(x, 3);
# the number of cycles is a whole number: use round(x) with no second argument.
# Run:    python3 units.py        Check:  python3 check_p02.py

f_mhz = input("Clock frequency in MHz? ")   # TODO: this is text. Turn it into a number first.

period_ns = 0       # TODO: 1 MHz has a period of 1000 ns
half_ns = 0         # TODO
cycles_1ms = 0      # TODO: how many periods fit in 1 ms (1 000 000 ns)?
gbit_s = 0          # TODO: bits per second = bits per cycle * cycles per second; then in Gbit/s

print("Period:", period_ns, "ns")
print("Half period:", half_ns, "ns")
print("Cycles in 1 ms:", cycles_1ms)
print("Data rate at 32 bits per cycle:", gbit_s, "Gbit/s")
