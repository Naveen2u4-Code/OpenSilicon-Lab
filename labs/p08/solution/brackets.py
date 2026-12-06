"""brackets: check that the brackets of a Verilog (or C, or Python) text match. P08 lab, reference solution."""

OPEN = "([{"
PAIRS = {")": "(", "]": "[", "}": "{"}


def is_balanced(text):
    """Return True if every bracket in text is closed by the right kind, in the right order. Ignores comments and strings."""
    stack = []
    for ch in text:
        if ch in OPEN:
            stack.append(ch)
        elif ch in PAIRS:
            if not stack or stack.pop() != PAIRS[ch]:
                return False
    return not stack


def first_error(text):
    """Return None if the brackets of text match, otherwise (line, col, message) for the first problem.

    Lines and columns count from 1. Brackets inside // comments, /* */ comments and "strings" do not count
    (inside a string, a backslash skips the next character). The messages are exactly:
        "unexpected ')'"                              a closing bracket with nothing open
        "')' does not match '[' from line 3 col 7"    a closing bracket of the wrong kind
        "'(' is never closed"                         at the end of the text, for the last bracket still open,
                                                      reported at that bracket's own line and column
    """
    stack = []                 # (bracket, line, col) of every bracket still open
    line, col, i, n = 1, 0, 0, len(text)
    mode = "code"              # or "line comment", "block comment", "string"
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""
        col += 1
        if mode == "code":
            if ch == "/" and nxt == "/":
                mode = "line comment"
            elif ch == "/" and nxt == "*":
                mode, i, col = "block comment", i + 1, col + 1
            elif ch == '"':
                mode = "string"
            elif ch in OPEN:
                stack.append((ch, line, col))
            elif ch in PAIRS:
                if not stack:
                    return line, col, f"unexpected '{ch}'"
                b, bl, bc = stack.pop()
                if b != PAIRS[ch]:
                    return line, col, f"'{ch}' does not match '{b}' from line {bl} col {bc}"
        elif mode == "string":
            if ch == "\\" and nxt and nxt != "\n":
                i, col = i + 1, col + 1
            elif ch == '"':
                mode = "code"
        elif mode == "block comment" and ch == "*" and nxt == "/":
            mode, i, col = "code", i + 1, col + 1
        if ch == "\n":
            line, col = line + 1, 0
            if mode == "line comment":
                mode = "code"
        i += 1
    if stack:
        b, bl, bc = stack[-1]
        return bl, bc, f"'{b}' is never closed"
    return None
