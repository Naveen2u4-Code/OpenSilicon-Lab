# P04 lab, part 2: reference solution.
gate = input("Gate (and/or/xor/maj)? ").strip().lower()

if gate not in ("and", "or", "xor", "maj"):
    print(f"unknown gate: {gate}")
else:
    print("a b c d | y")
    print("--------+--")
    ones = 0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                for d in range(2):
                    high = a + b + c + d          # how many inputs are 1
                    if gate == "and":
                        y = 1 if high == 4 else 0
                    elif gate == "or":
                        y = 1 if high >= 1 else 0
                    elif gate == "xor":
                        y = high % 2
                    else:
                        y = 1 if high >= 3 else 0
                    print(f"{a} {b} {c} {d} | {y}")
                    ones += y
    print(f"ones: {ones}")
