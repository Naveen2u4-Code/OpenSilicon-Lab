# P02 lab, part 2: reference solution.
reg = int(input("Status register (hex)? "), 16)

version = (reg >> 12) & 0xF
count = (reg >> 4) & 0xFF
error = (reg >> 3) & 1
mode = reg & 0b111
cleared = reg & ~(1 << 3)

print("version:", version)
print("count:", count)
print("error:", error)
print("mode:", mode)
print("with error cleared:", hex(cleared))
