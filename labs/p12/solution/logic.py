"""logic: gates, nets and circuits as classes. P12 lab, reference solution."""


class Net:
    def __init__(self, name):
        self.name = name
        self.value = 0
        self.driver = None

    def __repr__(self):
        return f"Net({self.name!r}, {self.value})"


class Gate:
    def __init__(self, name, inputs, output):
        if output.driver is not None:
            raise ValueError(f"net {output.name} already has a driver")
        self.name = name
        self.inputs = inputs
        self.output = output
        output.driver = self

    def logic(self, values):
        raise NotImplementedError("a plain Gate has no logic")

    def evaluate(self):
        new = self.logic([net.value for net in self.inputs])
        changed = new != self.output.value
        self.output.value = new
        return changed


class And(Gate):
    def logic(self, values):
        return int(all(values))


class Or(Gate):
    def logic(self, values):
        return int(any(values))


class Xor(Gate):
    def logic(self, values):
        return sum(values) % 2


class Nand(And):
    def logic(self, values):
        return 1 - super().logic(values)


class Nor(Or):
    def logic(self, values):
        return 1 - super().logic(values)


class Not(Gate):
    def __init__(self, name, inputs, output):
        if len(inputs) != 1:
            raise ValueError(f"{name}: a Not gate has 1 input, not {len(inputs)}")
        super().__init__(name, inputs, output)

    def logic(self, values):
        return 1 - values[0]


class Circuit:
    def __init__(self):
        self.nets = {}
        self.gates = []

    def net(self, name):
        if name not in self.nets:
            self.nets[name] = Net(name)
        return self.nets[name]

    def add(self, kind, name, inputs, output):
        gate = kind(name, [self.net(n) for n in inputs], self.net(output))
        self.gates.append(gate)
        return gate

    def __len__(self):
        return len(self.gates)

    def settle(self):
        for _ in range(len(self.gates) + 1):
            changes = [gate.evaluate() for gate in self.gates]
            if not any(changes):
                return
        raise RuntimeError("the circuit does not settle")

    def simulate(self, inputs):
        for name, value in inputs.items():
            self.nets[name].value = value
        self.settle()
        return {name: net.value for name, net in self.nets.items()}
