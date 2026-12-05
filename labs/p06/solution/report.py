# P06 lab, part 2: reference solution.
from measurements import DELAYS
from stats import fastest, histogram, mean, median, outliers, spread

print(f"{len(DELAYS)} dies measured")
print(f"mean   {mean(DELAYS):.3f} ns")
print(f"median {median(DELAYS):.3f} ns")
lo, hi = spread(DELAYS)
print(f"range  {lo:.3f} to {hi:.3f} ns")
print("fastest:", ", ".join([f"die {i} ({DELAYS[i]:.3f})" for i in fastest(DELAYS)]))
print("outliers:", ", ".join([f"die {i} ({DELAYS[i]:.3f})" for i in outliers(DELAYS)]))
counts = histogram(DELAYS, 0.90, 0.05, 4)
for k, c in enumerate(counts):
    start = 0.90 + k * 0.05
    print(f"{start:.2f}-{start + 0.05:.2f} | {'#' * c}")
