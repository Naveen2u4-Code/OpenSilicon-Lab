# P03 lab, part 2: read a Verilog port declaration.
#
# Ask for one line of a Verilog port list and print its name, direction, width and range.
# For the line   "    output reg  [15:0] rdata,"   it must print exactly:
#
#   rdata        output  16 bits  [15:0]
#
# The name is padded to 12 characters, the direction to 6, the width is right-aligned in 3,
# with single spaces between the columns and two spaces before the range.
# The lines may have extra spaces, and end with "," or ";" or nothing.
# Run:  python3 portinfo.py      Check:  python3 check_p03.py

line = input("Port line? ")

text = line.strip().rstrip(",;")     # remove spaces at both ends, then a trailing , or ;
words = text.split()                 # split on any run of spaces
direction = words[0]
name = words[-1]

msb = 0      # TODO: the number between "[" and ":"   (hint: text.find("[") gives its position)
lsb = 0      # TODO: the number between ":" and "]"
width = 0    # TODO

# TODO: print one line in the format shown above, with an f-string
