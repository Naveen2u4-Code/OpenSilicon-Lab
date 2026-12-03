/* D11 · Assertions on a waveform: the lab's alu_pipe (with its four bugs) driven by a fixed
   20-cycle stimulus, and the six assertions of tb/alu_sva.sv evaluated at every rising edge.
   Each cell is the result of one attempt: pass, FAIL, or vacuous (antecedent false). The
   scoreboard row compares each valid output with the reference model, as the lab's scoreboard does. */
(function () {
  "use strict";
  var el = UI.el;
  var OPS = ["ADD", "SUB", "AND", "OR", "XOR", "SHL", "SHR", "SAR"];
  // cycle k: in_valid, op, a, b (driven during cycle k, sampled at the edge that ends it)
  var STIM = [
    [1, 0, 0x12, 0x34], [1, 1, 0x50, 0x50], [0, 2, 0x3c, 0x0f], [1, 7, 0x81, 0x00], [0, 4, 0x5a, 0xa5],
    [0, 0, 0x11, 0x22], [1, 0, 0x80, 0x80], [1, 2, 0xf0, 0x0f], [0, 1, 0x01, 0x02], [1, 5, 0x81, 0x00],
    [1, 7, 0x7f, 0x00], [0, 3, 0x0f, 0xf0], [1, 4, 0xff, 0xff], [0, 6, 0x33, 0x44], [0, 0, 0x99, 0x99],
    [1, 1, 0x00, 0x01], [1, 3, 0x40, 0x02], [0, 5, 0xc3, 0x3c], [0, 0, 0x00, 0x00], [0, 0, 0x00, 0x00]
  ];
  function alu(op, a, b) {
    var y = 0, c = 0, v = 0, A = a & 128, B = b & 128;
    switch (op) {
      case 0: y = (a + b) & 255; c = a + b > 255 ? 1 : 0; v = A === B && (y & 128) !== A ? 1 : 0; break;
      case 1: y = (a - b) & 255; c = a < b ? 1 : 0; v = A !== B && (y & 128) !== A ? 1 : 0; break;
      case 2: y = a & b; break; case 3: y = a | b; break; case 4: y = a ^ b; break;
      case 5: y = (a << 1) & 255; c = a >> 7; break;
      case 6: y = a >> 1; c = a & 1; break;
      default: y = (a >> 1) | (a & 128); c = a & 1;
    }
    return { y: y, z: y === 0 ? 1 : 0, n: y >> 7, c: c, v: v };
  }
  // run the DUT: out[k] = register contents during cycle k (after the edge that starts it)
  function simulate(bug) {
    var N = STIM.length, out = [], r = { ov: 0, y: 0, z: 0, n: 0, c: 0, v: 0 }, lastSar = 0;
    out.push(Object.assign({}, r));                         // cycle 0: just out of reset
    for (var k = 0; k < N - 1; k++) {
      var s = STIM[k], d = alu(s[1], s[2], s[3]);
      if (bug === 1 && s[1] === 1 && s[2] === s[3]) d.c = 1;
      if (bug === 2 && s[1] === 0 && s[2] === 0x80 && s[3] === 0x80) d.v = 0;
      var load = bug === 4 ? 1 : s[0], nr = Object.assign({}, r);
      nr.ov = bug === 3 ? (s[0] || lastSar ? 1 : 0) : s[0];
      lastSar = s[0] && s[1] === 7 ? 1 : 0;
      if (load) { nr.y = d.y; nr.z = d.z; nr.n = d.n; nr.c = d.c; nr.v = d.v; }
      r = nr; out.push(Object.assign({}, r));
    }
    return out;
  }
  // assertion results at the edge that ends cycle k (sampled values of cycle k, previous of k-1)
  var ASSERTS = [
    ["a_valid_next", "in_valid |=> out_valid"],
    ["a_no_extra", "!in_valid |=> !out_valid"],
    ["a_hold", "!out_valid |-> $stable({y,z,n,c,v})"],
    ["a_zn", "out_valid |-> z == (y == 0) && n == y[7]"],
    ["a_logic_cv", "in_valid && op inside {AND,OR,XOR} |=> !c && !v"],
    ["scoreboard", "each valid output == reference model"]
  ];
  function evaluate(out) {
    var N = STIM.length, res = ASSERTS.map(function () { var a = []; for (var i = 0; i < N; i++) a.push(""); return a; });
    for (var k = 0; k < N; k++) {
      var o = out[k], p = k ? out[k - 1] : null, s = STIM[k], ps = k ? STIM[k - 1] : null;
      // |=> : started at the edge ending cycle k-1, finishes at the edge ending cycle k
      if (ps) {
        res[0][k] = ps[0] ? (o.ov ? "p" : "f") : "";
        res[1][k] = !ps[0] ? (o.ov ? "f" : "p") : "";
        if (ps[0] && ps[1] >= 2 && ps[1] <= 4) res[4][k] = !o.c && !o.v ? "p" : "f";
        if (o.ov) {
          var e = ps[0] ? alu(ps[1], ps[2], ps[3]) : null;
          res[5][k] = e && e.y === o.y && e.z === o.z && e.n === o.n && e.c === o.c && e.v === o.v ? "p" : "f";
        }
      }
      if (p && !o.ov) res[2][k] = o.y === p.y && o.z === p.z && o.n === p.n && o.c === p.c && o.v === p.v ? "p" : "f";
      if (o.ov) res[3][k] = o.z === (o.y === 0 ? 1 : 0) && o.n === o.y >> 7 ? "p" : "f";
    }
    return res;
  }
  function h2(v) { return ("0" + v.toString(16)).slice(-2); }

  function init(root) {
    var bug = 0;
    var bar = el("div", { class: "simbar" });
    bar.appendChild(UI.seg([[0, "no bug"], [1, "BUG_1"], [2, "BUG_2"], [3, "BUG_3"], [4, "BUG_4"]], bug, function (v) { bug = v; render(); }));
    var cv = el("canvas", { class: "wavecanvas" }), tw = el("div", { class: "ttwrap" }), info = el("div", { class: "readout" }), note = el("p", { class: "simnote" });
    root.appendChild(bar); root.appendChild(cv); root.appendChild(tw); root.appendChild(info); root.appendChild(note);
    var NOTES = {
      0: "Every attempt passes or is vacuous. A blank cell is not a pass: the antecedent was false, so that attempt checked nothing. The cover properties of the lab count how many attempts were not vacuous.",
      1: "BUG_1 sets the borrow for SUB 0x50 − 0x50. No assertion fails: none of them knows what the carry of a subtraction should be. Only the scoreboard, which has a reference model, catches it (cycle 2). Assertions check rules; they do not replace the model.",
      2: "BUG_2 misses the overflow of 0x80 + 0x80. Again only the scoreboard sees it (cycle 7), and only because the stimulus contains that exact pair: the lab's plain random test never produced it in 500 transactions.",
      3: "After each SAR, out_valid stays high one more cycle. a_no_extra fails at the first edge where out_valid is 1 without an input one cycle earlier (cycle 5), and the scoreboard sees an output it cannot match. The assertion points at the exact cycle and rule.",
      4: "The register loads in every cycle, so y follows the junk on a and b while out_valid is 0. a_hold fails at every idle cycle whose junk differs from the last result. The scoreboard never notices: it compares only valid outputs, and those are still right. In the lab this bug escapes every scoreboard and is caught only by a_hold."
    };
    function render() {
      var out = simulate(bug), res = evaluate(out), N = STIM.length;
      var sig = [
        { name: "in_valid", values: STIM.map(function (s) { return s[0]; }) },
        { name: "op", bus: true, values: STIM.map(function (s) { return s[0] ? OPS[s[1]] : "·"; }) },
        { name: "a,b", bus: true, values: STIM.map(function (s) { return h2(s[2]) + "," + h2(s[3]); }) },
        { name: "out_valid", values: out.map(function (o) { return o.ov; }), color: "#c9783a" },
        { name: "y", bus: true, values: out.map(function (o) { return h2(o.y); }), color: "#c9783a" },
        { name: "c v", bus: true, values: out.map(function (o) { return o.c + " " + o.v; }), color: "#c9783a" }
      ];
      Wave.draw(cv, sig, { rowH: 26, labelW: 70, edges: STIM.map(function (_, i) { return i; }) });
      var h = "<table class='tt' style='font-size:.8rem'><tr><th style='text-align:left'>edge after cycle →</th>";
      for (var k = 0; k < N; k++) h += "<th>" + k + "</th>";
      h += "</tr>";
      var fails = [];
      ASSERTS.forEach(function (a, i) {
        h += "<tr><td style='text-align:left' title='" + a[1] + "'><code>" + a[0] + "</code></td>";
        var nf = 0, first = -1;
        res[i].forEach(function (r, k) {
          var st = r === "f" ? "background:rgba(214,69,69,.35);font-weight:700" : r === "p" ? "background:color-mix(in srgb, var(--digital) 22%, transparent)" : "";
          h += "<td style='" + st + "'>" + (r === "f" ? "✗" : r === "p" ? "✓" : "") + "</td>";
          if (r === "f") { nf++; if (first < 0) first = k; }
        });
        h += "</tr>";
        if (nf) fails.push(a[0] + ": " + nf + " fail" + (nf > 1 ? "s" : "") + ", first at cycle " + first);
      });
      tw.innerHTML = h + "</table>";
      info.innerHTML = fails.length ? fails.map(function (f) { return "<span><b style='color:#d64545'>" + f + "</b></span>"; }).join("") : "<span><b>all assertions and the scoreboard pass</b></span>";
      note.textContent = NOTES[bug];
    }
    render();
    window.addEventListener("resize", render);
  }
  document.addEventListener("DOMContentLoaded", function () { document.querySelectorAll('[data-sim="sva"]').forEach(init); });
})();
