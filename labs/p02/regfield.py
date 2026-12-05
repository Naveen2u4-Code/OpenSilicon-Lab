# P02 lab, part 2: decode a status register.
#
# A 16-bit status register has these fields:
#
#   bits 15..12  version   (4 bits)
#   bits 11..4   count     (8 bits)
#   bit  3       error     (1 bit)
#   bits 2..0    mode      (3 bits)
#
# Ask for the register value in hex (for example 0x5A3C) and print each field, then the
# register with the error bit cleared, in hex. For 0x5A3C it must print:
#
#   version: 5
#   count: 163
#   error: 1
#   mode: 4
#   with error cleared: 0x5a34
#
# Use >>, & and ~ (no strings, no loops). Run: python3 regfield.py   Check: python3 check_p02.py

reg = int(input("Status register (hex)? "), 16)   # int(text, 16) understands "5A3C" and "0x5A3C"

version = (reg >> 12) & 0xF     # done for you: shift the field down to bit 0, then keep 4 bits
count = 0                       # TODO
error = 0                       # TODO
mode = 0                        # TODO
cleared = reg                   # TODO: clear bit 3, keep every other bit

print("version:", version)
print("count:", count)
print("error:", error)
print("mode:", mode)
print("with error cleared:", hex(cleared))
