// Breadth-first search of the occupancy abstraction. Data order is checked in RTL.
(function () {
  "use strict";
  const form = document.querySelector("#search-fifo");
  const { goal, depth, restrict } = form.elements;
  const result = form.querySelector(".verdict");
  const rows = form.querySelector("tbody");

  function search() {
    const pending = [{ count: 0, filled: false, trace: [] }];
    const visited = new Set(["0,false"]);
    for (const { count, filled, trace } of pending) {
      if (trace.length >= +depth.value) continue;
      for (const op of ["Push", "Pop", "Both", "Idle"]) {
        const push = op === "Push" || op === "Both";
        const pop = op === "Pop" || op === "Both";
        if (restrict.checked && count === 4 && push) continue;
        const put = push && count < 4;
        const take = pop && count > 0;
        const next = count + Number(put) - Number(take);
        const accepted = put && take ? "Both" : put ? "Push" : take ? "Pop" : "Neither";
        const path = [...trace, [trace.length + 1, count, op, accepted, next]];
        const boundary = count === 4 && op === "Both";
        if ((goal.value === "claim" && boundary && next !== 4) ||
            (goal.value === "cover" && boundary) ||
            (goal.value === "drain" && filled && next === 0)) return path;

        const seenFull = filled || next === 4;
        const key = [next, seenFull].join(",");
        if (visited.has(key)) continue;
        visited.add(key);
        pending.push({ count: next, filled: seenFull, trace: path });
      }
    }
    return [];
  }

  function draw() {
    const trace = search();
    form.querySelector("output").textContent = depth.value;
    rows.replaceChildren();
    form.querySelector("table").hidden = !trace.length;
    for (const step of trace) {
      const row = rows.insertRow();
      for (const value of step) row.insertCell().textContent = value;
    }
    const claim = goal.value === "claim";
    result.className = "verdict " + (!trace.length ? "warnv" : claim ? "bad" : "ok");
    if (!trace.length) {
      const blocked = restrict.checked && goal.value !== "drain";
      result.textContent = (claim ? "No counterexample" : "No witness") +
        " within " + depth.value + " edges. " + (blocked
          ? "The assumption removes every simultaneous request at full."
          : "Increase the depth to search longer paths.");
    } else {
      result.textContent = (claim ? "Counterexample" : "Cover reached") + " at edge " +
        trace.length + ". " + (goal.value === "drain" ? "The FIFO filled and then emptied."
          : "Only the pop succeeds at full. Occupancy falls from 4 to 3.");
    }
  }
  form.addEventListener("input", draw);
  form.addEventListener("reset", () => setTimeout(draw, 0));
  draw();
})();
