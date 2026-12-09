"""lot: what wafer test says about a lot of wafers. P17 lab, reference solution."""
import numpy as np
import pandas as pd


def load(path):
    df = pd.read_csv(path, comment="#", na_values=["-999", "OPEN"])
    df["wafer"] = df["wafer"].str.strip().str.upper()
    return df.drop_duplicates(["wafer", "x", "y"], keep="last").reset_index(drop=True)


def bins(df, limits):
    df = df.copy()
    df["bin"] = 1
    for lim in limits.itertuples():
        value = df[lim.test]
        failed = (value < lim.low) | (value > lim.high)        # a comparison with NaN is False
        df.loc[failed & (df["bin"] == 1), "bin"] = lim.bin
    df.loc[df[list(limits["test"])].isna().any(axis=1), "bin"] = 9
    return df


def yield_by(df, key):
    good = df["bin"] == 1
    return (100 * good.groupby(df[key]).mean()).round(1).sort_values()


def bin_counts(df):
    return pd.crosstab(df["wafer"], df["bin"])


def summary(df):
    return df.assign(good=df["bin"] == 1).groupby("wafer").agg(dies=("x", "size"), good=("good", "sum"), fmax=("fmax", "median"))


def zones(df, radius):
    edge = df["x"] ** 2 + df["y"] ** 2 > radius ** 2
    return pd.Series(np.where(edge, "edge", "centre"), index=df.index)


def wafer_map(df, wafer):
    return df[df["wafer"] == wafer].pivot(index="y", columns="x", values="bin")
