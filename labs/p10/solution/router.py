"""router: find the shortest wire between two squares of a grid. P10 lab, reference solution."""
from collections import deque


def neighbours(grid, square):
    r, c = square
    out = []
    for r2, c2 in [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)]:
        if 0 <= r2 < len(grid) and 0 <= c2 < len(grid[r2]) and grid[r2][c2] == ".":
            out.append((r2, c2))
    return out


def route(grid, start, goal):
    came_from = {start: None}                  # also the set of squares seen
    queue = deque([start])
    while queue:
        sq = queue.popleft()
        if sq == goal:
            path = []
            while sq is not None:
                path.append(sq)
                sq = came_from[sq]
            return path[::-1]
        for n in neighbours(grid, sq):
            if n not in came_from:
                came_from[n] = sq
                queue.append(n)
    return []
