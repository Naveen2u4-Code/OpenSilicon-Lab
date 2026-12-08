"""logic: gates, nets and circuits as classes. P12 lab, part 2.

A Net is a wire that is 0 or 1. A Gate reads some nets and drives one. A Circuit owns nets and gates.
Check:  python3 check_p12.py
"""


class Net:
    """A wire. Finished."""

    def __init__(self, name):
        self.name = name
        self.value = 0
        self.driver = None          # the Gate that drives it, if any

    def __repr__(self):
        return f"Net({self.name!r}, {self.value})"


class Gate:
    """The base class of all gates: everything they have in common."""

    def __init__(self, name, inputs, output):
        """inputs is a list of Nets and output is a Net. Keep all three in attributes of the same names, and make
        this gate the output net's driver. If that net has a driver already, raise
        ValueError("net y already has a driver") (with the net's name)."""
        pass   # TODO

    def logic(self, values):
        """The output for a list of input values, 0 or 1. Each kind of gate below overrides this. Finished."""
        raise NotImplementedError("a plain Gate has no logic")

    def evaluate(self):
        """Work out the output from the inputs' values, put it in the output net's value, and return True
        if that changed it, or False if it was the same already."""
        pass   # TODO: call self.logic()


# TODO: the kinds of gate. Each needs only logic(), returning 0 or 1.
#   And, Or, Xor   inherit from Gate. They may have any number of inputs; Xor gives 1 if an odd number are 1.
#   Nand           inherits from And, and returns the opposite of what super().logic(values) gives
#   Nor            inherits from Or, in the same way
#   Not            inherits from Gate. Its __init__ raises ValueError if there is not exactly 1 input,
#                  and otherwise lets Gate's __init__ do the work.


class Circuit:
    def __init__(self):
        self.nets = {}              # name -> Net
        self.gates = []

    def net(self, name):
        """Return the net with this name. If there is none yet, make it."""
        pass   # TODO

    def add(self, kind, name, inputs, output):
        """Make a gate, add it to the circuit, and return it. kind is a class such as Nand; inputs is a list of
        net names and output is one:   c.add(Nand, "u1", ["a", "b"], "y") """
        pass   # TODO: a class can be called by any name that refers to it:  kind(...)

    # TODO: make len(circuit) the number of gates

    def settle(self):
        """Evaluate all the gates again and again, until a round in which none of them changes. If that has not
        happened after one more round than there are gates, raise RuntimeError("the circuit does not settle")."""
        pass   # TODO

    def simulate(self, inputs):
        """inputs is a dictionary such as {"a": 1, "b": 0}. Set those nets, let the circuit settle, and return a
        dictionary of the values of all its nets. A name that is not a net of this circuit: KeyError."""
        pass   # TODO
