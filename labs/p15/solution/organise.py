"""organise: sort the files of a folder into sub-folders by type. P15 lab, reference solution."""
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
    for kind, suffixes in KINDS.items():
        if Path(path).suffix.lower() in suffixes:
            return kind
    return None


def free_name(path, taken):
    new, n = path, 2
    while new.exists() or new in taken:
        new = path.with_name(f"{path.stem} ({n}){path.suffix}")
        n += 1
    return new


def plan(folder):
    moves, taken = [], set()
    for path in sorted(Path(folder).iterdir()):
        kind = kind_of(path)
        if path.is_file() and kind and not path.name.startswith("."):
            new = free_name(path.parent / kind / path.name, taken)
            taken.add(new)
            moves.append((path, new))
    return moves


def carry_out(moves):
    for old, new in moves:
        new.parent.mkdir(exist_ok=True)
        shutil.move(old, new)
        log.info("moved %s", old.name)


def main(argv=None):
    p = argparse.ArgumentParser(prog="organise", description="Sort the files of a folder into sub-folders by type.")
    p.add_argument("folder", type=Path, help="the folder to tidy")
    p.add_argument("--go", action="store_true", help="really move the files; without it, only show what would happen")
    p.add_argument("-v", "--verbose", action="store_true", help="name each file as it is moved")
    args = p.parse_args(argv)
    if not args.folder.is_dir():
        p.error(f"{args.folder} is not a folder")
    logging.basicConfig(level=logging.INFO if args.verbose else logging.WARNING, format="%(message)s")
    moves = plan(args.folder)
    if args.go:
        carry_out(moves)
        print(f"{len(moves)} files moved")
    else:
        for old, new in moves:
            print(f"{old.name} -> {new.parent.name}/{new.name}")
        print(f"{len(moves)} files would be moved; add --go to do it")
    return 0


if __name__ == "__main__":
    sys.exit(main())
