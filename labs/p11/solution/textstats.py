"""textstats: count the lines, words and characters of text files. P11 lab, reference solution."""
import string
import sys


def count(path):
    lines = words = chars = 0
    with open(path, encoding="utf-8") as f:
        for line in f:
            lines += 1
            words += len(line.split())
            chars += len(line)
    return lines, words, chars


def longest_words(path, n=5):
    found = set()
    with open(path, encoding="utf-8") as f:
        for line in f:
            for word in line.split():
                found.add(word.strip(string.punctuation).lower())
    found.discard("")
    return sorted(found, key=lambda w: (-len(w), w))[:n]


def main(paths):
    if not paths:
        print("usage: python3 textstats.py FILE ...")
        return 2
    status = 0
    for path in paths:
        try:
            lines, words, chars = count(path)
        except FileNotFoundError:
            print(f"textstats: {path}: file not found")
            status = 1
        else:
            print(f"{lines:>6} {words:>6} {chars:>6}  {path}")
            print("       longest:", ", ".join(longest_words(path)))
    return status


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
