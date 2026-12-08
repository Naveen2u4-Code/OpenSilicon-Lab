"""textstats: count the lines, words and characters of text files. P11 lab, part 1.

Use:    python3 textstats.py notes.txt
Check:  python3 check_p11.py
"""
import string
import sys


def count(path):
    """Return a tuple (lines, words, characters) for a UTF-8 text file.
    A word is anything between spaces, as split() sees it. Newlines count as characters."""
    pass   # TODO: open the file with "with" and encoding="utf-8", then loop over its lines


def longest_words(path, n=5):
    """Return a list of the n longest different words in the file, longest first; words of the same
    length go in alphabetical order. Make each word lower case, and remove any punctuation from its two
    ends with strip(string.punctuation). Ignore "words" with nothing left. If there are fewer than n
    words, return them all."""
    pass   # TODO: collect the words in a set, then sort with key=lambda w: (-len(w), w)


def main(paths):
    """The program. paths is a list of file names. For each file, print two lines like these:

         12     87    512  notes.txt
           longest: simulation, regression, coverage, random, tests

    (Make the first with f"{lines:>6} {words:>6} {chars:>6}  {path}"; the second begins with 7 spaces.)
    If a file does not exist, print  textstats: NAME: file not found  and go on to the next one.
    Return the exit status: 0 if all went well, 1 if any file was missing, or 2 if paths is empty
    (then print  usage: python3 textstats.py FILE ...  and nothing else)."""
    pass   # TODO: try, except FileNotFoundError, else


# TODO: if this file is being run as a script, and not imported, call sys.exit(main(sys.argv[1:]))
