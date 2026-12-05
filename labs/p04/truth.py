# P04 lab, part 2: the truth table of a 4-input gate.
#
# Ask for a gate name and print its truth table: all 16 combinations of the inputs a, b, c, d,
# in counting order (0000, 0001, 0010, ... 1111), then how many rows give 1. For "and":
#
#   a b c d | y
#   --------+--
#   0 0 0 0 | 0
#   0 0 0 1 | 0
#   ...           (16 rows in all)
#   1 1 1 1 | 1
#   ones: 1
#
# The gates:   and  y = 1 when all four inputs are 1
#              or   y = 1 when at least one input is 1
#              xor  y = 1 when an odd number of inputs are 1 (the parity of the four bits)
#              maj  y = 1 when at least three inputs are 1 (majority)
# Any other name prints   unknown gate: nand   (with the name given) and nothing else.
# Upper and lower case should both work: "AND" is the same gate as "and".
#
# Run:  python3 truth.py        Check:  python3 check_p04.py

gate = input("Gate (and/or/xor/maj)? ").strip().lower()

# TODO: if the gate is unknown, print "unknown gate: ..." and do nothing else
print("a b c d | y")
print("--------+--")
ones = 0
# TODO: four nested for loops over range(2) (one for each input), or one loop over range(16)
#       with the bits taken out using >> and & from P02. For each row work out y with
#       if / elif / else on the gate name, print the row, and count the ones.
print(f"ones: {ones}")
