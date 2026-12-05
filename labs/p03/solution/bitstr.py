# P03 lab, part 1: reference solution.
n = int(input("Number (0-255)? "))

b = f"{n:08b}"

print(f"decimal : {n}")
print(f"binary  : {b}")
print(f"hex     : {n:02X}")
print(f"reversed: {b[::-1]}")
print(f"high nibble: {b[:4]}")
print(f"low nibble : {b[4:]}")
print(f"ones    : {b.count('1')}")
