# P05 lab, part 2: use the library.
#
# Ask for a number of bits (1 to 8) and print one row for every number that fits, using the
# functions from bitlib.py. For 3 bits the rows are:
#
#     0  000  000  0
#     1  001  001  1
#     2  010  011  1
#     3  011  010  0
#     ...
#     7  111  100  1
#
# The columns: n right-aligned in 3 characters, two spaces, n in binary, two spaces, its Gray code
# in binary, two spaces, its parity. The header line is printed for you and the checker skips it.
# Run:  python3 gray_table.py      Check:  python3 check_p05.py

from bitlib import fmt_bin, gray, parity     # the functions from bitlib.py in this folder

bits = int(input("Bits (1-8)? "))

print(f"{'n':>3}  {'bin':<{bits}}  {'gray':<{bits}}  parity")
# TODO: a for loop over every number from 0 to 2**bits - 1, printing one row each
