"""lot: what wafer test says about a lot of wafers. P17 lab.

lot.csv has one line for each die that was tested: wafer, x and y (the die's place; 0, 0 is the middle of the wafer),
site (which of the probe card's four sites tested it), and three measurements, idd, vth and fmax.
limits.csv has the limits of each test, and the bin number of a die that fails it.
Check:  python3 check_p17.py
"""
import pandas as pd


def load(path):
    """Read a file like lot.csv, and clean it. Return a DataFrame in which:
    - lines that start with # are left out;
    - a measurement of -999 or OPEN, or none at all, is missing (NaN), and the measurements are numbers;
    - wafer names are tidy: no spaces round them, and capital letters ("W03");
    - a die that was tested more than once (the same wafer, x and y) appears once, with its last test;
    - the index counts 0, 1, 2 ..."""
    return pd.DataFrame()   # TODO: read_csv has comment= and na_values=; tidy the names before you look for duplicates


def bins(df, limits):
    """Return a copy of df with one more column, bin, of whole numbers:
    1 if the die passes every test in limits; the bin of the first test (in the order of limits) that it fails;
    9 if any of the tests has no measurement for that die. A value equal to a limit passes. A limit may be missing:
    then there is none on that side. Do not change df itself."""
    return df.copy()   # TODO: start with 1 everywhere; a loop over the few tests is fine, but not one over the dies


def yield_by(df, key):
    """A Series: the yield of each wafer, site, or whatever column key names. That is the percentage of its dies that are
    in bin 1, rounded to one decimal place. The lowest comes first."""
    return pd.Series(dtype=float)   # TODO: groupby. The mean of True and False is the fraction that is True


def bin_counts(df):
    """A DataFrame with a row for each wafer and a column for each bin, which says how many dies there are. 0 if none."""
    return pd.DataFrame()   # TODO: pd.crosstab


def summary(df):
    """A DataFrame with a row for each wafer and three columns: dies (how many were tested), good (how many are in bin 1)
    and fmax (the median of fmax, leaving out those that are missing)."""
    return pd.DataFrame()   # TODO: groupby("wafer").agg(dies=("x", "size"), ...)


def zones(df, radius):
    """A Series with the same index as df: "edge" for dies whose distance from the middle of the wafer is more than radius,
    and "centre" for the others."""
    return pd.Series(dtype=object)   # TODO


def wafer_map(df, wafer):
    """One wafer as a map: a DataFrame with a row for each y, a column for each x, and the bins inside. NaN where there
    is no die."""
    return pd.DataFrame()   # TODO: pick the wafer's rows, then pivot
