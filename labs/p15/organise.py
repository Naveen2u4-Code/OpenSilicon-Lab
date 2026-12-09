"""organise: sort the files of a folder into sub-folders by type. P15 lab, part 1.

Try it:  python3 organise.py SOME_FOLDER          shows what it would do
         python3 organise.py SOME_FOLDER --go     does it. Try it on a copy first!
Check:   python3 check_p15.py
"""
import argparse
import logging
import shutil
import sys
from pathlib import Path

KINDS = {
    "verilog": [".v", ".sv", ".vh"],
    "waves": [".vcd", ".fst"],
    "logs": [".log", ".rpt"],
    "documents": [".pdf", ".docx", ".txt", ".md"],
    "pictures": [".png", ".jpg", ".jpeg", ".svg"],
    "python": [".py", ".ipynb"],
}

log = logging.getLogger("organise")


def kind_of(path):
    """The name of the sub-folder for a file, from KINDS, or None if its type is not listed. Capitals do not matter:
    kind_of("TOP.V") is "verilog"."""
    return None   # TODO: Path(path).suffix


def free_name(path, taken):
    """The path itself, if there is no such file and it is not in the set taken. Otherwise the first of "name (2).v",
    "name (3).v", ... of which that is true."""
    return path   # TODO: path.exists(), path.stem, path.suffix and path.with_name()


def plan(folder):
    """Decide what to move, without moving anything. Return a list of tuples (old Path, new Path), in order of the old
    names. Leave out sub-folders, hidden files (their names begin with a dot) and files whose type is not listed.
    No two files may get the same new path, and no new path may exist already."""
    return []   # TODO


def carry_out(moves):
    """Make the sub-folders that are needed, and move the files. Log "moved top.v" at level INFO for each."""
    # TODO: shutil.move


def main(argv=None):
    p = argparse.ArgumentParser(prog="organise", description="Sort the files of a folder into sub-folders by type.")
    p.add_argument("folder", type=Path, help="the folder to tidy")
    # TODO: the flags --go, and -v or --verbose (which shows the log messages of level INFO)
    args = p.parse_args(argv)
    if not args.folder.is_dir():
        p.error(f"{args.folder} is not a folder")      # prints the usage and this message, and exits with code 2
    # TODO: with --go, move the files and print "3 files moved". Without it, move nothing: print a line such as
    #       top.v -> verilog/top.v     for each, and then     3 files would be moved; add --go to do it
    return 0


if __name__ == "__main__":
    sys.exit(main())
