"""brackets: check that the brackets of a Verilog (or C, or Python) text match.

P08 lab, part 1. is_balanced() is finished, as an example: a stack of the brackets still open.
Write first_error(), which says WHERE the first problem is, and skips comments and strings.
Check:  python3 check_p08.py
"""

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
    stack = []                 # push (bracket, line, col), so an error can say where the bracket was opened
    line, col = 1, 0
    # TODO, step 1: walk through text one character at a time, keeping line and col up to date
    #               (a "\n" starts a new line at col 0; every character, "\n" included, first adds 1 to col).
    #               Push opening brackets; for a closing one, check the top of the stack as is_balanced() does.
    # TODO, step 2: skip comments and strings. A while loop with an index i lets you look at text[i + 1] too;
    #               a variable such as mode = "code" / "line comment" / "block comment" / "string" remembers
    #               where you are. Remember to count columns for the characters you skip.
    return None
