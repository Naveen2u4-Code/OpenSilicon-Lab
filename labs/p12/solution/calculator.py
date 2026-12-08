"""calculator: a calculator built from classes. P12 lab, reference solution."""
import math


class Calculator:
    def __init__(self, start=0):
        self._value = start
        self._steps = []                       # (what was done, the value before it)

    @property
    def value(self):
        return self._value

    @property
    def history(self):
        return [what for what, before in self._steps]

    def _apply(self, what, new):
        self._steps.append((what, self._value))
        self._value = new
        return self

    def add(self, x):
        return self._apply(f"+ {x}", self._value + x)

    def subtract(self, x):
        return self._apply(f"- {x}", self._value - x)

    def multiply(self, x):
        return self._apply(f"* {x}", self._value * x)

    def divide(self, x):
        return self._apply(f"/ {x}", self._value / x)

    def undo(self):
        if not self._steps:
            raise IndexError("nothing to undo")
        what, self._value = self._steps.pop()
        return self

    def __repr__(self):
        return f"{type(self).__name__}({self._value})"


class EngineeringCalculator(Calculator):
    def power(self, n):
        return self._apply(f"** {n}", self._value ** n)

    def sqrt(self):
        if self._value < 0:
            raise ValueError("square root of a negative number")
        return self._apply("sqrt", math.sqrt(self._value))

    def parallel(self, r):
        return self._apply(f"|| {r}", self._value * r / (self._value + r))
