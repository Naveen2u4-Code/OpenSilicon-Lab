#!/usr/bin/env python3
"""D09 lab: assembler for the boot-ROM sequencer (rtl/seq_master.sv).

    asm.py boot.s -o build/boot.hex [-D SIM] [--list]

Source format, one instruction per line, ';' starts a comment:
    .equ NAME value            constant (expressions may use + - * << | and earlier names)
    .ifdef NAME / .else / .endif
    label:
    WR   addr, value           POLL addr, mask, value      RD  addr
    BEQ  addr, mask, value, label                          JMP label
    TXH  addr   TXL addr   TXB addr   XOR addr, mask       HALT
Macros:
    PUTS   uart, "text"        for each character: POLL uart+4,1,0 then WR uart,char
    PUTHEX uart                print B as two hex digits
Output: one 64-bit word per line in hex, padded with HALT to 256 words.
"""
import re, sys, argparse

OPS = {"HALT": 0, "WR": 1, "POLL": 2, "RD": 3, "BEQ": 4, "JMP": 5, "TXH": 6, "TXL": 7, "TXB": 8, "XOR": 9}

def word(op, addr=0, a=0, b=0, tgt=0):
    for v, w in ((addr, 16), (a, 16), (b, 16), (tgt, 12)):
        if not 0 <= v < (1 << w):
            raise ValueError(f"field value {v:#x} does not fit in {w} bits")
    return (OPS[op] << 60) | (addr << 44) | (a << 28) | (b << 12) | tgt

def split_args(s):
    out, cur, q = [], "", False
    for ch in s:
        if ch == '"': q = not q
        if ch == "," and not q: out.append(cur.strip()); cur = ""
        else: cur += ch
    if cur.strip(): out.append(cur.strip())
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("-o", required=True)
    ap.add_argument("-D", action="append", default=[]); ap.add_argument("--list", action="store_true")
    args = ap.parse_args()
    env, defs = {}, set(args.D)

    def ev(e):
        e = e.strip()
        if e.startswith("'") and e.endswith("'"): return ord(e[1:-1])
        return int(eval(re.sub(r"[A-Za-z_]\w*", lambda m: str(env[m.group(0)]) if m.group(0) in env else m.group(0), e), {"__builtins__": {}}))

    # pass 1: conditionals, constants, macro expansion, labels
    prog, labels, stack = [], {}, []
    for n, raw in enumerate(open(args.src, encoding="utf-8"), 1):
        line = raw.split(";", 1)[0].rstrip() if '"' not in raw else raw.rstrip()
        if '"' in line:                                   # keep ';' inside strings
            m = re.match(r'([^"]*"[^"]*")\s*(;.*)?$', line); line = m.group(1) if m else line
        s = line.strip()
        if not s: continue
        if s.startswith(".ifdef"): stack.append(s.split()[1] in defs); continue
        if s == ".else": stack[-1] = not stack[-1]; continue
        if s == ".endif": stack.pop(); continue
        if not all(stack): continue
        if s.startswith(".equ"):
            _, name, val = s.split(None, 2); env[name] = ev(val); continue
        m = re.match(r"(\w+):\s*(.*)$", s)
        if m:
            labels[m.group(1)] = len(prog); s = m.group(2).strip()
            if not s: continue
        op, _, rest = s.partition(" ")
        op = op.upper(); a = split_args(rest)
        if op == "PUTS":
            uart = ev(a[0]); text = bytes(a[1].strip('"'), "utf-8").decode("unicode_escape")
            for ch in text:
                prog.append((n, "POLL", [str(uart + 4), "1", "0"], "PUTS: wait for TX idle")); prog.append((n, "WR", [str(uart), str(ord(ch))], "PUTS: " + repr(ch)))
        elif op == "PUTHEX":
            uart = ev(a[0])
            for o in ("TXH", "TXL"):
                prog.append((n, "POLL", [str(uart + 4), "1", "0"], "PUTHEX: wait for TX idle")); prog.append((n, o, [str(uart)], "PUTHEX: one hex digit of B"))
        elif op in OPS: prog.append((n, op, a, ""))
        else: sys.exit(f"{args.src}:{n}: unknown instruction {op}")

    # pass 2: encode
    words, listing = [], []
    for i, (n, op, a, note) in enumerate(prog):
        try:
            if op == "HALT": w = word(op)
            elif op == "JMP": w = word(op, tgt=labels[a[0]])
            elif op == "WR": w = word(op, ev(a[0]), ev(a[1]))
            elif op == "POLL": w = word(op, ev(a[0]), ev(a[1]), ev(a[2]))
            elif op == "BEQ": w = word(op, ev(a[0]), ev(a[1]), ev(a[2]), labels[a[3]])
            elif op == "XOR": w = word(op, ev(a[0]), ev(a[1]))
            else: w = word(op, ev(a[0]))                  # RD, TXH, TXL, TXB
        except Exception as e:
            sys.exit(f"{args.src}:{n}: {e}")
        words.append(w); listing.append((f"{i:3d}  {w:016x}  {op:5s} {', '.join(a):28s}" + (f" ; {note}" if note else "")).rstrip())
    if len(words) > 256: sys.exit(f"program is {len(words)} words; the ROM holds 256")
    with open(args.o, "w", newline="\n") as f:
        for w in words + [0] * (256 - len(words)): f.write(f"{w:016x}\n")
    print(f"{args.o}: {len(words)} instructions, {256 - len(words)} words free" + (f" (defines: {', '.join(sorted(defs))})" if defs else ""))
    if args.list: print("\n".join(listing))

if __name__ == "__main__":
    main()
