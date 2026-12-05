"""bitlib: small helpers for working with bits. P05 lab, reference solution."""


def count_ones(x):
    """Return how many bits of the whole number x (0 or more) are 1."""
    ones = 0
    while x:
        ones += x & 1
        x >>= 1
    return ones


def parity(x):
    """Return 1 if x has an odd number of 1 bits, else 0 (even parity gives 0)."""
    return count_ones(x) % 2


def gray(n):
    """Return the Gray code of n: n XOR (n shifted right by one)."""
    return n ^ (n >> 1)


def gray_to_bin(g):
    """Return the number whose Gray code is g: the reverse of gray()."""
    n = g
    shift = g >> 1
    while shift:
        n ^= shift
        shift >>= 1
    return n


def to_twos(value, bits=8):
    """Return the bits-wide two's-complement code of value, as a number from 0 to 2**bits - 1.

    to_twos(-1) == 255, to_twos(-1, 4) == 15, to_twos(5, bits=16) == 5
    """
    return value & ((1 << bits) - 1)


def from_twos(code, bits=8):
    """Return the signed value of a bits-wide two's-complement code: the reverse of to_twos().

    from_twos(255) == -1, from_twos(0b1000, 4) == -8, from_twos(127) == 127
    """
    if (code >> (bits - 1)) & 1:
        return code - (1 << bits)
    return code


def fmt_bin(x, bits=8):
    """Return x as a string of exactly bits binary digits: fmt_bin(5) == '00000101', fmt_bin(5, 3) == '101'."""
    return f"{x:0{bits}b}"
