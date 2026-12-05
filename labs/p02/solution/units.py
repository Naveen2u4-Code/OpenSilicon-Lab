# P02 lab, part 1: reference solution.
f_mhz = float(input("Clock frequency in MHz? "))

period_ns = round(1000 / f_mhz, 3)
half_ns = round(1000 / f_mhz / 2, 3)
cycles_1ms = round(f_mhz * 1000)              # f_mhz million cycles per second, so f_mhz * 1000 per millisecond
gbit_s = round(32 * f_mhz * 1e6 / 1e9, 3)

print("Period:", period_ns, "ns")
print("Half period:", half_ns, "ns")
print("Cycles in 1 ms:", cycles_1ms)
print("Data rate at 32 bits per cycle:", gbit_s, "Gbit/s")
