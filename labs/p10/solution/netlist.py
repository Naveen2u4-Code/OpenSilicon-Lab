"""netlist: the data for the P10 lab. Nothing to change here.

A netlist is a dictionary:  gate name -> (type, [input nets], output net)
A net that no gate drives is a primary input: a pin of the block.
"""

# a 4-bit ripple-carry adder, a[3:0] + b[3:0] + c0 -> c4 s[3:0], in the jumbled order a synthesis tool might write
ADDER = {
    "u17": ("OR",  ["g3", "p3"], "c4"),
    "u4":  ("XOR", ["x2", "c2"], "s2"),
    "u9":  ("AND", ["x1", "c1"], "p1"),
    "u1":  ("XOR", ["a0", "b0"], "x0"),
    "u12": ("OR",  ["g2", "p2"], "c3"),
    "u6":  ("XOR", ["a3", "b3"], "x3"),
    "u2":  ("XOR", ["x0", "c0"], "s0"),
    "u15": ("AND", ["a3", "b3"], "g3"),
    "u8":  ("AND", ["a1", "b1"], "g1"),
    "u5":  ("XOR", ["a2", "b2"], "x2"),
    "u20": ("AND", ["x0", "c0"], "p0"),
    "u10": ("OR",  ["g1", "p1"], "c2"),
    "u16": ("AND", ["x3", "c3"], "p3"),
    "u3":  ("XOR", ["x1", "c1"], "s1"),
    "u7":  ("XOR", ["x3", "c3"], "s3"),
    "u18": ("OR",  ["g0", "p0"], "c1"),
    "u11": ("AND", ["a2", "b2"], "g2"),
    "u13": ("AND", ["x2", "c2"], "p2"),
    "u19": ("AND", ["a0", "b0"], "g0"),
    "u14": ("XOR", ["a1", "b1"], "x1"),
}

# two cross-coupled NAND gates: each one waits for the other, so there is no order to simulate them in
LATCH = {
    "n1": ("NAND", ["set_n", "qb"], "q"),
    "n2": ("NAND", ["rst_n", "q"], "qb"),
    "n3": ("AND",  ["q", "en"], "y"),
}

# one routing layer: "." is free, "#" is blocked (a macro, or a power strap)
GRID = [
    "........................",
    "..####........####......",
    "..####........####......",
    "..####...##...####..##..",
    ".........##.........##..",
    "....##...##..####...##..",
    "....##.......####.......",
    "....##..............##..",
    "....##..########....##..",
    "........########........",
]

# net name -> (start square, end square); a square is (row, column)
NETS = {
    "A": ((7, 3), (2, 13)),
    "B": ((8, 0), (0, 9)),
    "C": ((6, 6), (6, 23)),
    "D": ((5, 1), (5, 17)),
}
