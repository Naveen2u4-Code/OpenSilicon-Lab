/* F01 · Reading a timing report. Part 1 replays the critical path that nextpnr reported
   for the lab design, element by element. Part 2 builds a path from logic levels and
   net delays, compares it with the clock period, and shows what pipelining does. */
(function () {
  "use strict";
  var el = UI.el;

  // from build/pnr.log, "Critical path report for clock 'clk$SB_IO_IN_$glb_clk'" (nextpnr-ice40 0.6, seed 1)
  // [element, what it is, delay, running total] exactly as the log prints them (rounded to 0.1 ns)
  var LAB = [
    ["clk→Q", "tick[4] flip-flop", 1.4, 1.4],
    ["net", "tick[4] → LUT", 1.8, 3.2],
    ["LUT", "comparing tick (24 bits)", 1.3, 4.4],
    ["net", "long hop (15,1) → (13,2)", 3.0, 7.4],
    ["LUT", "comparing tick, 2nd level", 1.2, 8.6],
    ["net", "", 1.8, 10.4],
    ["LUT", "message logic (sending)", 1.3, 11.6],
    ["net", "", 1.8, 13.4],
    ["LUT", "message logic", 1.2, 14.6],
    ["net", "", 1.8, 16.4],
    ["LUT", "idx enable", 0.9, 17.2],
    ["net", "long hop to the CEN pin", 3.0, 20.2],
    ["setup", "idx flip-flop CEN", 0.1, 20.3]
  ];

  function bar(parts, total, period) {
    var scale = Math.max(total, period) * 1.05, h = "<div class='tbar'>";
    parts.forEach(function (p) {
      h += "<i class='tb-" + p[0].replace(/[^a-z]/gi, "") + "' style='width:" + (100 * p[2] / scale) + "%' title='" + p[0] + " " + p[2].toFixed(1) + " ns'></i>";
    });
    h += "<b class='tperiod' style='left:" + (100 * period / scale) + "%'></b></div>";
    return h;
  }

  function init(root) {
    var mode = "lab", period = 1000 / 12;
    var L = 5, tlut = 1.2, tnet = 2.1, stages = 1, fclk = 50;
    var out = el("div");
    var ctl = el("div", { class: "controls" });
    var sl = [
      UI.slider("LUT levels", 1, 12, 1, L, function (v) { return v; }, function (v) { L = v; render(); }),
      UI.slider("LUT delay", 0.3, 1.5, 0.05, tlut, function (v) { return v.toFixed(2) + " ns"; }, function (v) { tlut = v; render(); }),
      UI.slider("average net delay", 0.3, 3.5, 0.05, tnet, function (v) { return v.toFixed(2) + " ns"; }, function (v) { tnet = v; render(); }),
      UI.slider("pipeline stages", 1, 4, 1, stages, function (v) { return v; }, function (v) { stages = v; render(); }),
      UI.slider("target clock", 12, 300, 1, fclk, function (v) { return v + " MHz"; }, function (v) { fclk = v; render(); })
    ];
    sl.forEach(function (s) { ctl.appendChild(s); });

    function render() {
      ctl.style.display = mode === "lab" ? "none" : "";
      var h = "";
      if (mode === "lab") {
        var t = 20.3, logic = 7.3, route = 13.0, rows = "";   // totals as nextpnr reports them
        LAB.forEach(function (r) {
          rows += "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2].toFixed(1) + "</td><td>" + r[3].toFixed(1) + "</td></tr>";
        });
        h += bar(LAB, t, 25) +
          "<div class='readout'><span>path <b>" + t.toFixed(1) + " ns</b></span><span>logic " + logic.toFixed(1) + " ns, routing <b>" + route.toFixed(1) + " ns</b> (" + Math.round(100 * route / t) + " %)</span><span>Fmax = 1 / " + t.toFixed(1) + " ns = <b>" + (1000 / t).toFixed(1) + " MHz</b></span><span>slack at 12 MHz: <b>+" + (period - t).toFixed(1) + " ns</b></span></div>" +
          "<div class='table-scroll'><table class='tt'><tr><th>element</th><th>what it is</th><th>delay ns</th><th>running total ns</th></tr>" + rows + "</table></div>" +
          "<p class='simnote'>Each delay is rounded to 0.1 ns, so the column does not add up exactly; the running total is nextpnr's. It reports this path as 7.3 ns logic + 13.0 ns routing = 20.3 ns, so Fmax = 49.19 MHz. The bar's marker is drawn at 25 ns (40 MHz) for scale: the real clock is 83.3 ns, so the slack is large.</p>" +
          "<div class='verdict ok'><b>How to read it.</b> The path starts at the <code>tick</code> counter, goes through the comparisons on <code>tick</code> (<code>tick == 0</code>, <code>tick == PERIOD − 1</code>) and the message logic, and ends at the <i>clock enable</i> of the <code>idx</code> register. To make it faster, register <code>tick == 0</code> one cycle early, so the 24-bit compare and the enable logic are in different cycles. That is lab task 2.</div>";
      } else {
        var per = 1000 / fclk, perStage = Math.ceil(L / stages);
        var path = 1.4 + perStage * tlut + (perStage + 1) * tnet + 0.1;
        var parts = [["clk→Q", "", 1.4]];
        for (var i = 0; i < perStage; i++) { parts.push(["net", "", tnet]); parts.push(["LUT", "", tlut]); }
        parts.push(["net", "", tnet]); parts.push(["setup", "", 0.1]);
        var slack = per - path, fmax = 1000 / path;
        h += bar(parts, path, per) +
          "<div class='readout'><span>" + (stages > 1 ? perStage + " LUT levels per stage (" + L + " split over " + stages + " stages)" : L + " LUT levels") + "</span><span>path <b>" + path.toFixed(2) + " ns</b></span><span>period " + per.toFixed(2) + " ns</span><span>slack <b style='color:" + (slack >= 0 ? "var(--ok)" : "#c03535") + "'>" + (slack >= 0 ? "+" : "") + slack.toFixed(2) + " ns</b></span><span>Fmax <b>" + fmax.toFixed(1) + " MHz</b></span></div>" +
          (slack >= 0 ? "<div class='verdict ok'>Timing met: WNS ≥ 0. " + (stages > 1 ? "Each extra stage adds one cycle of latency but shortens every path." : "") + "</div>"
                      : "<div class='verdict bad'><b>Timing failed (WNS = " + slack.toFixed(2) + " ns).</b> A different seed or harder effort rarely fixes more than a few percent. Fewer logic levels (pipelining, retiming, a smarter encoding) or a slower clock do.</div>") +
          "<p class='simnote'>Path = t<sub>clk→Q</sub> (1.4 ns) + levels × t<sub>LUT</sub> + (levels + 1) × t<sub>net</sub> + t<sub>setup</sub> (0.1 ns). Defaults are close to the iCE40 numbers in the lab log. A Xilinx 7-series LUT6 is about 0.1 ns and a short net 0.3–0.6 ns, which is why the same logic runs 4–6× faster there.</p>";
      }
      out.innerHTML = h;
    }
    var seg = UI.seg([["lab", "The lab's critical path"], ["build", "Build a path"]], mode, function (v) { mode = v; render(); });
    root.appendChild(el("div", { class: "simbar" }, [seg]));
    root.appendChild(ctl);
    root.appendChild(out);
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="timing"]').forEach(init);
  });
})();
