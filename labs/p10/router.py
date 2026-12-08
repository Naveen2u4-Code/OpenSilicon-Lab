"""router: find the shortest wire between two squares of a grid. P10 lab, part 2.

A grid is a list of strings, "." for a free square; anything else ("#", or the letter of a
wire already routed) is blocked. A square is (row, column).
Check:  python3 check_p10.py
"""
from collections import deque


def neighbours(grid, square):
    """Return a list of the free squares directly above, below, left and right of this one (in any order)."""
    pass   # TODO: up to four squares; leave out those off the grid (careful: row -1 is the LAST row) and those that are not "."


def route(grid, start, goal):
    """Return the squares of a shortest route from start to goal, both included, as a list of (row, column).
    If there is no route, return []. start and goal are free squares."""
    pass   # TODO: breadth-first search. Keep a dict came_from: square -> the square you reached it from.
           #       When you reach goal, follow came_from back to start and reverse.
