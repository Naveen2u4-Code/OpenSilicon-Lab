"""calculator: a calculator built from classes. P12 lab, part 1.

    c = Calculator(10)
    c.add(5).multiply(2)       each operation returns the calculator itself, so calls can be chained
    print(c.value)             30
    print(c.history)           ['+ 5', '* 2']
    c.undo()
    print(c)                   Calculator(15)

Check:  python3 check_p12.py
"""
import math


class Calculator:
    """Holds a number, and remembers what was done to it."""

    def __init__(self, start=0):
        self._value = start
        self._steps = []       # one tuple for each operation: (what was done, the value before it)

    # TODO: a property called value, which returns self._value (with no setter, so that it is read-only)

    # TODO: a property called history, which returns a list of what was done, such as ['+ 5', '* 2']

    def _apply(self, what, new):
        """Every operation uses this one. Remember the step, change the value to new, and return self."""
        pass   # TODO

    def add(self, x):
        return self._apply(f"+ {x}", self._value + x)

    # TODO: subtract(x), multiply(x) and divide(x), recorded as "- 3", "* 3" and "/ 3"

    def undo(self):
        """Take back the last operation, and return self. If there is none, raise IndexError("nothing to undo")."""
        pass   # TODO

    # TODO: __repr__, which gives Calculator(15) for a Calculator and EngineeringCalculator(15) for the class
    #       below, without your writing it twice. (type(self).__name__ is the name of an object's class.)


class EngineeringCalculator(Calculator):
    """A Calculator that can also do:
      power(n)      to the power n, recorded as "** 3"
      sqrt()        square root, recorded as "sqrt"; if the value is negative,
                    raise ValueError("square root of a negative number")
      parallel(r)   this resistance in parallel with r, v * r / (v + r), recorded as "|| 100"
    """
    pass   # TODO: three short methods that use _apply
