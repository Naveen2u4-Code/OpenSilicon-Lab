// P21. Mirror observable D10 behaviour up to the first disagreement.
// The actual RTL is run by cocotb in the downloadable lab.
(function () {
  "use strict";
  const root = document.querySelector("#fifo-demo");
  const get = s => root.querySelector(s);
  const defect = get("select");
  const actions = ["idle", "push", "pop", "both"];
  const states = ["empty", "middle", "full"];
  const plan = ["idle", "pop", "both", "idle", "both", "pop", "push",
    ...Array(7).fill("push"), "idle", "push", "both", "push", "pop", ...Array(7).fill("pop")];
  const hits = new Set();
  const hex = n => n == null ? "—" : n.toString(16).padStart(2, "0").toUpperCase();
  let queue, edge, failed;

  function render(observed, note) {
    get(".slots").innerHTML = Array.from({length: 8}, (_, i) =>
      "<span>" + hex(queue[i]) + "</span>").join("");
    const expected = {count: queue.length, empty: +(queue.length === 0),
      full: +(queue.length === 8), head: hex(queue[0])};
    const mismatch = Object.keys(expected).find(key => observed[key] !== expected[key]);
    failed = !!mismatch;
    for (const [id, values] of [["model", expected], ["observed", observed]]) {
      get("." + id).innerHTML = "<th scope='row'>" + (id === "model" ? "Model" : "DUT") + "</th>" +
        Object.entries(values).map(([key, n]) => "<td" + (key === mismatch ? " class='different'" : "") + ">" + n + "</td>").join("");
    }
    get(".coverage").textContent = hits.size + "/12";
    get(".bins").innerHTML = states.map(state => "<tr><th scope='row'>" + state + "</th>" +
      actions.map(op => "<td>" + (hits.has(state + op) ? "✓" : "·") + "</td>").join("") + "</tr>").join("");
    get(".verdict").className = "verdict " + (failed ? "bad" : "ok");
    get(".verdict").textContent = "Edge " + edge + " · " + note + (failed ?
      " FAIL · " + mismatch + " expected=" + expected[mismatch] + " got=" + observed[mismatch] :
      " PASS");
    root.querySelectorAll("[data-op]").forEach(b => b.disabled = failed);
  }

  function reset() {
    edge = 0;
    queue = [];
    hits.clear();
    render({count: 0, empty: 1, full: 0, head: "—"}, "Reset.");
  }

  function step(op) {
    const bug = +defect.value;
    const before = queue.length;
    const push = op === "push" || op === "both";
    const pop = op === "pop" || op === "both";
    const put = push && before < 8;
    const take = pop && before > 0;
    const data = ++edge & 255;
    hits.add(states[before === 0 ? 0 : before === 8 ? 2 : 1] + op);
    const removed = take ? queue.shift() : null;
    if (put) queue.push(data);
    // The two simultaneous-transfer mutants change occupancy at a boundary.
    const count = bug === 3 && before === 0 && push && pop ? 0 :
      bug === 4 && before === 8 && push && pop ? 8 : queue.length;
    const observed = {count: bug === 2 ? count % 8 : count, empty: +(count === 0),
      full: +(count === (bug === 1 ? 7 : 8)), head: count ? hex(queue[0]) : "—"};
    render(observed, op + " with " + before + " stored. Model wrote " +
      (put ? hex(data) : "—") + " and removed " + hex(removed) + ".");
  }

  defect.addEventListener("change", reset);
  get("[data-reset]").addEventListener("click", reset);
  get("[data-run]").addEventListener("click", () => {
    reset();
    for (const op of plan) {
      step(op);
      if (failed) break;
    }
  });
  root.querySelectorAll("[data-op]").forEach(b => b.addEventListener("click", () => step(b.dataset.op)));
  reset();
})();
