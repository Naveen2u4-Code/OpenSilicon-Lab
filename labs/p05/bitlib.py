"""bitlib: small helpers for working with bits, the kind every chip engineer's scripts end up needing.

P05 lab, part 1. count_ones() is finished, as an example. Write the other functions so that each one
RETURNS its answer (none of them should print anything), and give each one a docstring.
Check:  python3 check_p05.py
"""


def count_ones(x):
    """Return how many bits of the whole number x (0 or more) are 1."""
    ones = 0
    while x:
        ones += x & 1
        x >>= 1
    return ones


def parity(x):
    """Return 1 if x has an odd number of 1 bits, else 0 (even parity gives 0)."""
    pass   # TODO: one line, using count_ones()


def gray(n):
    """Return the Gray code of n: n XOR (n shifted right by one)."""
    pass   # TODO


def gray_to_bin(g):
    # TODO: the docstring, then the body.
    # Undo the Gray code: the result is g XOR (g >> 1) XOR (g >> 2) XOR ... until the shifted value is 0.
    pass


def to_twos(value, bits=8):
    """Return the bits-wide two's-complement code of value, as a number from 0 to 2**bits - 1.

    to_twos(-1) == 255, to_twos(-1, 4) == 15, to_twos(5, bits=16) == 5
    """
    pass   # TODO: one line, with a mask (P02)


def from_twos(code, bits=8):
    """Return the signed value of a bits-wide two's-complement code: the reverse of to_twos().

    from_twos(255) == -1, from_twos(0b1000, 4) == -8, from_twos(127) == 127
    """
    pass   # TODO: if the top bit (bit bits-1) is 1, the value is code - 2**bits


def fmt_bin(x, bits=8):
    """Return x as a string of exactly bits binary digits: fmt_bin(5) == '00000101', fmt_bin(5, 3) == '101'."""
    pass   # TODO: an f-string; a format spec may itself contain {bits}
