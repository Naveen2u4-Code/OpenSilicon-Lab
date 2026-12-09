"""waves: measurements on waveforms and data, without loops. P16 lab, reference solution."""
import numpy as np
from scipy import stats


def load(path):
    return np.loadtxt(path, skiprows=1, unpack=True)


def crossings(t, v, level, rising=True):
    below = v < level
    if rising:
        k = np.flatnonzero(below[:-1] & ~below[1:])
    else:
        k = np.flatnonzero(~below[:-1] & below[1:])
    return t[k] + (level - v[k]) / (v[k + 1] - v[k]) * (t[k + 1] - t[k])


def rise_time(t, v, vdd):
    start = crossings(t, v, 0.1 * vdd)[0]
    end = crossings(t, v, 0.9 * vdd)
    return float(end[end > start][0] - start)


def delay_fit(load, delay):
    slope, base = np.polyfit(load, delay, 1)
    return float(slope), float(base)


def main_tone(x, fs):
    size = np.abs(np.fft.rfft(x)) * 2 / len(x)
    f = np.fft.rfftfreq(len(x), 1 / fs)
    k = np.argmax(size[1:]) + 1
    return float(f[k]), float(size[k])


def differ(a, b, alpha=0.05):
    return bool(stats.ttest_ind(a, b, equal_var=False).pvalue < alpha)
