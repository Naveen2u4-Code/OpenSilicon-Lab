"""demo: circuits built from logic.py. Finished: nothing to change."""
from calculator import EngineeringCalculator
from logic import And, Circuit, Nand, Nor, Not, Or, Xor


def adder(bits):
    """A ripple-carry adder: a full adder, five gates, for each bit."""
    c = Circuit()
    for i in range(bits):
        c.add(Xor, f"x{i}", [f"a{i}", f"b{i}"], f"p{i}")
        c.add(Xor, f"s{i}", [f"p{i}", f"c{i}"], f"sum{i}")
        c.add(And, f"g{i}", [f"a{i}", f"b{i}"], f"gen{i}")
        c.add(And, f"h{i}", [f"p{i}", f"c{i}"], f"pro{i}")
        c.add(Or, f"o{i}", [f"gen{i}", f"pro{i}"], f"c{i + 1}")
    return c


def add(circuit, bits, a, b):
    ins = {"c0": 0}
    for i in range(bits):
        ins[f"a{i}"], ins[f"b{i}"] = a >> i & 1, b >> i & 1
    out = circuit.simulate(ins)
    return sum(out[f"sum{i}"] << i for i in range(bits)) + (out[f"c{bits}"] << bits)


if __name__ == "__main__":
    four = adder(4)
    wrong = sum(add(four, 4, a, b) != a + b for a in range(16) for b in range(16))
    print(f"4-bit adder: {len(four)} gates, 256 additions, {wrong} wrong")

    latch = Circuit()
    latch.add(Nor, "u1", ["r", "qb"], "q")
    latch.add(Nor, "u2", ["s", "q"], "qb")
    for s, r in [(1, 0), (0, 0), (0, 1), (0, 0)]:
        print(f"latch: s={s} r={r}  q={latch.simulate({'s': s, 'r': r})['q']}")

    ring = Circuit()
    for i in range(3):
        ring.add(Not, f"inv{i}", [f"n{i}"], f"n{(i + 1) % 3}")
    try:
        ring.settle()
    except RuntimeError as e:
        print("ring of 3 inverters:", e)

    print("220 || 330 =", EngineeringCalculator(220).parallel(330).value, "ohms")
