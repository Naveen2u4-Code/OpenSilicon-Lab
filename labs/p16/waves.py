"""waves: measurements on waveforms and data, without loops. P16 lab, part 2.

inverter.dat is what ngspice wrote for inverter.spice; delays.csv is the delay of the same inverter with eight loads.
Check:  python3 check_p16.py
"""
import numpy as np
from scipy import stats


def load(path):
    """Read a file that ngspice wrote with wrdata. The first line has the names of the columns: skip it. Return one
    array for each column, so that you can write:   t, vin, vout = load("inverter.dat")"""
    return np.zeros((3, 2))   # TODO: np.loadtxt


def crossings(t, v, level, rising=True):
    """An array of the times at which v crosses a level on the way up (or on the way down, if rising is False).

    v goes up through the level between samples k and k + 1 if v[k] < level and v[k + 1] >= level. (On the way down, it
    is the other way about: v[k] >= level and v[k + 1] < level.) The crossing itself lies between those two samples:
    work out where a straight line from one to the other passes the level. No loop."""
    return np.array([])   # TODO: compare v[:-1] with v[1:]; np.flatnonzero(mask) gives the places where a mask is True


def rise_time(t, v, vdd):
    """The time from the first upward crossing of 10 % of vdd to the first upward crossing of 90 % after it, as a float."""
    return 0.0   # TODO


def delay_fit(load, delay):
    """Fit a straight line, delay = slope * load + base, and return (slope, base) as floats."""
    return 0.0, 0.0   # TODO: np.polyfit


def main_tone(x, fs):
    """The frequency and the amplitude of the strongest sine wave in the samples x, taken fs times a second. Ignore the
    mean (the first value that rfft gives). A sine of amplitude A gives A * len(x) / 2 in the spectrum."""
    return 0.0, 0.0   # TODO: np.fft.rfft, np.fft.rfftfreq and np.argmax


def differ(a, b, alpha=0.05):
    """True if the means of two sets of measurements differ by more than chance would explain: if the p-value of Welch's
    t-test (ttest_ind with equal_var=False) is less than alpha. Return a bool."""
    return False   # TODO
