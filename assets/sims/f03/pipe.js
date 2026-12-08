/* F03 · Where should the registers go? A path of blocks; click a gap to put a register there. */
(function () {
  "use strict";
  var el = UI.el, OVER = 2.2;                  // clock-to-Q + setup, ns
  var B = [["subtract", 4.5], ["partial products", 4.0], ["add 1", 4.5], ["add 2", 5.0], ["final carry", 4.0], ["subtract acc/16", 5.5], ["add to acc", 5.0]];
  var LOOP = 5;                                // the last two blocks are in the loop through acc: no register between them
  function stages(reg) {
    var s = [], t = OVER, names = [];
    B.forEach(function (b, i) { t += b[1]; names.push(b[0]); if (reg[i] || i === B.length - 1) { s.push([t, names]); t = OVER; names = []; } });
    return s;
  }
  function worst(reg) { return Math.max.apply(null, stages(reg).map(function (s) { return s[0]; })); }
  function init(root) {
    var reg = [], f = 48, out = el("div"), bar = el("div", { class: "pp-row" });
    function best(n) {                         // try every way to place n registers
      var top = null;
      (function go(i, left, r) {
        if (i === LOOP) { if (left === 0) { var w = worst(r); if (!top || w < top.w) top = { w: w, r: r.slice() }; } return; }
        go(i + 1, left, r);
        if (left) { var q = r.slice(); q[i] = true; go(i + 1, left - 1, q); }
      })(0, n, []);
      return top.r;
    }
    function count() { return reg.filter(Boolean).length; }
    function render() {
      var T = 1000 / f, s = stages(reg), w = worst(reg), si = 0;
      bar.innerHTML = "";
      B.forEach(function (b, i) {
        bar.appendChild(el("div", { class: "pp-b" + (s[si][0] > T ? " bad" : "") + (i >= LOOP ? " loop" : ""), style: "flex:" + b[1], html: "<b>" + b[0] + "</b><small>" + b[1].toFixed(1) + " ns</small>" }));
        if (i < B.length - 1) bar.appendChild(el("button", { type: "button", class: "pp-g" + (reg[i] ? " on" : ""), disabled: i === LOOP, title: i === LOOP ? "Inside the loop: a register here would change the result" : "Register here", "aria-label": "register after " + b[0], "aria-pressed": String(!!reg[i]), onclick: function () { reg[i] = !reg[i]; render(); } }));
        if (reg[i]) si++;
      });
      var loop = OVER + B[5][1] + B[6][1];
      out.innerHTML = '<div class="pp-st">' + s.map(function (x, i) { return '<span class="' + (x[0] > T ? "bad" : "ok") + '">stage ' + (i + 1) + ": <b>" + x[0].toFixed(1) + " ns</b> " + (T - x[0] >= 0 ? "+" : "") + (T - x[0]).toFixed(1) + "</span>"; }).join("") + "</div>" +
        '<div class="readout"><span>slowest stage <b>' + w.toFixed(1) + " ns</b></span><span>Fmax <b>" + (1000 / w).toFixed(1) + " MHz</b></span><span>WNS <b>" + (T - w).toFixed(1) + " ns</b></span><span>latency <b>" + s.length + " clocks</b></span></div>" +
        '<div class="verdict ' + (w <= T ? "ok" : "bad") + '">' + (w <= T ? "Meets " + f + " MHz with " + count() + " register" + (count() === 1 ? "" : "s") + "." : T < loop ? "The loop through <code>acc</code> needs " + loop.toFixed(1) + " ns by itself, so no pipeline can reach " + f + " MHz. Fix the algorithm, or use the fact that samples come only every 4th clock (a multicycle path)." : "The slowest stage sets the clock. Cut that one; cutting any other does nothing.") + "</div>";
    }
    root.appendChild(bar);
    root.appendChild(out);
    root.appendChild(el("div", { class: "simbar" }, [
      el("button", { type: "button", class: "btn", text: "Remove all", onclick: function () { reg = []; render(); } }),
      el("button", { type: "button", class: "btn", text: "Retime: move the registers to the best places", onclick: function () { reg = best(Math.min(count(), LOOP)); render(); } })]));
    root.appendChild(el("div", { class: "controls" }, [UI.slider("target clock", 20, 120, 1, f, function (x) { return x + " MHz (" + (1000 / x).toFixed(1) + " ns)"; }, function (x) { f = x; render(); })]));
    render();
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="pipe"]').forEach(init); });
})();
