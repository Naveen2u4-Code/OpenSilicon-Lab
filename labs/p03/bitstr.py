# P03 lab, part 1: a number as a bit pattern.
#
# Ask for a whole number from 0 to 255 and describe its 8-bit pattern. For 11 it must print:
#
#   decimal : 11
#   binary  : 00001011
#   hex     : 0B
#   reversed: 11010000
#   high nibble: 0000
#   low nibble : 1011
#   ones    : 3
#
# Rules: binary always has 8 digits and hex always 2 upper-case digits (use format specs in
# f-strings); "reversed" is the binary text backwards; the nibbles are the first and last
# four characters of the binary text; "ones" counts the 1s. No loops are needed.
# Run:  python3 bitstr.py        Check:  python3 check_p03.py

n = int(input("Number (0-255)? "))

b = f"{n:08b}"     # done for you: the 8-digit binary text

print(f"decimal : {n}")
print(f"binary  : {b}")
# TODO: hex, two upper-case digits
# TODO: reversed
# TODO: high nibble
# TODO: low nibble   (note the space before the colon)
# TODO: ones
