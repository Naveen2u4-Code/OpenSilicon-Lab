/* Sampled write timing for the two D08 targets. Cycle numbers start at 1. */
(function () {
  "use strict";
  const root = document.querySelector('[data-sim="timing"]');
  const get = selector => root.querySelector(selector);
  const bus = get("select"), skew = get("[name=skew]"), waits = get("[name=waits]");
  const bug = get("[name=bug]");
  function draw() {
    const axi = bus.value === "axi";
    const delay = +waits.value;
    get(".axi-only").hidden = !axi;
    get(".delay").textContent = (axi ? "BREADY stalls" : "APB wait states") + " (" + delay + ")";
    get(".offset").textContent = "W cycle − AW cycle (" + skew.value + ")";
    const aw = 1 + Math.max(0, -skew.value);
    const w = 1 + Math.max(0, +skew.value);
    const valid = (bug.checked ? aw : Math.max(aw, w)) + 2;
    const end = axi ? valid + delay : 2 + delay;
    const bad = axi && valid <= w;
    const cycles = Array.from({ length: Math.max(end, axi ? w : 0) + 1 }, (_, i) => i + 1);
    const signal = (name, fn, color) => ({ name, values: cycles.map(i => +fn(i)), color });
    const rows = [{ name: "Cycle", values: cycles, bus: true }];
    if (axi) {
      rows.push(signal("AW fire", i => i === aw), signal("W fire", i => i === w),
        signal("BVALID", i => i >= valid && i <= end, bad ? "#c03939" : "#147953"),
        signal("BREADY", i => i === end));
    } else {
      rows.push(signal("PSEL", i => i <= end), signal("PENABLE", i => i >= 2 && i <= end),
        signal("PREADY", i => i === end, "#147953"));
    }
    Wave.draw(get("canvas"), rows, { edges: cycles, rowH: 32, labelW: 72 });
    const result = get(".verdict");
    result.className = "verdict " + (bad ? "bad" : "ok");
    result.textContent = axi
      ? "AW accepted at " + aw + ", W at " + w + ". BVALID rises at " + valid +
        (bad ? ". Protocol error. W must already have transferred, even if BREADY is low."
             : ". The monitor publishes one write at cycle " + end + ".")
      : "SETUP at 1, ACCESS from 2. Only cycle " + end + " completes a write. " +
        delay + " wait cycles extend the same transfer.";
  }
  root.addEventListener("input", draw);
  get("button").addEventListener("click", () => {
    bus.value = "axi";
    skew.value = "3";
    waits.value = "2";
    bug.checked = false;
    draw();
  });
  window.addEventListener("resize", draw);
  draw();
})();
