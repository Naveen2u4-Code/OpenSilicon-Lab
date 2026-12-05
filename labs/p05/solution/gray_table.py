# P05 lab, part 2: reference solution.
from bitlib import fmt_bin, gray, parity

bits = int(input("Bits (1-8)? "))

print(f"{'n':>3}  {'bin':<{bits}}  {'gray':<{bits}}  parity")
for n in range(2 ** bits):
    print(f"{n:>3}  {fmt_bin(n, bits)}  {fmt_bin(gray(n), bits)}  {parity(n)}")
