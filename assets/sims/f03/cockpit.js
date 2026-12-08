/* F03 · The timing-closure cockpit: the lab's design with any mix of constraints and fixes. Every number was computed
   by the lab's scripts/sta.py from a design that nextpnr placed and routed (cockpit-data.js). */
(function () {
  "use strict";
  var el = UI.el, D = window.F03_STA;
  function init(root) {
    var s = { mode: 0, neg: 0, io: 0, cdc: 0, mc: 0 }, out = el("div");
    function tick(key, text) { return el("label", { class: "ck" }, [el("input", { type: "checkbox", onchange: function () { s[key] = this.checked ? 1 : 0; render(); } }), " " + text]); }
    function f(x) { return x === null ? "–" : (x < 0 ? '<b class="neg">' + x.toFixed(2) + "</b>" : x.toFixed(2)); }
    function render() {
      var r = D["" + s.mode + s.neg + s.io + s.cdc + s.mc], done = r.wns >= 0 && !r.hold && s.io && s.cdc, cls = "bad", t;
      var lie = s.mode === 0 && s.mc;
      var cross = r.rows.filter(function (x) { return x[0] === "adc_clk" && x[1] === "clk48" && x[2] === "clock"; })[0];
      if (lie) t = "<b>The constraint is a lie.</b> You told the analyser that the data has three clocks, but MODE 0 takes the result after one. " + (done ? "It reports that everything is met, and the board gives wrong answers." : "The slack looks better; the hardware is no better.") + " No tool can catch this.";
      else if (done) { cls = "ok"; t = "<b>Timing met, with everything constrained.</b> " + (s.mode === 3 ? "The multicycle path is true: MODE 3 waits three clocks." : "Pipelined: each stage fits into one clock."); }
      else if (!s.io) t = "<b>" + r.un[0] + " inputs and " + r.un[1] + " outputs are not timed at all.</b> What the report does not mention, it does not check. Add the I/O constraints.";
      else if (!s.cdc && cross) t = "<b>The crossing is timed as if the clocks were related:</b> adc_clk to clk48 gets only " + cross[3].toFixed(2) + " ns. No RTL can fix that, and none needs to. Add the CDC constraints.";
      else if (r.hold) t = "<b>Hold fails at the ADC's pins</b> (" + r.hold + " endpoint" + (r.hold > 1 ? "s" : "") + "). The clock reaches the registers later than the data that it belongs to. Capture on the falling edge.";
      else t = "<b>Setup fails</b> from <code>" + r.worst[0].replace(/_SB_.*/, "…") + "</code> to <code>" + r.worst[1].replace(/_SB_.*/, "…") + "</code>. " + (s.mode === 0 ? "Subtract, square and add do not fit into 20.8 ns. Change the version." : s.mode === 1 ? "Better, but the square alone is still too slow. Cut that." : "The hardware waits three clocks, but the analyser does not know. Declare it.");
      out.innerHTML = '<div class="table-scroll"><table class="tt"><tr><th>from</th><th>to</th><th>requirement</th><th>WNS</th><th>TNS</th><th>failing</th><th>WHS</th></tr>' + r.rows.map(function (x) {
        return "<tr><td>" + x[0] + "</td><td>" + x[1] + "</td><td>" + x[3].toFixed(2) + (x[2] === "max_delay" ? " (max delay)" : "") + "</td><td>" + f(x[4]) + "</td><td>" + f(x[5]) + "</td><td>" + x[6] + " of " + x[7] + "</td><td>" + f(x[8]) + "</td></tr>";
      }).join("") + '</table></div><div class="readout"><span>WNS <b>' + r.wns.toFixed(2) + " ns</b></span><span>TNS <b>" + r.tns.toFixed(2) + " ns</b></span><span>failing: <b>" + r.bad + "</b> setup, <b>" + r.hold + "</b> hold</span></div>" + '<div class="verdict ' + cls + '">' + t + "</div>";
    }
    root.appendChild(el("div", { class: "simbar" }, [el("span", { text: "design:" }), UI.seg([[0, "MODE 0: one clock"], [1, "MODE 1: pipeline"], [2, "MODE 2: deeper"], [3, "MODE 3: wait 3 clocks"]], 0, function (v) { s.mode = v; render(); })]));
    root.appendChild(el("div", { class: "simbar" }, [tick("neg", "capture on the falling edge")]));
    root.appendChild(el("div", { class: "simbar" }, [el("span", { text: "constraints: clocks +" }), tick("io", "I/O delays"), tick("cdc", "clock crossing"), tick("mc", "multicycle path (3)")]));
    root.appendChild(out); render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="cockpit"]').forEach(init); });
})();
