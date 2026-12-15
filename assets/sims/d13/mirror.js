/* One RW register. A raw write deliberately bypasses map auto-prediction. */
(function () {
  "use strict";
  const root = document.querySelector('[data-sim="mirror"]');
  const get = selector => root.querySelector(selector);
  const input = get("input");
  const bits = [3, 2, 1, 0].map(i => UI.bit({ label: "B" + i, value: i % 2 === 0 }));
  get(".bitrow").append(...bits);
  let desired, mirror, dut, transfers;
  const hex = v => (v >>> 0).toString(16).toUpperCase().padStart(8, "0");

  function render(message, error = false) {
    const body = get("tbody");
    body.replaceChildren();
    for (const [name, value] of [["Desired", desired], ["Mirror", mirror], ["DUT", dut]]) {
      const row = UI.el("tr", {}, [UI.el("th", { scope: "row", text: name })]);
      for (let i = 3; i >= 0; i--) {
        const differs = ((value ^ mirror) >>> (8 * i)) & 255;
        row.append(UI.el("td", { class: differs ? "chg" : "", text: hex(value).slice(6 - 2*i, 8 - 2*i) }));
      }
      body.append(row);
    }
    get(".readout").textContent = "Bus transfers " + transfers + " · " +
      (desired === mirror ? "No update pending" : "Update pending") + " · " +
      (dut === mirror ? "Mirror matches" : "Mirror stale");
    get(".verdict").className = "verdict " + (error ? "bad" : "ok");
    get(".verdict").textContent = message;
  }

  function reset() {
    desired = mirror = dut = transfers = 0;
    input.value = "11223344";
    bits.forEach((bit, i) => bit.set(i % 2, true));
    render("All three words start at zero. Set the desired value, then update the DUT.");
  }

  root.addEventListener("click", event => {
    const op = event.target.dataset.op;
    if (!op) return;
    if (op === "reset") return reset();
    const str = input.value.trim();
    if ((op === "set" || op === "raw") && !/^(0x)?[0-9a-f]{1,8}$/i.test(str)) {
      return render("Enter one to eight hex digits. The 0x prefix is optional.", true);
    }
    if (op === "set") {
      desired = parseInt(str, 16);
      render("Desired = 0x" + hex(desired) + ". No bus request was sent.");
    } else if (op === "update") {
      if (mirror === desired) return render("Skipped. The model compares desired with mirror, even when the DUT has changed.");
      dut = mirror = desired;
      transfers++;
      render("Full write completed. Auto-prediction copied 0x" + hex(dut) + " into the mirror.");
    } else if (op === "raw") {
      const mask = bits.reduce((m, bit) => (m << 1) | bit.get(), 0);
      const value = parseInt(str, 16);
      for (let i = 0; i < 4; i++) {
        const lane = 255 << (8*i);
        if (mask & (1 << i)) dut = ((dut & ~lane) | (value & lane)) >>> 0;
      }
      transfers++;
      render("Raw write with WSTRB = " + mask.toString(2).padStart(4, "0") +
        ". Storage now holds 0x" + hex(dut) + ". RAL did not see this request.");
    } else if (op === "inspect") {
      render("Backdoor sample = 0x" + hex(dut) + ". A direct HDL read leaves both model values alone.");
    } else if (op === "check") {
      const old = mirror;
      transfers++;
      desired = mirror = dut;
      render((old === dut ? "PASS" : "MISMATCH") + " · Expected 0x" + hex(old) +
        ", read 0x" + hex(dut) + ". The read refreshed both model values.", old !== dut);
    }
  });
  reset();
})();
