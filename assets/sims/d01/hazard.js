/* D01 · Hazard explorer. A two-level circuit with real gate delays: flip input A and watch
   the output glitch when the two product (or sum) terms hand over through gates of unequal
   delay. Adding the consensus term from the K-map removes the hazard. */
(function () {
  "use strict";
  var el = UI.el;

  var FUN = {
    s1: { name: "Static-1: F = AB + A'C", terms: ["A·B", "A'·C", "B·C"], hazIn: [1, 1], kind: 1 },
    s0: { name: "Static-0: F = (A+B)(A'+C)", terms: ["A+B", "A'+C", "B+C"], hazIn: [0, 0], kind: 0 }
  };

  function init(root) {
    var f = "s1", B = 1, C = 1, Astart = 1, cons = false, dI = 2, dG = 1;
    var T = 26, t0 = 4;
    var canvas = el("canvas", { class: "wavecanvas" });
    var kmap = el("div", { class: "gatepic" });
    var stat = el("div", { class: "readout" });
    var note = el("p", { class: "simnote" });

    function logic(a, b, c, nA) { // product/sum terms and F for the current function
      var p;
      if (f === "s1") p = [a & b, nA & c, b & c];
      else p = [a | b, nA | c, b | c];
      return p;
    }
    function combine(p) {
      if (f === "s1") return cons ? (p[0] | p[1] | p[2]) : (p[0] | p[1]);
      return cons ? (p[0] & p[1] & p[2]) : (p[0] & p[1]);
    }

    function run() {
      var A = [], nA = [], P = [[], [], []], F = [];
      for (var t = 0; t < T; t++) A.push(t < t0 ? Astart : 1 - Astart);
      // steady state before the change
      var nA0 = 1 - Astart, p0 = logic(Astart, B, C, nA0), F0 = combine(p0);
      function at(arr, t, init) { return t < 0 ? init : arr[t]; }
      for (t = 0; t < T; t++) {
        nA.push(1 - at(A, t - dI, Astart));
        var a = at(A, t - dG, Astart), na = at(nA, t - dG, nA0);
        var p = logic(a, B, C, na);
        for (var k = 0; k < 3; k++) P[k].push(p[k]);
      }
      for (t = 0; t < T; t++) {
        var q = [at(P[0], t - dG, p0[0]), at(P[1], t - dG, p0[1]), at(P[2], t - dG, p0[2])];
        F.push(combine(q));
      }
      // glitch: F leaves its (equal) start and end value for a while
      var Fend = F[T - 1], bad = 0, first = -1;
      if (F0 === Fend) F.forEach(function (v, i) { if (v !== F0) { bad++; if (first < 0) first = i; } });

      var fn = FUN[f], sigs = [
        { name: "A", values: A }, { name: "A'", values: nA },
        { name: fn.terms[0], values: P[0] }, { name: fn.terms[1], values: P[1] }
      ];
      if (cons) sigs.push({ name: fn.terms[2], values: P[2] });
      sigs.push({ name: "F", values: F, color: bad ? "#d64545" : undefined });
      Wave.draw(canvas, sigs, { capacity: T, rowH: 30, labelW: 54, edges: [t0], cursor: first >= 0 ? first : undefined });

      var expectHaz = B === fn.hazIn[0] && C === fn.hazIn[1];
      stat.innerHTML = "<span>B = <b>" + B + "</b>, C = <b>" + C + "</b></span><span>A: <b>" + Astart + " → " + (1 - Astart) + "</b></span>" +
        "<span>F before = <b>" + F0 + "</b>, after = <b>" + Fend + "</b></span>" +
        "<span>Glitch: <b style='color:" + (bad ? "#d64545" : "var(--ok)") + "'>" + (bad ? bad + (bad === 1 ? " time unit" : " time units") + " wide" : "none") + "</b></span>";
      var why;
      if (bad) why = "F should stay at " + F0 + ", but the term that was holding it (" + (Astart ? fn.terms[0] : fn.terms[1]) + ") lets go before the other term (" + (Astart ? fn.terms[1] : fn.terms[0]) + ") takes over, because A' arrives " + dI + " units late through the inverter. The glitch width equals the extra inverter delay. Tick <i>Add consensus term</i> to cover the gap.";
      else if (cons && expectHaz) why = "The consensus term " + fn.terms[2] + " does not depend on A, so it holds F steady at " + F0 + " while the other two terms hand over. That redundant gate is the whole fix.";
      else if (expectHaz) why = "No glitch in this direction: the term that is turning on does so before the other one turns off, so the two overlap. Press <i>Flip the other way</i> to see the hazard.";
      else why = "With B = " + B + ", C = " + C + " the output does not need both terms to hand over, so A can change without a glitch. A static-" + fn.kind + " hazard needs B = " + fn.hazIn[0] + " and C = " + fn.hazIn[1] + ".";
      note.innerHTML = why;
      drawMap();
    }

    function drawMap() {
      // 3-variable map: rows A = 0/1, columns BC in Gray order
      var cols = ["00", "01", "11", "10"], W = 260, H = 132, x0 = 50, y0 = 30, cw = 50, ch = 40;
      var s = "<svg viewBox='0 0 " + W + " " + H + "' width='" + W + "' role='img' aria-label='K-map of F with the two groups and the consensus group'>";
      s += "<text x='4' y='20' class='hwlab'>A \\ BC</text>";
      cols.forEach(function (c, i) { s += "<text x='" + (x0 + i * cw + cw / 2) + "' y='22' text-anchor='middle' class='hwlab'>" + c + "</text>"; });
      for (var a = 0; a < 2; a++) {
        s += "<text x='30' y='" + (y0 + a * ch + ch / 2 + 4) + "' text-anchor='middle' class='hwlab'>" + a + "</text>";
        for (var i = 0; i < 4; i++) {
          var b = +cols[i][0], c = +cols[i][1];
          var v = combine(logic(a, b, c, 1 - a));
          var cur = b === B && c === C;
          s += "<rect x='" + (x0 + i * cw) + "' y='" + (y0 + a * ch) + "' width='" + cw + "' height='" + ch + "' fill='" + (cur ? "color-mix(in srgb, var(--warn) 30%, transparent)" : "none") + "' stroke='var(--line)'/>";
          s += "<text x='" + (x0 + i * cw + cw / 2) + "' y='" + (y0 + a * ch + ch / 2 + 5) + "' text-anchor='middle' font-family='monospace' font-size='15' fill='var(--ink)'>" + v + "</text>";
        }
      }
      function loop(c1, c2, r1, r2, col, dash) {
        var x = x0 + c1 * cw + 5, y = y0 + r1 * ch + 5, w = (c2 - c1 + 1) * cw - 10, h = (r2 - r1 + 1) * ch - 10;
        s += "<rect x='" + x + "' y='" + y + "' width='" + w + "' height='" + h + "' rx='12' fill='none' stroke='" + col + "' stroke-width='2.5'" + (dash ? " stroke-dasharray='5 4'" : "") + "/>";
      }
      if (f === "s1") { loop(1, 2, 0, 0, "var(--digital)"); loop(2, 3, 1, 1, "var(--analog)"); if (cons) loop(2, 2, 0, 1, "var(--ok)", true); }
      else { loop(0, 1, 0, 0, "var(--digital)"); loop(0, 0, 1, 1, "var(--analog)"); loop(3, 3, 1, 1, "var(--analog)"); if (cons) loop(0, 0, 0, 1, "var(--ok)", true); }
      s += "</svg>";
      kmap.innerHTML = s + "<p class='simnote'>" + (f === "s1" ? "Groups of 1s" : "Groups of 0s") + ". The shaded column is the current B, C. Flipping A moves between the two rows of that column: if no single group covers both cells, the circuit can glitch. The dashed group is the consensus term.</p>";
    }

    var fSeg = UI.seg([["s1", FUN.s1.name], ["s0", FUN.s0.name]], f, function (v) {
      f = v; B = FUN[f].hazIn[0]; C = FUN[f].hazIn[1]; Astart = f === "s1" ? 1 : 0;
      bB.set(B, true); bC.set(C, true); run();
    });
    var bB = UI.bit({ label: "B", value: B, onchange: function (v) { B = v ? 1 : 0; run(); } });
    var bC = UI.bit({ label: "C", value: C, onchange: function (v) { C = v ? 1 : 0; run(); } });
    var flip = el("button", { type: "button", class: "btn small", text: "Flip the other way", onclick: function () { Astart = 1 - Astart; run(); } });
    var cb = el("input", { type: "checkbox" });
    cb.addEventListener("change", function () { cons = cb.checked; run(); });
    var sI = UI.slider("Inverter delay", 1, 4, 1, dI, function (v) { return v + (v === 1 ? " unit" : " units"); }, function (v) { dI = v; run(); });
    var sG = UI.slider("AND/OR delay", 1, 3, 1, dG, function (v) { return v + (v === 1 ? " unit" : " units"); }, function (v) { dG = v; run(); });

    root.appendChild(el("div", { class: "simbar" }, [fSeg]));
    root.appendChild(el("div", { class: "simbar" }, [el("div", { class: "inrow" }, [el("span", { class: "inlab", text: "Hold" }), bB, bC]), flip,
      el("label", { class: "optcheck" }, [cb, " Add consensus term"])]));
    root.appendChild(el("div", { class: "simbar" }, [sI, sG]));
    root.appendChild(el("div", { class: "twocol" }, [el("div", {}, [canvas]), kmap]));
    root.appendChild(stat);
    root.appendChild(note);
    run();
    window.addEventListener("resize", run);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('[data-sim="hazard"]').forEach(init);
  });
})();
