"""vports: list the ports of a Verilog module. P14 lab, reference solution."""
import re
from typing import NamedTuple


class Port(NamedTuple):
    direction: str
    name: str
    bits: int


COMMENT = re.compile(r'("(?:\\.|[^"\\\n])*")|//[^\n]*|/\*.*?\*/', re.S)
TOKEN = re.compile(r"\s*(?:(\d+)|([A-Za-z_]\w*)|([-+*/()]))")
MODULE = re.compile(r"\bmodule\s+(\w+)\s*(?:#\s*\((.*?)\)\s*)?\((.*?)\)\s*;", re.S)
PORT = re.compile(r"""
    (?: (?P<direction> input | output | inout ) \b \s* )?
    (?: (?: wire | reg | logic | signed | unsigned ) \b \s* )*
    (?: \[ (?P<msb> .*? ) : (?P<lsb> .*? ) \] \s* )?
    (?P<name> \w+ )
    """, re.X | re.S)


def strip_comments(text):
    return COMMENT.sub(lambda m: m[1] or " ", text)


def tokens(text):
    text, out, pos = text.rstrip(), [], 0
    while pos < len(text):
        m = TOKEN.match(text, pos)
        if not m:
            raise ValueError(f"cannot read {text[pos:].strip()!r}")
        out.append(m[1] or m[2] or m[3])
        pos = m.end()
    return out


class Parser:
    def __init__(self, text, names):
        self.todo = tokens(text)
        self.names = names

    def peek(self):
        return self.todo[0] if self.todo else None

    def take(self):
        if not self.todo:
            raise ValueError("the expression is not complete")
        return self.todo.pop(0)

    def expr(self):
        value = self.term()
        while self.peek() in ("+", "-"):
            if self.take() == "+":
                value += self.term()
            else:
                value -= self.term()
        return value

    def term(self):
        value = self.factor()
        while self.peek() in ("*", "/"):
            if self.take() == "*":
                value *= self.factor()
            else:
                value //= self.factor()
        return value

    def factor(self):
        t = self.take()
        if t.isdecimal():
            return int(t)
        if t == "-":
            return -self.factor()
        if t == "(":
            value = self.expr()
            if self.take() != ")":
                raise ValueError("a ) is missing")
            return value
        if t in self.names:
            return self.names[t]
        raise ValueError(f"did not expect {t!r}")


def evaluate(text, names):
    p = Parser(text, names)
    value = p.expr()
    if p.todo:
        raise ValueError(f"did not expect {p.peek()!r}")
    return value


def read_module(text):
    m = MODULE.search(strip_comments(text))
    if not m:
        raise ValueError("no module found")
    params = {}
    for item in (m[2] or "").split(","):
        if p := re.search(r"(\w+)\s*=\s*(.+)", item, re.S):
            params[p[1]] = evaluate(p[2], params)
    ports, direction, bits = [], None, 1
    for item in m[3].split(","):
        p = PORT.fullmatch(item.strip())
        if not p:
            continue
        if p["direction"]:
            direction, bits = p["direction"], 1
            if p["msb"] is not None:
                bits = abs(evaluate(p["msb"], params) - evaluate(p["lsb"], params)) + 1
        ports.append(Port(direction, p["name"], bits))
    return m[1], params, ports
