"""vports: list the ports of a Verilog module. P14 lab, part 2.

The example is mac.v. Widths such as [2*W-1:0] are worked out with a small parser.
Check:  python3 check_p14.py
"""
import re
from typing import NamedTuple


class Port(NamedTuple):
    """Finished."""
    direction: str      # "input", "output" or "inout"
    name: str
    bits: int           # its width


# What a module's header looks like, once the comments are gone: a name, maybe parameters in #( ), and ports in ( ).
# Group 1 is the name, group 2 the parameters (or None) and group 3 the ports. Finished.
MODULE = re.compile(r"\bmodule\s+(\w+)\s*(?:#\s*\((.*?)\)\s*)?\((.*?)\)\s*;", re.S)


def strip_comments(text):
    """The text with each comment, // to the end of the line or /* to */, replaced by one space. (The end of the line
    stays.) What stands in "double quotes" is not a comment: "see http://x" must come through unchanged."""
    return text   # TODO: one pattern  "..." | //... | /*...*/  with a group around the first part, and re.sub with a function


def tokens(text):
    """Cut an expression into a list of tokens: whole numbers, names, and the signs + - * / ( ). White space may stand
    between them. tokens("2*W - 1") is ["2", "*", "W", "-", "1"]. Anything else in the text raises ValueError."""
    return []   # TODO: compile a pattern for one token, and use its match(text, pos) again and again


class Parser:
    """Works out an expression by recursive descent, as in section 8 of the lesson.

        expr   =  term, then any number of:  + term  or  - term
        term   =  factor, then any number of:  * factor  or  / factor
        factor =  a number,  a name,  - factor,  or  ( expr )
    """

    def __init__(self, text, names):
        self.todo = tokens(text)        # the tokens that have not been used yet
        self.names = names              # a dictionary of names and their values

    def peek(self):
        """The next token, or None at the end. Finished."""
        return self.todo[0] if self.todo else None

    def take(self):
        """Remove the next token and return it. Finished."""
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
        return self.factor()   # TODO: like expr. Use // for the division.

    def factor(self):
        raise ValueError("not written yet")   # TODO: four cases. Anything else raises ValueError.


def evaluate(text, names):
    """The value of an expression: evaluate("2*W-1", {"W": 8}) is 15. A bad expression raises ValueError, also if
    something is left over at the end, as in "2 3"."""
    return Parser(text, names).expr()   # TODO: one thing is missing


def read_module(text):
    """Read the first module in a Verilog text, and return a tuple (its name, a dictionary of its parameters, a list of
    its Ports). Raise ValueError if there is none.

    A parameter's value is an expression, and may use the parameters before it. A port's width is the difference of the
    two numbers in [ : ] plus 1, or 1 if there are no brackets. The words wire, reg, logic, signed and unsigned may stand
    between the direction and the name. A port without a direction has the same direction and width as the one before."""
    raise ValueError("not written yet")   # TODO: strip the comments, search for MODULE, split groups 2 and 3 at commas
