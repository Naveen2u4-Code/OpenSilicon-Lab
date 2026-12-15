"""Linux/WSL regression. Save each command and transcript, replay failures verbatim."""
import subprocess
from pathlib import Path

logs = Path("build/logs")
logs.mkdir(parents=True, exist_ok=True)
failures = []
for bus, waits in [("axi", 0), ("apb", 0), ("apb", 2)]:
    for seed in (7, 42):
        cmd = ["make", "all", f"BUS={bus}", f"WAITS={waits}", f"SEED={seed}", "BUG=0"]
        path = logs / f"{bus}-w{waits}-s{seed}.log"
        run = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        path.write_text(" ".join(cmd) + "\n" + run.stdout)
        passed = run.returncode == 0 and "D13 PASS" in run.stdout
        print("PASS" if passed else "FAIL", path, flush=True)
        if not passed:
            failures.append(" ".join(cmd))
for command in failures:
    print("Replay with", command)
raise SystemExit(bool(failures))
