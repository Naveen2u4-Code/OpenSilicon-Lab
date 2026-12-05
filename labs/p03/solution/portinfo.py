# P03 lab, part 2: reference solution.
line = input("Port line? ")

text = line.strip().rstrip(",;")
words = text.split()
direction = words[0]
name = words[-1]

msb = int(text[text.find("[") + 1:text.find(":")])
lsb = int(text[text.find(":") + 1:text.find("]")])
width = msb - lsb + 1

print(f"{name:<12} {direction:<6} {width:>3} bits  [{msb}:{lsb}]")
