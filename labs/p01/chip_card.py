# P01 lab, part 2: a chip card.
#
# This program asks four questions and prints a "chip card". Finish the TODO lines
# so that, for the answers  riscv_mini, sky130, 2.92, 3.52  it prints exactly:
#
#   === Chip card ===
#   Name : riscv_mini
#   Node : sky130
#   Die  : 2.92 mm x 3.52 mm
#   Ready for tape-out review.
#
# Run it:          python3 chip_card.py
# Check it:        python3 check_p01.py
# Rules: use only print() and input(). Do not type the answers into the program:
# it must work for any chip, and the checker tries more than one.

name = input("Chip name? ")
node = input("Process node? ")
width = input("Die width in mm? ")
height = input("Die height in mm? ")

print("=== Chip card ===")
print("Name :", name)
# TODO: print the node line, in the same style as the Name line
# TODO: print the die line. Hint: print() puts a space between the things you give it
# TODO: print the last line
