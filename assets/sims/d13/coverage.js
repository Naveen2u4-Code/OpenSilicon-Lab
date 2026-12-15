/* Initial AXI bins for test_regs.py, encoded as 16 * writable row + strobe. */
(function () {
  "use strict";
  const root = document.querySelector('[data-sim="coverage"]');
  const samples = {
    7: [1, 2, 3, 4, 6, 8, 13, 17, 20, 21, 27, 28, 30, 31, 33, 35, 38, 39, 40, 41, 44, 45],
    42: [0, 3, 4, 7, 10, 12, 14, 21, 23, 24, 27, 31, 32, 34, 35, 38, 39, 40, 41, 42, 46]
  };
  const names = ["CTRL", "DATA", "SCRATCH"];
  const cells = [], hits = new Set();
  const mask = n => (n % 16).toString(2).padStart(4, "0");
  const describe = n => names[Math.floor(n / 16)] + " with WSTRB " + mask(n);
  const grid = root.querySelector(".bins");
  const next = root.querySelector("[data-next]");
  function render(message) {
    cells.forEach((button, n) => {
      button.setAttribute("aria-pressed", String(hits.has(n)));
      button.setAttribute("aria-label", describe(n) + (hits.has(n) ? ", covered" : ", missing"));
    });
    const hole = cells.findIndex((_, i) => !hits.has(i));
    next.disabled = hole < 0;
    root.querySelector("progress").value = hits.size;
    root.querySelector(".readout").textContent = hits.size + "/48 covered · " + (48 - hits.size) + " missing";
    root.querySelector(".simnote").textContent = message + (hole < 0
      ? " All bins are covered. Check the scoreboard separately."
      : " Next missing write → " + describe(hole) + ".");
  }
  function cover(n) {
    const repeat = hits.has(n);
    hits.add(n);
    render(describe(n) + (repeat ? " repeats a hit." : " adds one hit."));
  }
  names.forEach((name, row) => {
    grid.append(UI.el("strong", { text: name }));
    const group = UI.el("div", { class: "masks" });
    for (let i = 0; i < 16; i++) {
      const n = row * 16 + i;
      const button = UI.el("button", { type: "button", text: i.toString(16).toUpperCase(),
        title: describe(n), onclick: () => cover(n) });
      group.append(button);
      cells.push(button);
    }
    grid.append(group);
  });
  next.addEventListener("click", () => cover(cells.findIndex((_, n) => !hits.has(n))));
  root.querySelectorAll("[data-seed]").forEach(button => {
    button.addEventListener("click", () => {
      const seed = button.dataset.seed;
      samples[seed].forEach(n => hits.add(n));
      render("Merged the initial hits from seed " + seed + ".");
    });
  });
  root.querySelector("[data-reset]").addEventListener("click", () => {
    hits.clear();
    render("Coverage cleared.");
  });
  render("Load a seed or choose a register and a hex strobe.");
})();
